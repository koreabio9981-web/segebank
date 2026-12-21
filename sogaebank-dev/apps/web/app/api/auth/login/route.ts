import { z } from 'zod';
import { err, ok, route } from '@/lib/api';
import { sessionCookie } from '@/lib/session';
import { login, rememberMaxAge } from '@/modules/auth/service';

const Input = z.object({
  loginId: z.string().trim().min(1).max(40),
  password: z.string().min(1).max(128),
  remember: z.boolean().optional(),
}); // 로그인 상태 유지 (관리자는 무시)

export const POST = route({ schema: Input, auth: 'public' }, async ({ input, c, tenantId, ip, req }) => {
  const r = await login(c, tenantId, input.loginId, input.password, { ip, ua: req.headers.get('user-agent') });
  if (!r.ok) return err(r.status, r.code, r.message);
  const maxAgeSec = rememberMaxAge(r.user.roles, input.remember);
  return ok({ user: r.user, mfaRequired: r.mfaRequired, mfaSetupRequired: r.mfaSetupRequired, remembered: !!maxAgeSec }, 200, {
    'Set-Cookie': sessionCookie(r.token, { maxAgeSec }),
  });
});
