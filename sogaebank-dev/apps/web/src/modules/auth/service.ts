// 로그인 · 2단계 인증 · 비밀번호 변경 (AUTH-1·2)
import type { PoolClient } from 'pg';
import { audit } from '@/lib/audit';
import { decrypt, encrypt } from '@/lib/crypto';
import { ApiError } from '@/lib/errors';
import { createSession, isAdmin, revokeOtherSessions, type SessionUser } from '@/lib/session';
import { newTotpSecret, otpauthUri, verifyTotp } from '@/lib/totp';
import { burnTime, hashPassword, passwordProblem, verifyPassword } from './password';

export const MAX_FAILED = 5;

/**
 * 로그인 상태 유지: 체크하면 회원 세션 쿠키를 14일 영구 쿠키로(브라우저를 닫아도 남음). 관리자는 체크해도 적용하지 않음.
 * 미사용 자동 로그아웃(회원 30분, DEV_DESIGN 7장 15·15장 2)은 그대로입니다 — 쿠키가 남아도 30분 동안 쓰지 않은 세션은 서버가 폐기.
 */
export const REMEMBER_DAYS = 14;
export const rememberMaxAge = (roles: string[], remember: boolean | undefined): number | undefined =>
  remember && !isAdmin(roles) ? REMEMBER_DAYS * 24 * 3600 : undefined;

export type LoginResult =
  | { ok: true; token: string; user: { id: number; name: string; roles: string[] }; mfaRequired: boolean; mfaSetupRequired: boolean }
  | { ok: false; status: number; code: string; message: string };

const BAD = { ok: false as const, status: 401, code: 'INVALID_CREDENTIALS', message: '아이디 또는 비밀번호가 맞지 않습니다' };

/** 실패해도 예외를 던지지 않습니다(실패 횟수·잠금 기록을 저장해야 하므로) */
export async function login(
  c: PoolClient,
  tenantId: number,
  loginId: string,
  password: string,
  meta: { ip: string | null; ua: string | null },
): Promise<LoginResult> {
  const { rows } = await c.query(
    `SELECT id, name, roles, password_hash, status, failed_logins, (mfa_secret_enc IS NOT NULL) AS has_mfa
       FROM users WHERE tenant_id = $2 AND login_id = $1 FOR UPDATE`,
    [loginId, tenantId],
  );
  const u = rows[0];
  if (!u || !u.password_hash) {
    await burnTime(password);
    return BAD;
  }
  if (u.status === 'LOCKED')
    return {
      ok: false,
      status: 423,
      code: 'ACCOUNT_LOCKED',
      message: `비밀번호를 ${MAX_FAILED}번 틀려 잠겼습니다. 비밀번호 찾기로 다시 설정해 주세요`,
    };
  if (u.status !== 'ACTIVE') {
    await burnTime(password);
    return BAD;
  }

  const id = Number(u.id);
  if (!(await verifyPassword(u.password_hash, password))) {
    const failed = u.failed_logins + 1;
    const lock = failed >= MAX_FAILED;
    await c.query(`UPDATE users SET failed_logins = $1, status = CASE WHEN $2 THEN 'LOCKED' ELSE status END WHERE id = $3`, [
      failed,
      lock,
      id,
    ]);
    await audit(c, {
      actorId: id,
      action: lock ? 'auth.locked' : 'auth.login_failed',
      targetType: 'user',
      targetId: id,
      after: { failed },
      ip: meta.ip,
    });
    return lock
      ? {
          ok: false,
          status: 423,
          code: 'ACCOUNT_LOCKED',
          message: `비밀번호를 ${MAX_FAILED}번 틀려 잠겼습니다. 비밀번호 찾기로 다시 설정해 주세요`,
        }
      : BAD; // 남은 횟수를 보여 주면 아이디가 있는지 드러나므로 같은 문구만 돌려줍니다(횟수는 감사 기록에만)
  }

  if (u.failed_logins > 0) await c.query('UPDATE users SET failed_logins = 0 WHERE id = $1', [id]);
  const admin = isAdmin(u.roles);
  const token = await createSession(c, tenantId, id, u.roles, { ...meta, mfaOk: !admin });
  await audit(c, { actorId: id, action: 'auth.login', targetType: 'user', targetId: id, ip: meta.ip });
  return { ok: true, token, user: { id, name: u.name, roles: u.roles }, mfaRequired: admin, mfaSetupRequired: admin && !u.has_mfa };
}

/** 관리자 2단계 인증 처음 설정: 비밀 키를 만들어 암호화 저장하고, 인증 앱에 등록할 주소를 돌려줌 */
export async function setupMfa(c: PoolClient, user: SessionUser) {
  if (!isAdmin(user.roles)) throw new ApiError(403, 'FORBIDDEN', '관리자만 설정할 수 있습니다');
  if (user.hasMfa) throw new ApiError(409, 'MFA_ALREADY_SET', '이미 설정되어 있습니다. 초기화는 최고관리자에게 요청하세요');
  const secret = newTotpSecret();
  await c.query('UPDATE users SET mfa_secret_enc = $1 WHERE id = $2', [encrypt(secret), user.userId]);
  await audit(c, { actorId: user.userId, action: 'auth.mfa_setup', targetType: 'user', targetId: user.userId });
  return { otpauthUri: otpauthUri(secret, String(user.userId)), secret };
}

export async function verifyMfa(c: PoolClient, user: SessionUser, code: string, ip: string | null) {
  const { rows } = await c.query('SELECT mfa_secret_enc FROM users WHERE id = $1', [user.userId]);
  const enc: Buffer | null = rows[0]?.mfa_secret_enc ?? null;
  if (!enc) throw new ApiError(409, 'MFA_NOT_SET', '먼저 2단계 인증을 설정해 주세요');
  if (!verifyTotp(decrypt(enc), code)) {
    await audit(c, { actorId: user.userId, action: 'auth.mfa_failed', targetType: 'user', targetId: user.userId, ip });
    return false;
  }
  await c.query('UPDATE sessions SET mfa_ok = true WHERE id_hash = $1', [user.idHash]);
  await audit(c, { actorId: user.userId, action: 'auth.mfa_ok', targetType: 'user', targetId: user.userId, ip });
  return true;
}

/** 비밀번호 변경: 현재 비밀번호 확인 → 규칙 검사 → 저장 → 다른 기기 모두 로그아웃 (TECH_SPEC `/api/me/password`) */
export async function changePassword(c: PoolClient, user: SessionUser, current: string, next: string, ip: string | null) {
  const { rows } = await c.query('SELECT login_id, password_hash FROM users WHERE id = $1 FOR UPDATE', [user.userId]);
  const u = rows[0];
  if (!u?.password_hash) throw new ApiError(400, 'NO_PASSWORD', '휴대폰 인증으로 로그인하는 회원은 비밀번호가 없습니다');
  if (!(await verifyPassword(u.password_hash, current))) throw new ApiError(400, 'WRONG_PASSWORD', '현재 비밀번호가 맞지 않습니다');
  const problem = passwordProblem(next, u.login_id);
  if (problem) throw new ApiError(400, 'WEAK_PASSWORD', problem);
  if (current === next) throw new ApiError(400, 'SAME_PASSWORD', '지금과 다른 비밀번호를 입력해 주세요');
  await c.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(next), user.userId]);
  await revokeOtherSessions(c, user.userId, user.idHash);
  await audit(c, { actorId: user.userId, action: 'auth.password_changed', targetType: 'user', targetId: user.userId, ip });
}
