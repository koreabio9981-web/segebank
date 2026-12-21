// GET /api/products/:id — 상품 상세 (공개). 숨김·정지·검토 중·다른 사이트 상품은 404 PRODUCT_NOT_FOUND
import { ok, route } from '@/lib/api';
import { getProduct, ProductId } from '@/modules/catalog';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return route({ auth: 'public' }, async ({ c, tenantId }) => ok(await getProduct(c, tenantId, ProductId.parse(id))))(req);
}
