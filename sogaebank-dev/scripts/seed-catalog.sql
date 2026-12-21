-- 개발용 상품·카테고리 데이터 (S2 CAT-1 · MALL-01~04). 운영에 넣지 않습니다.
-- 출처: 승인 시안 mockup/assets/common.js (DB.products · categories · sellers). 사진은 apps/web/public/products/
-- 표 주인 계정으로 실행 (RLS 건너뜀). 여러 번 실행해도 같은 결과(이미 있으면 건너뜀).
-- db-setup.mjs 가 SEED_DEV=1 일 때 seed-dev.sql 다음에 실행합니다.
-- 확인용 상품: 103 품절(SOLD_OUT) · 204 숨김(HIDDEN, 절대 안 보임) · 205 중개(MARKETPLACE, PV 0)
--              402 승인 대기 판매자(뷰티데이) 상품 → 판매 중이어도 안 보임 · 501 본사 직접 상품(seller_id NULL)
-- notice_info(상품정보제공고시)는 순서를 지키려고 [[항목, 내용], …] 배열로 넣습니다(JSON 객체도 읽을 수 있음).
-- products.pv 는 화면에서 pvOf(@sogaebank/bonus-engine)로 다시 계산하지만, 값은 같게 맞춰 둡니다 (floor(판매가 × 7 ÷ 11)).

-- 판매자 계정 (로그인 비밀번호 없음: 판매자센터 로그인은 S3 이후)
INSERT INTO users (tenant_id, login_id, name, roles) VALUES
  (1, 'greenfood', '오정민', '{member,seller}'),
  (1, 'healthplus', '문지호', '{member,seller}'),
  (1, 'beautyday', '신하린', '{member}')
ON CONFLICT (tenant_id, login_id) DO NOTHING;

INSERT INTO sellers (tenant_id, user_id, company, ceo, biz_no, mail_order_no, phone, email, default_sales_mode, status, applied_at, decided_at)
SELECT 1, u.id, v.company, v.ceo, v.biz_no, v.mail_order_no, v.phone, v.email, v.mode, v.status, v.applied::timestamptz, v.decided::timestamptz
FROM (VALUES
  ('greenfood', '그린푸드', '오정민', '123-45-67890', '제2026-서울강남-0001호', '02-111-2222', 'green@example.com', 'CONSIGN', 'APPROVED', '2026-09-01', '2026-09-02'),
  ('healthplus', '헬스플러스', '문지호', '234-56-78901', '제2026-경기성남-0002호', '031-222-3333', 'hp@example.com', 'DIRECT_BUY', 'APPROVED', '2026-09-15', '2026-09-16'),
  ('beautyday', '뷰티데이', '신하린', '456-78-90123', '제2026-서울마포-0004호', '02-444-5555', 'bd@example.com', 'MARKETPLACE', 'PENDING', '2026-11-26', NULL)
) AS v(login, company, ceo, biz_no, mail_order_no, phone, email, mode, status, applied, decided)
JOIN users u ON u.tenant_id = 1 AND u.login_id = v.login
ON CONFLICT (tenant_id, biz_no) DO NOTHING;

INSERT INTO categories (tenant_id, name, sort) VALUES
  (1, '식품', 1), (1, '건강', 2), (1, '생활', 3), (1, '뷰티', 4), (1, '가전', 5)
ON CONFLICT (tenant_id, name) DO UPDATE SET sort = EXCLUDED.sort;

INSERT INTO products (id, tenant_id, seller_id, seller_code, category_id, name, price, list_price, stock, sales_mode, pv,
                      pv_eligible, point_payable, status, description, notice_info, created_at, updated_at)
SELECT v.id, 1, s.id, v.code, c.id, v.name, v.price, v.list_price, v.stock, v.mode, v.pv,
       v.mode <> 'MARKETPLACE', v.mode <> 'MARKETPLACE', v.status, v.descr, v.notice::jsonb,
       now() - make_interval(days => v.age), now() - make_interval(days => v.age)
FROM (VALUES
  (101, 'greenfood', 'GF-101', '식품', '유기농 배추김치 2kg', 24900, 29000, 120, 'CONSIGN', 15845, 'ON_SALE', 10,
   '국산 유기농 배추와 고춧가루로 담근 김치입니다. 주문 후 담가 냉장 배송합니다.',
   '[["식품의 유형","배추김치"],["생산자 및 소재지","그린푸드 / 전북 ○○군"],["제조연월일","주문 후 제조"],["보관 방법","냉장 0~5℃"]]'),
  (102, 'greenfood', 'GF-102', '식품', '유기농 배추김치 5kg', 58900, 65000, 80, 'CONSIGN', 37481, 'ON_SALE', 9,
   '넉넉한 5kg 가족용 포장입니다.', NULL),
  (103, 'greenfood', 'GF-103', '식품', '국산 양갈비 패밀리 세트', 79800, 89000, 0, 'CONSIGN', 50781, 'SOLD_OUT', 8,
   '다음 입고는 판매자 공지를 확인해 주세요.', NULL),
  (201, 'healthplus', 'HP-201', '건강', '발 마사지기 프리미엄', 990000, 1200000, 15, 'DIRECT_BUY', 630000, 'ON_SALE', 7,
   '온열·지압 기능이 있는 발 마사지기입니다. 의료기기가 아닙니다.',
   '[["품명 및 모델명","발 마사지기 HP-FM1"],["정격전압·소비전력","220V / 45W"],["제조자","헬스플러스"],["A/S 책임자","소개뱅크 고객센터"]]'),
  (202, 'healthplus', 'HP-202', '건강', '꿀 스틱 30포 2세트', 44000, 52000, 200, 'DIRECT_BUY', 28000, 'ON_SALE', 6,
   '국산 아카시아 꿀을 한 번 먹기 좋게 나눴습니다.', NULL),
  (203, 'healthplus', 'HP-203', '건강', '천일염 300시간 숙성 60포', 147000, 150000, 60, 'DIRECT_BUY', 93545, 'ON_SALE', 5, NULL, NULL),
  (204, 'healthplus', 'HP-204', '생활', '수면 안대', 19900, 25000, 300, 'DIRECT_BUY', 12663, 'HIDDEN', 4, NULL, NULL),
  (205, 'healthplus', 'HP-205', '식품', '미네랄 워터 500ml 30병', 55000, 85000, 40, 'MARKETPLACE', 0, 'ON_SALE', 3,
   '판매자가 직접 판매·배송하는 중개 상품입니다.', NULL),
  (301, 'greenfood', 'GF-301', '식품', '100% 국산 참기름 300ml', 18900, NULL, 50, 'CONSIGN', 12027, 'ON_SALE', 2, NULL, NULL),
  (402, 'beautyday', 'BD-402', '뷰티', '수분 크림 50ml', 32000, 38000, 30, 'MARKETPLACE', 0, 'ON_SALE', 1, NULL, NULL),
  (501, NULL, NULL, '가전', '무선 전기포트 1.7L', 39000, 45000, 25, 'DIRECT_BUY', 24818, 'ON_SALE', 0,
   '소개뱅크가 직접 들여와 판매하는 상품입니다.', NULL)
) AS v(id, login, code, cat, name, price, list_price, stock, mode, pv, status, age, descr, notice)
JOIN categories c ON c.tenant_id = 1 AND c.name = v.cat
LEFT JOIN users u ON u.tenant_id = 1 AND u.login_id = v.login
LEFT JOIN sellers s ON s.tenant_id = 1 AND s.user_id = u.id
ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('products', 'id'), GREATEST((SELECT max(id) FROM products), 1));

INSERT INTO product_images (product_id, file_key, sort)
SELECT v.pid, v.key, 0
FROM (VALUES (101, '/products/p101.jpg'), (102, '/products/p102.jpg'), (103, '/products/p103.jpg'), (201, '/products/p201.jpg'),
             (202, '/products/p202.jpg'), (203, '/products/p203.jpg'), (204, '/products/p204.jpg'), (205, '/products/p205.jpg'),
             (102, '/products/p101.jpg')) AS v(pid, key)
WHERE EXISTS (SELECT 1 FROM products p WHERE p.id = v.pid)
  AND NOT EXISTS (SELECT 1 FROM product_images i WHERE i.product_id = v.pid AND i.file_key = v.key)
ORDER BY v.pid, v.key;
-- 102(5kg)는 두 번째 사진으로 2kg 사진을 씀 (사진 여러 장 화면 확인용)
UPDATE product_images SET sort = 1 WHERE product_id = 102 AND file_key = '/products/p101.jpg';

INSERT INTO product_options (product_id, name, value, extra_price, stock)
SELECT v.pid, v.name, v.value, v.extra, v.stock
FROM (VALUES (202, '구성', '30포 2세트', 0, 120), (202, '구성', '30포 4세트', 42000, 80)) AS v(pid, name, value, extra, stock)
WHERE EXISTS (SELECT 1 FROM products p WHERE p.id = v.pid)
  AND NOT EXISTS (SELECT 1 FROM product_options o WHERE o.product_id = v.pid AND o.value = v.value)
ORDER BY v.pid, v.extra;
