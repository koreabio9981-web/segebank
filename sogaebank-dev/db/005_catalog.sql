-- 상품 목록·검색용 색인 (S2 CAT-1 · MALL-01~04) + 판매자 표 칸 길이 고침 1건
-- 고침: sellers.settle_cycle 기본값 'SEMIMONTHLY'(11자)가 VARCHAR(10)을 넘어, settle_cycle 없이 판매자를 넣으면 실패하던 문제
ALTER TABLE sellers ALTER COLUMN settle_cycle TYPE VARCHAR(12);

-- 몰에 보이는 상품 = status ON_SALE / SOLD_OUT (HIDDEN · BLOCKED · REVIEW 는 절대 안 보임)

-- 목록: 사이트 · 카테고리 · 정렬(신상품 / 가격) — 커서는 (값, id) 순서
CREATE INDEX IF NOT EXISTS products_mall_new_idx ON products (tenant_id, created_at DESC, id DESC)
  WHERE status IN ('ON_SALE', 'SOLD_OUT');
CREATE INDEX IF NOT EXISTS products_mall_cat_idx ON products (tenant_id, category_id, created_at DESC, id DESC)
  WHERE status IN ('ON_SALE', 'SOLD_OUT');
CREATE INDEX IF NOT EXISTS products_mall_price_idx ON products (tenant_id, price, id)
  WHERE status IN ('ON_SALE', 'SOLD_OUT');

-- 상세: 사진 · 옵션 (product_id 로만 찾음)
CREATE INDEX IF NOT EXISTS product_images_product_idx ON product_images (product_id, sort, id);
CREATE INDEX IF NOT EXISTS product_options_product_idx ON product_options (product_id, id);

-- 검색(상품명 ILIKE '%검색어%'): pg_trgm 이 설치 가능한 DB 에서만 트라이그램 색인을 만듭니다.
-- 확장을 만들 권한이 없거나 확장이 없으면 건너뜁니다(검색은 색인 없이도 동작).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_trgm') THEN
    BEGIN
      CREATE EXTENSION IF NOT EXISTS pg_trgm;
      CREATE INDEX IF NOT EXISTS products_name_trgm_idx ON products USING gin (name gin_trgm_ops);
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'pg_trgm 을 만들 권한이 없어 검색 색인을 건너뜁니다';
    END;
  END IF;
END $$;
