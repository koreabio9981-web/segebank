// POST /api/auth/password/reset — 비밀번호 재설정 ② (ACC-02): 재설정 토큰 + 새 비밀번호
// 성공하면 그 사용자의 모든 세션 폐기, 실패 횟수·잠금 해제, 감사 기록. 토큰은 한 번만 쓸 수 있음
import { z } from 'zod';
import { ok, route } from '@/lib/api';
import { resetPassword } from '@/modules/auth/recovery';

const Input = z.object({ token: z.string().min(20).max(100), password: z.string().min(1).max(128) });

export const POST = route({ schema: Input, auth: 'public' }, async ({ input, c, tenantId, ip }) => {
  await resetPassword(c, tenantId, input.token, input.password, ip);
  return ok({ reset: true, allSessionsLoggedOut: true });
});
