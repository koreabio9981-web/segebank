/* 몰 카테고리 기본값 (시안 기준). 실제 메뉴는 (mall)/layout 이 DB categories 를 읽어 넘김 — DB 를 못 읽을 때만 이 값 */
export const MALL_CATEGORIES = ['식품', '건강', '생활', '뷰티', '가전'] as const;
export type MallCategory = (typeof MALL_CATEGORIES)[number];
