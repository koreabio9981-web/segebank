// GET /api/signup/status — 가입 임시 세션 진행 상태 (화면이 첫 미완료 단계로 돌려보낼 때 씀)
import { ok, route } from '@/lib/api';
import { findDraft } from '@/modules/member/draft';
import { draftStatus } from '@/modules/member/signup';

export const GET = route({ auth: 'public' }, async ({ c, tenantId, req }) => ok(await draftStatus(c, tenantId, await findDraft(c, req))));
