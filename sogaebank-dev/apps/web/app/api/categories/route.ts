// GET /api/categories — 카테고리 목록 (공개, categories.sort 순)
import { ok, route } from '@/lib/api';
import { listCategories } from '@/modules/catalog';

export const GET = route({ auth: 'public' }, async ({ c, tenantId }) => ok({ items: await listCategories(c, tenantId) }));
