// POST /api/signup/consumer — 간편 소비자 회원 가입 완료 (ACC-18): 약관 2종 + 휴대폰 본인인증(앞서 /api/auth/phone/*)
// member_type=CONSUMER, 아이디·비밀번호 없음, 추천인 = 추천 링크(개인몰 주인) 고정
import { z } from 'zod';
import { ok, route } from '@/lib/api';
import { sessionCookie } from '@/lib/session';
import { draftCookie, requireDraft } from '@/modules/member/draft';
import { completeConsumer } from '@/modules/member/signup';

const Input = z.object({
  agreements: z.array(z.object({ termsId: z.number().int().positive(), agreed: z.boolean() })).max(10),
});

export const POST = route({ schema: Input, auth: 'public' }, async ({ input, c, tenantId, req, ip }) => {
  const draft = await requireDraft(c, req, 'CONSUMER', { identity: true });
  const r = await completeConsumer(c, tenantId, draft, input.agreements, { ip, ua: req.headers.get('user-agent') });
  return ok({ user: r.user, referrer: r.referrer }, 201, [
    ['Set-Cookie', sessionCookie(r.token)],
    ['Set-Cookie', draftCookie(null)],
  ]);
});
