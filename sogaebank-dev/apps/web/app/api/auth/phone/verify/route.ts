// POST /api/auth/phone/verify — 인증번호 확인. 결과(CI 등)는 가입 임시 세션에만 보관하고 화면에는 이름·생년월일만
// 가입이면 만 19세 미만·이미 가입된 사람(같은 CI)을 여기서 막음
import { z } from 'zod';
import { err, ok, route } from '@/lib/api';
import { requireDraft } from '@/modules/member/draft';
import { verifyCode } from '@/modules/member/identity';

const Input = z.object({ code: z.string().regex(/^\d{6}$/) });

export const POST = route({ schema: Input, auth: 'public' }, async ({ input, c, tenantId, req, ip }) => {
  const draft = await requireDraft(c, req, ['GENERAL', 'CONSUMER', 'LOGIN', 'RECOVERY']);
  if (draft.flow === 'GENERAL' && !draft.consentsAt) return err(409, 'SIGNUP_STEP', '약관 동의를 먼저 해 주세요');
  const r = await verifyCode(c, tenantId, draft, input.code, ip);
  if (!r.ok) return err(r.status, r.code, r.message);
  return ok({ name: r.name, birth: r.birth, next: draft.flow === 'GENERAL' ? '/signup/account' : null });
});
