// POST /api/auth/password/reset/start — 비밀번호 재설정 ① (ACC-02). 앞서 purpose=recovery 로 휴대폰 본인인증을 마쳐야 함
// 아이디 + 본인인증 정보가 같은 계정이면 한 번 쓰는 재설정 토큰(15분)을 돌려줌.
// 아이디가 없거나 본인인증 정보가 달라도 같은 문구(RESET_MISMATCH) — 계정이 있는지 알 수 없게 함
import { z } from 'zod';
import { err, ok, route } from '@/lib/api';
import { startPasswordReset } from '@/modules/auth/recovery';
import { draftCookie } from '@/modules/member/draft';

const Input = z.object({ loginId: z.string().trim().toLowerCase().min(1).max(40) });

export const POST = route({ schema: Input, auth: 'public' }, async ({ input, c, tenantId, req, ip }) => {
  const r = await startPasswordReset(c, tenantId, req, input.loginId, ip);
  // 본인인증 결과를 썼으면 임시 세션 쿠키도 지움 (인증 전이면 진행 중인 가입을 건드리지 않음)
  const headers = r.ok || r.code !== 'IDENTITY_REQUIRED' ? { 'Set-Cookie': draftCookie(null) } : undefined;
  if (!r.ok) return err(r.status, r.code, r.message, headers);
  return ok({ resetToken: r.token, expiresAt: r.expiresAt }, 200, headers);
});
