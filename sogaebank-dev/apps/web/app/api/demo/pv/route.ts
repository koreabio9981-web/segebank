// 예시 API: 판매가 → PV·배송비 계산 (입력 검사 · 응답 형식 · 공용 계산 패키지 사용법 보기용)
// features.mlm=false 사이트에서는 PV 를 내보내지 않으므로 이 API 도 404 (DEV_DESIGN 8-2 규칙 5)
import { z } from 'zod';
import { pvOf, shippingFee } from '@sogaebank/bonus-engine';
import { ok, route } from '@/lib/api';
import { ApiError } from '@/lib/errors';
import { siteFeatures } from '@/modules/catalog';

const Input = z.object({
  price: z.coerce.number().int().min(0).max(20_000_000), // 규칙 10: 판매가 상한 2,000만 원
  mode: z.enum(['DIRECT', 'CONSIGN', 'MARKET']).default('DIRECT'),
});

export const GET = route({ schema: Input, auth: 'public' }, async ({ input: { price, mode }, c, tenantId }) => {
  if (!(await siteFeatures(c, tenantId)).mlm) throw new ApiError(404, 'NOT_FOUND', '없는 주소입니다');
  return ok({ price, mode, pv: pvOf(price, mode), shipping: shippingFee(price) });
});
