// 휴대폰 본인인증 (ACC-05, ACC-18, ACC-01 휴대폰 로그인, ACC-02 아이디·비밀번호 찾기): 인증번호 받기 → 확인 → 결과를 가입 임시 세션에 보관
// 요청 횟수 제한: 같은 사이트·같은 번호 기준 (identity_attempts, db/004)
//   - 인증번호 받기: 30초 간격, 1시간에 5번
//   - 인증번호 틀림: 1시간에 10번 (업체 쪽에서도 요청 1건당 5번까지)
// 실패 기록이 트랜잭션 취소로 사라지지 않도록, 여기서 생기는 실패는 예외 대신 결과 값으로 돌려줍니다.
// TODO(운영): IP 기준 제한(여러 번호를 돌려가며 시도)은 ALB/WAF 요청 수 제한으로 막습니다(DEV_DESIGN 14장).
import type { PoolClient } from 'pg';
import { getIntegrations, mask, type IdentityResult } from '@/integrations';
import { assertPhone } from '@/integrations/common';
import { FAKE_IDENTITY_CODE } from '@/integrations/fake/identity';
import { audit } from '@/lib/audit';
import { sha256 } from '@/lib/crypto';
import { ApiError } from '@/lib/errors';
import { saveDraft, type Draft } from './draft';
import { formatBirth, maskLoginId } from './rules';

export const SEND_GAP_SEC = 30;
export const SEND_PER_HOUR = 5;
export const VERIFY_FAIL_PER_HOUR = 10;

export type Fail = { ok: false; status: number; code: string; message: string };

const phoneHash = (tenantId: number, phone: string) => sha256(`idv|${tenantId}|${phone}`);

async function record(c: PoolClient, tenantId: number, hash: string, kind: 'SEND' | 'VERIFY_FAIL' | 'VERIFY_OK', ip: string | null) {
  await c.query('INSERT INTO identity_attempts (tenant_id, phone_hash, kind, ip) VALUES ($1, $2, $3, $4)', [tenantId, hash, kind, ip]);
}

export async function sendCode(
  c: PoolClient,
  tenantId: number,
  draft: Draft,
  input: { name: string; birth: string; phone: string },
  ip: string | null,
): Promise<{ ok: true; expiresAt: string; phoneMasked: string; devHint?: string } | Fail> {
  const phone = assertPhone(input.phone); // 형식이 틀리면 INVALID_PHONE (기록할 필요 없음)
  const hash = phoneHash(tenantId, phone);
  // 같은 번호에 대한 동시 요청이 제한을 함께 넘지 않도록 번호 단위로 잠급니다
  await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [hash]);
  const { rows } = await c.query(
    `SELECT count(*)::int AS n, max(created_at) AS last, now() AS now FROM identity_attempts
      WHERE tenant_id = $1 AND phone_hash = $2 AND kind = 'SEND' AND created_at > now() - interval '1 hour'`,
    [tenantId, hash],
  );
  const { n, last, now } = rows[0];
  if (last && new Date(now).getTime() - new Date(last).getTime() < SEND_GAP_SEC * 1000)
    return { ok: false, status: 429, code: 'TOO_SOON', message: `인증번호는 ${SEND_GAP_SEC}초 뒤에 다시 받을 수 있습니다` };
  if (n >= SEND_PER_HOUR)
    return { ok: false, status: 429, code: 'TOO_MANY_REQUESTS', message: '인증 요청이 너무 많습니다. 1시간 뒤에 다시 시도해 주세요' };

  const identity = getIntegrations().identity;
  const started = await identity.start({ name: input.name, phone, birth: input.birth });
  await record(c, tenantId, hash, 'SEND', ip);
  // 새로 인증하면 예전 인증 결과는 버립니다
  await saveDraft(c, draft.idHash, { idvRequestId: started.requestId, idvPhoneHash: hash, identity: null });
  return {
    ok: true,
    expiresAt: started.expiresAt.toISOString(),
    phoneMasked: mask.phone(phone),
    ...(getIntegrations().mode === 'fake' ? { devHint: `개발용 가짜 인증: 인증번호 ${FAKE_IDENTITY_CODE}` } : {}),
  };
}

export type Verified = { ok: true; identity: IdentityResult; name: string; birth: string };

/**
 * 인증번호 확인. 가입(GENERAL·CONSUMER)이면 만 19세 미만과 이미 가입된 사람(같은 CI)을 여기서 막습니다.
 * 휴대폰 로그인(LOGIN)·아이디 찾기/비밀번호 재설정(RECOVERY)은 결과만 보관합니다.
 */
export async function verifyCode(c: PoolClient, tenantId: number, draft: Draft, code: string, ip: string | null): Promise<Verified | Fail> {
  if (!draft.idvRequestId || !draft.idvPhoneHash)
    return { ok: false, status: 409, code: 'SIGNUP_STEP', message: '인증번호를 먼저 받아 주세요' };
  const hash = draft.idvPhoneHash;
  const { rows } = await c.query(
    `SELECT count(*)::int AS n FROM identity_attempts
      WHERE tenant_id = $1 AND phone_hash = $2 AND kind = 'VERIFY_FAIL' AND created_at > now() - interval '1 hour'`,
    [tenantId, hash],
  );
  if (rows[0].n >= VERIFY_FAIL_PER_HOUR)
    return { ok: false, status: 429, code: 'TOO_MANY_REQUESTS', message: '인증번호를 너무 많이 틀렸습니다. 1시간 뒤에 다시 시도해 주세요' };

  let r: IdentityResult;
  try {
    r = await getIntegrations().identity.result(draft.idvRequestId, code);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    await record(c, tenantId, hash, 'VERIFY_FAIL', ip);
    if (e.code !== 'IDENTITY_CODE_MISMATCH') await saveDraft(c, draft.idHash, { idvRequestId: null });
    return { ok: false, status: e.status, code: e.code, message: e.message };
  }
  await record(c, tenantId, hash, 'VERIFY_OK', ip);
  await saveDraft(c, draft.idHash, { idvRequestId: null });

  if (draft.flow === 'GENERAL' || draft.flow === 'CONSUMER') {
    if (!r.isAdult) {
      await audit(c, { actorId: null, action: 'signup.underage_blocked', ip });
      return { ok: false, status: 403, code: 'UNDERAGE', message: '만 19세 미만은 가입할 수 없습니다' };
    }
    const dup = await alreadyMember(c, tenantId, r.ci);
    if (dup) return dup;
  }
  await saveDraft(c, draft.idHash, { identity: r });
  return { ok: true, identity: r, name: r.name, birth: formatBirth(r.birth) };
}

/** 한 사람 한 계정: 같은 사이트에 같은 CI 의 회원(탈퇴 제외)이 있으면 가린 아이디와 가입일을 알려 줍니다 */
export async function alreadyMember(c: PoolClient, tenantId: number, ci: string): Promise<Fail | null> {
  const { rows } = await c.query(`SELECT login_id, created_at FROM users WHERE tenant_id = $1 AND ci = $2 AND status <> 'LEFT' LIMIT 1`, [
    tenantId,
    ci,
  ]);
  const u = rows[0];
  if (!u) return null;
  const joined = new Date(new Date(u.created_at).getTime() + 9 * 3600_000).toISOString().slice(0, 10);
  return u.login_id
    ? {
        ok: false,
        status: 409,
        code: 'ALREADY_MEMBER',
        message: `이미 가입된 회원입니다 (아이디 ${maskLoginId(String(u.login_id))}, 가입일 ${joined}). 한 사람은 하나의 아이디만 만들 수 있습니다`,
      }
    : {
        ok: false,
        status: 409,
        code: 'ALREADY_MEMBER',
        message: `이미 가입된 회원입니다 (간편 가입, 가입일 ${joined}). 휴대폰 인증으로 로그인해 주세요`,
      };
}
