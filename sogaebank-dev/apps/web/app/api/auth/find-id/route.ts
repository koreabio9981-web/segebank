// POST /api/auth/find-id — 아이디 찾기 (ACC-02). 앞서 purpose=recovery 로 휴대폰 본인인증을 마쳐야 함
// 그 본인인증 정보로 가입한 아이디를 가려서(ki***1) 가입일과 함께 돌려줌. 이메일 찾기는 제공하지 않음
import { err, ok, route } from '@/lib/api';
import { findLoginId } from '@/modules/auth/recovery';
import { draftCookie } from '@/modules/member/draft';

export const POST = route({ auth: 'public' }, async ({ c, tenantId, req, ip }) => {
  const r = await findLoginId(c, tenantId, req, ip);
  // 본인인증 결과를 썼으면 임시 세션 쿠키도 지움 (인증 전이면 진행 중인 가입을 건드리지 않음)
  const headers = r.ok || r.code !== 'IDENTITY_REQUIRED' ? { 'Set-Cookie': draftCookie(null) } : undefined;
  if (!r.ok) return err(r.status, r.code, r.message, headers);
  return ok({ memberType: r.memberType, loginId: r.loginId, joinedAt: r.joinedAt }, 200, headers);
});
