// 장바구니·주문 금액 (MALL-05·06 계산 규칙). 배송비·PV·수당 포인트 차감은 @sogaebank/bonus-engine 만 씁니다.
import { pointsForPayment, pvOf, shippingFee } from '@sogaebank/bonus-engine';
import { ENGINE_MODE } from '@/modules/catalog';
import { productOf, type MockProduct } from '@/mock/mall';

export type Line = { productId: number; qty: number; option?: string; priceChangedFrom?: number; price?: number };
export type PricedLine = Line & { product: MockProduct; unit: number; total: number; pv: number; marketplace: boolean };
export type SellerGroup = { seller: string; lines: PricedLine[]; subtotal: number; ship: number; freeLeft: number };

const FREE_SHIP_FROM = 50_000;

export function priceLine(l: Line): PricedLine {
  const product = productOf(l.productId);
  const unit = l.price ?? product.price;
  const marketplace = product.salesMode === 'MARKETPLACE';
  return { ...l, product, unit, total: unit * l.qty, pv: pvOf(unit, ENGINE_MODE[product.salesMode]) * l.qty, marketplace };
}

/** 판매자 묶음마다 배송비(5만 원 이상 무료, 아니면 3,000원) · 포인트 가능 금액(중개 제외) · PV 합계 */
export function summarize(lines: Line[]) {
  const priced = lines.map(priceLine);
  const bySeller = new Map<string, PricedLine[]>();
  for (const l of priced) bySeller.set(l.product.sellerName, [...(bySeller.get(l.product.sellerName) ?? []), l]);
  const groups: SellerGroup[] = [...bySeller].map(([seller, ls]) => {
    const subtotal = ls.reduce((a, l) => a + l.total, 0);
    const ship = shippingFee(subtotal);
    return { seller, lines: ls, subtotal, ship, freeLeft: ship > 0 ? FREE_SHIP_FROM - subtotal : 0 };
  });
  const itemsTotal = groups.reduce((a, g) => a + g.subtotal, 0);
  const shipTotal = groups.reduce((a, g) => a + g.ship, 0);
  const marketplaceTotal = priced.filter((l) => l.marketplace).reduce((a, l) => a + l.total, 0);
  return {
    groups,
    lines: priced,
    count: priced.length,
    itemsTotal,
    shipTotal,
    total: itemsTotal + shipTotal,
    marketplaceTotal,
    /** 포인트를 쓸 수 있는 금액: 중개가 아닌 상품 합계 (배송비 제외) */
    pointable: itemsTotal - marketplaceTotal,
    pv: priced.reduce((a, l) => a + l.pv, 0),
  };
}

/** 수당 포인트 보유 P 로 낼 수 있는 가장 큰 원 (원 + 원천징수 포함 차감이 보유 이하) */
export function maxWonFromEarnings(held: number): number {
  let w = Math.floor((held * 967) / 1000);
  while (w > 0 && pointsForPayment(w) > held) w--;
  while (pointsForPayment(w + 1) <= held) w++;
  return w;
}

/** 포인트 사용 상자: 기본 순서 ① 보너스·적립금 → ② 충전 → ③ 수당(판매원만) */
export function pointPlan(p: { total: number; pointable: number; bonus: number; charge: number; earnings: number | null }) {
  let need = Math.min(p.pointable, p.total);
  const bonus = Math.min(p.bonus, need);
  need -= bonus;
  const charge = Math.min(p.charge, need);
  need -= charge;
  const earningsWon = p.earnings === null ? 0 : Math.min(maxWonFromEarnings(p.earnings), need);
  const earningsPoints = earningsWon ? pointsForPayment(earningsWon) : 0;
  const used = bonus + charge + earningsWon;
  return { bonus, charge, earningsWon, earningsPoints, used, rest: p.total - used };
}
