// 가입 임시 세션 (signup_drafts, db/004). 쿠키 sgb_signup 에 토큰 원문, DB 에는 sha256 만.
// 30분이 지나면 처음(ACC-04)부터 다시 합니다. 본인인증 결과는 암호화해 두고 계정을 만들면 지웁니다.
import type { PoolClient } from 'pg';
import type { IdentityResult } from '@/integrations';
import { decrypt, encrypt, randomToken, sha256 } from '@/lib/crypto';
import { ApiError } from '@/lib/errors';
import { readCookie } from '@/lib/session';
import type { Agreement } from '@/modules/consent/terms';

export const DRAFT_COOKIE = 'sgb_signup';
export const DRAFT_MINUTES = 30;

/** RECOVERY: 아이디 찾기·비밀번호 재설정 전용 본인인증 (db/006) */
export type Flow = 'GENERAL' | 'CONSUMER' | 'LOGIN' | 'RECOVERY';

export type Draft = {
  idHash: string;
  flow: Flow;
  consents: Agreement[] | null;
  consentsAt: Date | null;
  idvRequestId: string | null;
  idvPhoneHash: string | null;
  identity: IdentityResult | null;
  identityAt: Date | null;
  loginId: string | null;
  passwordHash: string | null;
  email: string | null;
  accountAt: Date | null;
  referrerId: number | null;
  referrerLocked: boolean;
};

export function draftCookie(token: string | null): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return token
    ? `${DRAFT_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DRAFT_MINUTES * 60}${secure}`
    : `${DRAFT_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

/** 새 임시 세션. 돌려준 토큰을 쿠키로 내려보내야 합니다. 오래된 임시 세션은 이때 정리합니다. */
export async function createDraft(
  c: PoolClient,
  tenantId: number,
  flow: Flow,
  referrer: { id: number; locked: boolean } | null,
): Promise<{ token: string; draft: Draft }> {
  await c.query(`DELETE FROM signup_drafts WHERE expires_at < now() - interval '1 day'`);
  const token = randomToken();
  const idHash = sha256(token);
  await c.query(
    `INSERT INTO signup_drafts (id_hash, tenant_id, flow, referrer_id, referrer_locked, expires_at)
     VALUES ($1, $2, $3, $4, $5, now() + make_interval(mins => $6))`,
    [idHash, tenantId, flow, referrer?.id ?? null, referrer?.locked ?? false, DRAFT_MINUTES],
  );
  return {
    token,
    draft: {
      idHash,
      flow,
      consents: null,
      consentsAt: null,
      idvRequestId: null,
      idvPhoneHash: null,
      identity: null,
      identityAt: null,
      loginId: null,
      passwordHash: null,
      email: null,
      accountAt: null,
      referrerId: referrer?.id ?? null,
      referrerLocked: referrer?.locked ?? false,
    },
  };
}

/** 쿠키의 임시 세션. 없거나 30분이 지났으면 null */
export async function findDraft(c: PoolClient, req: Request, opt: { lock?: boolean } = {}): Promise<Draft | null> {
  const token = readCookie(req, DRAFT_COOKIE);
  if (!token) return null;
  const { rows } = await c.query(`SELECT * FROM signup_drafts WHERE id_hash = $1 AND expires_at > now() ${opt.lock ? 'FOR UPDATE' : ''}`, [
    sha256(token),
  ]);
  const r = rows[0];
  if (!r) return null;
  return {
    idHash: r.id_hash,
    flow: r.flow,
    consents: r.consents,
    consentsAt: r.consents_at,
    idvRequestId: r.idv_request_id,
    idvPhoneHash: r.idv_phone_hash,
    identity: r.identity_enc ? (JSON.parse(decrypt(r.identity_enc)) as IdentityResult) : null,
    identityAt: r.identity_at,
    loginId: r.login_id,
    passwordHash: r.password_hash,
    email: r.email,
    accountAt: r.account_at,
    referrerId: r.referrer_id === null ? null : Number(r.referrer_id),
    referrerLocked: r.referrer_locked,
  };
}

const EXPIRED = () => new ApiError(410, 'SIGNUP_EXPIRED', '가입 시간(30분)이 지났습니다. 처음부터 다시 진행해 주세요');

/** 단계 확인: 필요한 앞 단계를 마치지 않았으면 거부 (화면에서 단계를 건너뛰어도 서버가 막음) */
export async function requireDraft(
  c: PoolClient,
  req: Request,
  flow: Flow | Flow[],
  need: { consents?: boolean; identity?: boolean; account?: boolean } = {},
): Promise<Draft> {
  const d = await findDraft(c, req, { lock: true });
  if (!d) throw EXPIRED();
  const flows = Array.isArray(flow) ? flow : [flow];
  if (!flows.includes(d.flow)) throw new ApiError(409, 'SIGNUP_STEP', '가입 순서가 맞지 않습니다. 처음부터 다시 진행해 주세요');
  if (need.consents && !d.consentsAt) throw new ApiError(409, 'SIGNUP_STEP', '약관 동의를 먼저 해 주세요');
  if (need.identity && !d.identityAt) throw new ApiError(409, 'SIGNUP_STEP', '휴대폰 본인인증을 먼저 해 주세요');
  if (need.account && !d.accountAt) throw new ApiError(409, 'SIGNUP_STEP', '아이디·비밀번호를 먼저 정해 주세요');
  return d;
}

export async function saveDraft(
  c: PoolClient,
  idHash: string,
  patch: {
    consents?: Agreement[];
    idvRequestId?: string | null;
    idvPhoneHash?: string | null;
    identity?: IdentityResult | null;
    account?: { loginId: string; passwordHash: string; email: string | null } | null;
  },
) {
  const sets: string[] = [];
  const vals: unknown[] = [idHash];
  const add = (sql: string, v: unknown) => {
    vals.push(v);
    sets.push(sql.replace('?', `$${vals.length}`));
  };
  if (patch.consents) {
    add('consents = ?', JSON.stringify(patch.consents));
    sets.push('consents_at = now()');
  }
  if (patch.idvRequestId !== undefined) add('idv_request_id = ?', patch.idvRequestId);
  if (patch.idvPhoneHash !== undefined) add('idv_phone_hash = ?', patch.idvPhoneHash);
  if (patch.identity !== undefined) {
    add('identity_enc = ?', patch.identity ? encrypt(JSON.stringify(patch.identity)) : null);
    sets.push(patch.identity ? 'identity_at = now()' : 'identity_at = NULL');
  }
  if (patch.account !== undefined) {
    add('login_id = ?', patch.account?.loginId ?? null);
    add('password_hash = ?', patch.account?.passwordHash ?? null);
    add('email = ?', patch.account?.email ?? null);
    sets.push(patch.account ? 'account_at = now()' : 'account_at = NULL');
  }
  if (!sets.length) return;
  await c.query(`UPDATE signup_drafts SET ${sets.join(', ')} WHERE id_hash = $1`, vals);
}

export async function deleteDraft(c: PoolClient, idHash: string) {
  await c.query('DELETE FROM signup_drafts WHERE id_hash = $1', [idHash]);
}
