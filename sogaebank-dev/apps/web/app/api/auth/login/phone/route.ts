// POST /api/auth/login/phone — 휴대폰 인증 로그인 (ACC-01). 앞서 purpose=login 으로 인증을 마쳐야 함
// 간편 소비자 회원은 아이디가 없어 이 방법으로만 로그인. 관리자는 이 방법을 쓸 수 없음(아이디 + 2단계 인증)
import { err, ok, route } from '@/lib/api';
import { sessionCookie } from '@/lib/session';
import { draftCookie, requireDraft } from '@/modules/member/draft';
import { loginByPhone } from '@/modules/member/signup';

export const POST = route({ auth: 'public' }, async ({ c, tenantId, req, ip }) => {
  const draft = await requireDraft(c, req, 'LOGIN', { identity: true });
  const r = await loginByPhone(c, tenantId, draft, { ip, ua: req.headers.get('user-agent') });
  if (!r.ok) return err(r.status, r.code, r.message, { 'Set-Cookie': draftCookie(null) });
  return ok({ user: r.user }, 200, [
    ['Set-Cookie', sessionCookie(r.token)],
    ['Set-Cookie', draftCookie(null)],
  ]);
});
