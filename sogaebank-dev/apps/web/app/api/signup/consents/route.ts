// POST /api/signup/consents — 가입 ① 약관 동의. 가입 임시 세션(30분)을 새로 시작하고 쿠키로 내려보냄 (ACC-04)
import { z } from 'zod';
import { ok, route } from '@/lib/api';
import { readCookie } from '@/lib/session';
import { draftCookie } from '@/modules/member/draft';
import { REF_COOKIE } from '@/modules/member/referral';
import { startGeneral } from '@/modules/member/signup';

const Input = z.object({
  agreements: z.array(z.object({ termsId: z.number().int().positive(), agreed: z.boolean() })).max(10),
});

export const POST = route({ schema: Input, auth: 'public' }, async ({ input, c, tenantId, req }) => {
  const r = await startGeneral(c, tenantId, input.agreements, readCookie(req, REF_COOKIE));
  return ok({ next: r.next }, 200, { 'Set-Cookie': draftCookie(r.token) });
});
