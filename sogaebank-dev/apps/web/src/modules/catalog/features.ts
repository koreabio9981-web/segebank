// 사이트 기능 켜기·끄기 (tenants.features). 값이 없거나 이상하면 db/001 기본값과 같은 쪽(꺼짐)으로 봅니다.
// features.mlm=false 사이트에서는 PV 를 상품 카드·상세·API 응답 어디에도 내보내지 않습니다(DEV_DESIGN 8-2 규칙 5, 등록증 전).
import type { PoolClient } from 'pg';

export type SiteFeatures = { mlm: boolean; seller: boolean; memberShop: boolean; points: boolean };

/** db/001_core.sql tenants.features 기본값 */
export const DEFAULT_FEATURES: SiteFeatures = { mlm: false, seller: true, memberShop: false, points: false };

export function parseFeatures(raw: unknown): SiteFeatures {
  const f = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const flag = (k: string, d: boolean) => (typeof f[k] === 'boolean' ? (f[k] as boolean) : d);
  return {
    mlm: flag('mlm', DEFAULT_FEATURES.mlm),
    seller: flag('seller', DEFAULT_FEATURES.seller),
    memberShop: flag('member_shop', DEFAULT_FEATURES.memberShop),
    points: flag('points', DEFAULT_FEATURES.points),
  };
}

/** 매번 DB 에서 읽음(기억해 두지 않음): 관리자가 바꾸면 바로 반영 */
export async function siteFeatures(c: PoolClient, tenantId: number): Promise<SiteFeatures> {
  const { rows } = await c.query<{ features: unknown }>('SELECT features FROM tenants WHERE id = $1', [tenantId]);
  return parseFeatures(rows[0]?.features);
}
