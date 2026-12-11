// POST /api/signup/complete — 가입 ④ 추천인 확인 → 계정 생성 + 자동 로그인 (ACC-07 → ACC-08)
import { z } from 'zod';
import { ok, route } from '@/lib/api';
import { sessionCookie } from '@/lib/session';
import { draftCookie, requireDraft } from '@/modules/member/draft';
import { completeGeneral } from '@/modules/member/signup';

const Input = z.object({ referrerCode: z.string().trim().max(40).optional() });

export const POST = route({ schema: Input, auth: 'public' }, async ({ input, c, tenantId, req, ip }) => {
  const draft = await requireDraft(c, req, 'GENERAL', { consents: true, identity: true, account: true });
  const r = await completeGeneral(c, tenantId, draft, input.referrerCode || null, { ip, ua: req.headers.get('user-agent') });
  return ok({ user: r.user, referrer: r.referrer }, 201, [
    ['Set-Cookie', sessionCookie(r.token)],
    ['Set-Cookie', draftCookie(null)],
  ]);
});
