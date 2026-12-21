// 상품 API 입력 검사 (DEV_DESIGN 8-2 규칙 1)
import { z } from 'zod';
import { SORTS } from './cursor';
import { normalizeQuery } from './rules';
import { LIST_LIMIT_DEFAULT, LIST_LIMIT_MAX } from './service';

const ALL = new Set(['all', '전체']);

/** GET /api/products?cat=&q=&sort=&cursor=&limit= */
export const ListQuery = z.object({
  /** 카테고리 이름 또는 번호. all · 전체 · 빈 값 = 전체 */
  cat: z
    .string()
    .trim()
    .max(50)
    .optional()
    .transform((v) => (v && !ALL.has(v) ? v : undefined)),
  /** 검색어: 앞뒤 공백 제거 · 연속 공백 하나로 · 50자까지. 빈 값이면 검색 안 함 */
  q: z.string().max(200).transform(normalizeQuery).pipe(z.string().max(50)).optional(),
  sort: z.enum(SORTS).default('popular'),
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(LIST_LIMIT_MAX).default(LIST_LIMIT_DEFAULT),
});
export type ListQueryInput = z.infer<typeof ListQuery>;

/** 상품 번호: 양의 정수 */
export const ProductId = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
