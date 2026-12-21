// GET /api/referrals/:code — 추천 코드(추천인 아이디) 확인 → 가린 이름만 (예: 김*수)
import { err, ok, route } from '@/lib/api';
import { lookupReferrer } from '@/modules/member/referral';

export const GET = route({ auth: 'public' }, async ({ c, tenantId, req }) => {
  const code = new URL(req.url).pathname.split('/').pop() ?? '';
  const r = await lookupReferrer(c, tenantId, code);
  if (!r.ok) return err(r.status, r.code, r.message);
  return ok({ code: r.referrer.code, name: r.referrer.maskedName });
});
