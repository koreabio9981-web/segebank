// GET /api/terms/current — 지금 시행 중인 약관(종류별 최신 버전). 가입 화면 [보기]에서도 씀
import { ok, route } from '@/lib/api';
import { currentTerms, SIGNUP_TERMS } from '@/modules/consent/terms';

export const GET = route({ auth: 'public' }, async ({ c }) => {
  const items = await currentTerms(c);
  return ok({
    items,
    signup: SIGNUP_TERMS.map((t) => ({ ...t, terms: items.find((x) => x.kind === t.kind) ?? null })),
  });
});
