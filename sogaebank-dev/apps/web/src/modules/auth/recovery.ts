// 아이디 찾기 · 비밀번호 재설정 (ACC-2, 화면 ACC-02)
// 둘 다 휴대폰 본인인증(POST /api/auth/phone/send purpose=recovery → /verify)을 먼저 마쳐야 합니다.
// 본인인증 결과는 가입 임시 세션(흐름 RECOVERY)에 있고, 찾기·재설정 시작에 한 번 쓰면 지웁니다(다시 하려면 다시 인증).
//
// 계정 존재 여부를 드러내지 않기:
//   - 비밀번호 재설정 시작에서 아이디가 없거나 / 본인인증 정보가 다르거나 / 쓸 수 없는 계정(정지·탈퇴·간편 가입)이면
//     모두 같은 상태 코드·같은 문구(RESET_MISMATCH)로 답합니다.
//   - 아이디 찾기는 본인인증을 마친 본인에게만 가린 아이디를 보여 줍니다.
// 요청 횟수 제한: 본인인증 자체(30초 간격·1시간 5번, identity.ts) + 재설정 불일치 1시간 5번(같은 번호, identity_attempts RESET_FAIL)
// 실패 기록이 트랜잭션 취소로 사라지지 않도록, 여기서 생기는 실패는 예외 대신 결과 값으로 돌려줍니다.
import type { PoolClient } from 'pg';
import { audit } from '@/lib/audit';
import { randomToken, sha256 } from '@/lib/crypto';
import { ApiError } from '@/lib/errors';
import { revokeOtherSessions } from '@/lib/session';
import { deleteDraft, findDraft, type Draft } from '@/modules/member/draft';
import { maskFoundId } from '@/modules/member/rules';
import { hashPassword, passwordProblem } from './password';

export const RESET_TOKEN_MINUTES = 15;
export const RESET_FAIL_PER_HOUR = 5;

type Fail = { ok: false; status: number; code: string; message: string };

const MISMATCH: Fail = {
  ok: false,
  status: 400,
  code: 'RESET_MISMATCH',
  message: '입력한 아이디와 본인인증 정보가 일치하지 않습니다. 아이디를 확인하고 다시 인증해 주세요',
};
const NEED_IDENTITY: Fail = { ok: false, status: 409, code: 'IDENTITY_REQUIRED', message: '휴대폰 본인인증을 먼저 해 주세요' };
const NOT_FOUND: Fail = { ok: false, status: 404, code: 'NOT_FOUND', message: '가입 정보를 찾을 수 없습니다' };

/** 한국 날짜 2026-12-10 */
const kstDate = (d: Date | string) => new Date(new Date(d).getTime() + 9 * 3600_000).toISOString().slice(0, 10);

/** 쿠키의 찾기용 본인인증 결과 (없으면 null) */
async function verifiedDraft(c: PoolClient, req: Request): Promise<Draft | null> {
  const d = await findDraft(c, req, { lock: true });
  return d && d.flow === 'RECOVERY' && d.identityAt && d.identity ? d : null;
}

// ───── 아이디 찾기 ─────

export type FoundId =
  | { ok: true; memberType: 'GENERAL'; loginId: string; joinedAt: string }
  | { ok: true; memberType: 'CONSUMER'; loginId: null; joinedAt: string };

export async function findLoginId(c: PoolClient, tenantId: number, req: Request, ip: string | null): Promise<FoundId | Fail> {
  const draft = await verifiedDraft(c, req);
  if (!draft) return NEED_IDENTITY;
  await deleteDraft(c, draft.idHash); // 인증 결과는 한 번만 씀
  const { rows } = await c.query(
    `SELECT id, login_id, member_type, created_at FROM users
      WHERE tenant_id = $1 AND ci = $2 AND status <> 'LEFT' LIMIT 1`,
    [tenantId, draft.identity!.ci],
  );
  const u = rows[0];
  if (!u) return NOT_FOUND;
  await audit(c, { actorId: Number(u.id), action: 'auth.find_id', targetType: 'user', targetId: Number(u.id), ip });
  const joinedAt = kstDate(u.created_at);
  return u.login_id
    ? { ok: true, memberType: 'GENERAL', loginId: maskFoundId(String(u.login_id)), joinedAt }
    : { ok: true, memberType: 'CONSUMER', loginId: null, joinedAt };
}

// ───── 비밀번호 재설정 ① 아이디 + 본인인증 → 재설정 토큰 ─────

export async function startPasswordReset(
  c: PoolClient,
  tenantId: number,
  req: Request,
  loginId: string,
  ip: string | null,
): Promise<{ ok: true; token: string; expiresAt: string } | Fail> {
  const draft = await verifiedDraft(c, req);
  if (!draft) return NEED_IDENTITY;
  const phoneHash = draft.idvPhoneHash!;
  // 같은 번호의 동시 요청이 제한을 함께 넘지 않도록 번호 단위로 잠급니다
  await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [phoneHash]);
  const { rows: cnt } = await c.query(
    `SELECT count(*)::int AS n FROM identity_attempts
      WHERE tenant_id = $1 AND phone_hash = $2 AND kind = 'RESET_FAIL' AND created_at > now() - interval '1 hour'`,
    [tenantId, phoneHash],
  );
  if (cnt[0].n >= RESET_FAIL_PER_HOUR) {
    await deleteDraft(c, draft.idHash);
    return { ok: false, status: 429, code: 'TOO_MANY_REQUESTS', message: '시도 횟수가 너무 많습니다. 1시간 뒤에 다시 시도해 주세요' };
  }
  await deleteDraft(c, draft.idHash); // 맞든 틀리든 인증 결과는 한 번만 씀 (아이디를 바꿔 가며 시도하려면 매번 다시 인증)

  const { rows } = await c.query(`SELECT id, ci, status, password_hash FROM users WHERE tenant_id = $1 AND login_id = $2 FOR UPDATE`, [
    tenantId,
    loginId,
  ]);
  const u = rows[0];
  const usable = u && u.password_hash && u.ci && u.ci === draft.identity!.ci && (u.status === 'ACTIVE' || u.status === 'LOCKED');
  if (!usable) {
    await c.query(`INSERT INTO identity_attempts (tenant_id, phone_hash, kind, ip) VALUES ($1, $2, 'RESET_FAIL', $3)`, [
      tenantId,
      phoneHash,
      ip,
    ]);
    await audit(c, { actorId: null, action: 'auth.password_reset_mismatch', ip }); // 아이디·번호는 남기지 않음
    return MISMATCH;
  }

  const userId = Number(u.id);
  await c.query(`DELETE FROM password_resets WHERE tenant_id = $1 AND expires_at < now() - interval '1 day'`, [tenantId]);
  // 예전에 받은 토큰은 무효로 (가장 최근 토큰 하나만 유효)
  await c.query('UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [userId]);
  const token = randomToken();
  const { rows: ins } = await c.query(
    `INSERT INTO password_resets (id_hash, tenant_id, user_id, ip, expires_at)
     VALUES ($1, $2, $3, $4, now() + make_interval(mins => $5)) RETURNING expires_at`,
    [sha256(token), tenantId, userId, ip, RESET_TOKEN_MINUTES],
  );
  await audit(c, { actorId: userId, action: 'auth.password_reset_requested', targetType: 'user', targetId: userId, ip });
  return { ok: true, token, expiresAt: new Date(ins[0].expires_at).toISOString() };
}

// ───── 비밀번호 재설정 ② 토큰 + 새 비밀번호 ─────

/**
 * 성공하면: 새 비밀번호 저장, 실패 횟수 0·잠금 해제, 이 사용자의 모든 세션 폐기, 토큰 사용 처리, 감사 기록.
 * 비밀번호 규칙에 맞지 않으면 예외(트랜잭션 취소) → 토큰은 그대로라 다시 입력할 수 있습니다.
 */
export async function resetPassword(c: PoolClient, tenantId: number, token: string, password: string, ip: string | null) {
  const { rows } = await c.query(
    `SELECT r.id_hash, r.user_id, u.login_id, u.status
       FROM password_resets r JOIN users u ON u.id = r.user_id
      WHERE r.id_hash = $1 AND r.tenant_id = $2 AND r.used_at IS NULL AND r.expires_at > now()
      FOR UPDATE OF r`,
    [sha256(token), tenantId],
  );
  const r = rows[0];
  if (!r || (r.status !== 'ACTIVE' && r.status !== 'LOCKED'))
    throw new ApiError(400, 'RESET_TOKEN_INVALID', '재설정 시간(15분)이 지났거나 이미 사용했습니다. 처음부터 다시 진행해 주세요');
  const problem = passwordProblem(password, r.login_id);
  if (problem) throw new ApiError(400, 'WEAK_PASSWORD', problem);

  const userId = Number(r.user_id);
  await c.query(
    `UPDATE users SET password_hash = $1, failed_logins = 0, status = CASE WHEN status = 'LOCKED' THEN 'ACTIVE' ELSE status END
      WHERE id = $2`,
    [await hashPassword(password), userId],
  );
  await c.query('UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [userId]);
  await revokeOtherSessions(c, userId, null); // 모든 기기 로그아웃
  await audit(c, {
    actorId: userId,
    action: 'auth.password_reset',
    targetType: 'user',
    targetId: userId,
    ip,
    before: { status: r.status },
    after: { status: 'ACTIVE', sessionsRevoked: true },
  });
}
