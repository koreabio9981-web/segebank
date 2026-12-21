// 목록 커서 (DEV_DESIGN 8-2 규칙 3). 마지막 상품의 정렬 값을 base64url JSON 으로 넘깁니다.
import { ApiError } from '@/lib/errors';

export const SORTS = ['popular', 'new', 'price_asc', 'price_desc'] as const;
export type Sort = (typeof SORTS)[number];

/** s: 품절 여부(0 판매 중 → 1 품절 순), v: 정렬 값(신상품 = created_at 의 유닉스 마이크로초, 가격 = 원), i: 상품 id */
export type CursorKey = { s: 0 | 1; v: number; i: number };

export const sortKind = (sort: Sort): 'time' | 'price' => (sort === 'price_asc' || sort === 'price_desc' ? 'price' : 'time');

export function encodeCursor(k: CursorKey): string {
  return Buffer.from(JSON.stringify([k.s, k.v, k.i])).toString('base64url');
}

const bad = () => new ApiError(400, 'INVALID_CURSOR', '목록 위치 값이 올바르지 않습니다. 처음부터 다시 불러와 주세요');

export function decodeCursor(raw: string, sort: Sort): CursorKey {
  let arr: unknown;
  try {
    arr = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    throw bad();
  }
  if (!Array.isArray(arr) || arr.length !== 3) throw bad();
  const [s, v, i] = arr as unknown[];
  if ((s !== 0 && s !== 1) || !Number.isSafeInteger(i) || (i as number) <= 0) throw bad();
  if (!Number.isSafeInteger(v) || (v as number) < 0) throw bad();
  if (sortKind(sort) === 'price' && (v as number) > 1_000_000_000_000) throw bad();
  return { s, v: v as number, i: i as number };
}
