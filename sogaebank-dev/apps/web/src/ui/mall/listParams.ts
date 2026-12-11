/* 몰 목록 화면의 주소 값 읽기 (화면은 너그럽게: 모르는 정렬 → 추천순, 잘못된 커서 → 처음부터) */
import { decodeCursor, SORTS, type Sort } from '@/modules/catalog';
import { firstParam } from './format';

export type ListSearchParams = Promise<Record<string, string | string[] | undefined>>;

export const PAGE_SIZE = 20;

export function readListParams(sp: Record<string, string | string[] | undefined>): { sort: Sort; cursor?: string } {
  const raw = firstParam(sp.sort);
  const sort: Sort = (SORTS as readonly string[]).includes(raw ?? '') ? (raw as Sort) : 'popular';
  const c = firstParam(sp.cursor);
  if (!c || c.length > 200) return { sort };
  try {
    decodeCursor(c, sort);
    return { sort, cursor: c };
  } catch {
    return { sort };
  }
}
