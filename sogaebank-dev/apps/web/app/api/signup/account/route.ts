// POST /api/signup/account — 가입 ③ 아이디·비밀번호 (ACC-06). 본인인증을 마친 임시 세션만
import { z } from 'zod';
import { ok, route } from '@/lib/api';
import { requireDraft } from '@/modules/member/draft';
import { saveAccount } from '@/modules/member/signup';

const Input = z.object({
  loginId: z.string().trim().toLowerCase().max(40),
  password: z.string().max(128),
  email: z.union([z.literal(''), z.email().max(100)]).optional(),
});

export const POST = route({ schema: Input, auth: 'public' }, async ({ input, c, tenantId, req }) => {
  const draft = await requireDraft(c, req, 'GENERAL', { consents: true, identity: true });
  return ok(await saveAccount(c, tenantId, draft, { loginId: input.loginId, password: input.password, email: input.email || null }));
});
