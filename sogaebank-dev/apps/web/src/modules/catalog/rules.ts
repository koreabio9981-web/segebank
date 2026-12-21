// 상품 표시 규칙 (CAT-1 읽기 · MALL-01~04). 금액 계산은 @sogaebank/bonus-engine 만 씁니다.
import { pvOf, shippingFee, type SaleMode } from '@sogaebank/bonus-engine';

export type SalesMode = 'DIRECT_BUY' | 'CONSIGN' | 'MARKETPLACE';
export type ProductStatus = 'ON_SALE' | 'SOLD_OUT' | 'HIDDEN' | 'BLOCKED' | 'REVIEW';

/** 몰에 보이는 상태. HIDDEN · BLOCKED · REVIEW 는 목록·검색·상세 어디에도 나오지 않습니다 */
export const VISIBLE_STATUSES: readonly ProductStatus[] = ['ON_SALE', 'SOLD_OUT'];

/** DB 판매 방식 → 계산 패키지 판매 방식 */
export const ENGINE_MODE: Record<SalesMode, SaleMode> = { DIRECT_BUY: 'DIRECT', CONSIGN: 'CONSIGN', MARKETPLACE: 'MARKET' };

/** 판매 주체 표시 (01_MALL MALL-04 판매 주체 줄) */
export const SALES_MODE_LABEL: Record<SalesMode, string> = { DIRECT_BUY: '직매입', CONSIGN: '위탁', MARKETPLACE: '중개' };

/**
 * 규칙 1. PV 는 판매가로 읽을 때마다 계산합니다(판매자가 정할 수 없음).
 * 중개 상품·PV 제외 상품은 0. 관리자 예외(pv_override)만 저장된 값을 그대로 씁니다.
 */
export function productPv(p: { price: number; salesMode: SalesMode; pvEligible: boolean; pvOverride: boolean; storedPv: number }): number {
  if (p.salesMode === 'MARKETPLACE' || !p.pvEligible) return 0;
  if (p.pvOverride) return p.storedPv;
  return pvOf(p.price, ENGINE_MODE[p.salesMode]);
}

/** 할인율(%) 표시용. 정가가 판매가보다 클 때만 (예: 29,000 → 24,900 = 14%) */
export function discountRate(price: number, listPrice: number | null): number {
  if (!listPrice || listPrice <= price) return 0;
  return Math.round(((listPrice - price) * 100) / listPrice);
}

/** 규칙 13. 배송비 안내: 판매자 묶음마다 기본 배송비, 묶음 합계 5만 원 이상 무료. 이 상품 1개만 살 때 배송비도 함께 */
export function shippingInfo(price: number): { baseFee: number; singleItemFee: number } {
  return { baseFee: shippingFee(0), singleItemFee: shippingFee(price) };
}

/** 사진 주소. 지금은 public/ 아래 정적 파일('/products/…')만. 파일 저장소 연동 후 바뀜 */
export function imageUrl(fileKey: string | null | undefined): string | null {
  if (!fileKey) return null;
  return fileKey.startsWith('/') && !fileKey.startsWith('//') ? fileKey : null;
}

/** ILIKE 검색어 이스케이프: \ % _ 를 글자 그대로 찾게 함 (ESCAPE '\') */
export function likeEscape(q: string): string {
  return q.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** 검색어 다듬기: 앞뒤 공백 제거 · 연속 공백 하나로 */
export function normalizeQuery(q: string | null | undefined): string {
  return (q ?? '').trim().replace(/\s+/g, ' ');
}
