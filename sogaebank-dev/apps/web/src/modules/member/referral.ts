// 추천 링크·추천인 (ACC-03, ACC-07, ACC-18)
// 추천 코드 = 추천인의 아이디(login_id). /r/{코드} 로 들어오면 쿠키(7일)에 코드를 넣고, 가입 때 추천인으로 고정합니다.
import type { PoolClient } from 'pg';
import { mask } from '@/integrations';
import { ApiError } from '@/lib/errors';

export const REF_COOKIE = 'sgb_ref';
const REF_DAYS = 7;

export const REF_CODE_RE = /^[a-z0-9]{4,20}$/;
export function normalizeRefCode(code: string): string {
  let s = code;
  try {
    s = decodeURIComponent(code);
  } catch {
    /* 잘못된 % 표기는 그대로 두고 형식 검사에서 거름 */
  }
  return s.trim().toLowerCase();
}

export function refCookie(code: string | null): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return code
    ? `${REF_COOKIE}=${encodeURIComponent(code)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${REF_DAYS * 86400}${secure}`
    : `${REF_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export type Referrer = { userId: number; code: string; maskedName: string };

type Lookup = { ok: true; referrer: Referrer } | { ok: false; code: string; message: string; status: number };

/**
 * 추천인이 될 수 있는지 확인: 같은 사이트의 ACTIVE 일반 회원이고 members 행이 있어야 합니다.
 * TODO(판매원 등록 이후): 판매원 등록 기능(OFF)이 생기면 distributor_no 가 있는 회원만 추천인으로 허용
 *   ("추천인으로 지정할 수 없는 회원입니다", 05_ACCOUNT ACC-03 상태별 화면).
 * 정지·탈퇴 사실은 드러내지 않습니다.
 */
export async function lookupReferrer(c: PoolClient, tenantId: number, rawCode: string, opt: { lock?: boolean } = {}): Promise<Lookup> {
  const code = normalizeRefCode(rawCode);
  if (!REF_CODE_RE.test(code))
    return {
      ok: false,
      status: 404,
      code: 'REFERRER_NOT_FOUND',
      message: '추천 링크가 올바르지 않습니다. 링크를 보낸 분께 다시 확인해 주세요',
    };
  const { rows } = await c.query(
    `SELECT u.id, u.login_id, u.name, u.status, u.member_type, m.user_id AS member_id, m.left_at
       FROM users u LEFT JOIN members m ON m.user_id = u.id
      WHERE u.tenant_id = $1 AND u.login_id = $2 ${opt.lock ? 'FOR SHARE OF u' : ''}`,
    [tenantId, code],
  );
  const r = rows[0];
  if (!r)
    return {
      ok: false,
      status: 404,
      code: 'REFERRER_NOT_FOUND',
      message: '추천 링크가 올바르지 않습니다. 링크를 보낸 분께 다시 확인해 주세요',
    };
  if (r.status !== 'ACTIVE' || r.left_at)
    return { ok: false, status: 409, code: 'REFERRER_UNAVAILABLE', message: '지금은 이 추천인으로 가입할 수 없습니다' };
  if (!r.member_id || r.member_type !== 'GENERAL')
    return { ok: false, status: 409, code: 'REFERRER_NOT_ELIGIBLE', message: '추천인으로 지정할 수 없는 회원입니다' };
  return { ok: true, referrer: { userId: Number(r.id), code: String(r.login_id), maskedName: mask.name(r.name) } };
}

export async function requireReferrer(c: PoolClient, tenantId: number, code: string, opt: { lock?: boolean } = {}): Promise<Referrer> {
  const r = await lookupReferrer(c, tenantId, code, opt);
  if (!r.ok) throw new ApiError(r.status, r.code, r.message);
  return r.referrer;
}

/** 가입 임시 세션에 저장된 추천인(user id)을 다시 확인 (그사이 정지·탈퇴했을 수 있음) */
export async function referrerById(c: PoolClient, tenantId: number, userId: number, opt: { lock?: boolean } = {}): Promise<Referrer> {
  const { rows } = await c.query('SELECT login_id FROM users WHERE tenant_id = $1 AND id = $2', [tenantId, userId]);
  if (!rows[0]?.login_id) throw new ApiError(409, 'REFERRER_CHANGED', '추천인 정보가 바뀌었습니다. 추천인을 다시 확인해 주세요');
  const r = await lookupReferrer(c, tenantId, rows[0].login_id, opt);
  if (!r.ok) throw new ApiError(409, 'REFERRER_CHANGED', '추천인 정보가 바뀌었습니다. 추천인을 다시 확인해 주세요');
  return r.referrer;
}
