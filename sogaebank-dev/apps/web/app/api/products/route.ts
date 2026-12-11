// GET /api/products?cat=&q=&sort=&cursor=&limit= — 몰 상품 목록 (공개, 커서 방식)
import { ok, route } from '@/lib/api';
import { listProducts, ListQuery } from '@/modules/catalog';

export const GET = route({ schema: ListQuery, auth: 'public' }, async ({ c, tenantId, input }) =>
  ok(await listProducts(c, tenantId, input)),
);
