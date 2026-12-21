# 소개뱅크 개발 인계서 (v1.0, 2026-12-05)

> 대상: 기존 소개뱅크 프로젝트에 이 설계·시안을 연동할 개발자
> 범위: 이 저장소는 **설계와 시안**까지입니다. 실제 코드는 기존 프로젝트에서 만듭니다. 이 문서는 "어느 화면에 어떤 API·표가 필요한지"와 "어떤 순서로 만들지"를 한곳에 모은 것입니다.
> 분양 B·C(독립몰·솔루션 분양)와 피그마 작업은 **보류** 상태라 제외했습니다.

---

## 1. 결론: 이렇게 진행하세요

1. **기존 프로젝트와 차이 확인(1주)**: 아래 8장 질문표를 채웁니다. 기존 회원·주문·결제 표가 있으면 새 표를 만들지 말고 칸을 더합니다.
2. **구매 확정까지 먼저(3~4주)**: 가입 → 몰 주문 → 판매자 발송 → 구매 확정. 구매 확정이 모든 실적의 출발점입니다.
3. **그다음 돈 흐름(4~6주)**: PV → 일간 정산(90/10) → 지갑 → 출금(2인 승인).
4. **마지막으로 확장(2~3주)**: 개인몰·간편 소비자 회원·바이럴·파손 반품.

> 기간은 개발자 2명 기준 추정입니다. 기존 프로젝트에 이미 있는 기능만큼 줄어듭니다.

---

## 2. 인계 묶음 (읽는 순서)

| 순서 | 파일 | 무엇을 보나 |
|---|---|---|
| 1 | 이 문서 | 화면·API·표 대응, 개발 순서, 완료 기준 |
| 2 | 시안 링크 또는 `demo-site/` | 실제 화면과 흐름 (93개 화면). 여러 명이 함께 보려면 `demo-server/` |
| 3 | `docs/screens/01~06_*.md` | 화면별 상세 설계 (구성 요소, 입력 규칙, 버튼 동작, 상태별 화면) |
| 4 | `docs/dev/TECH_SPEC.md` | 구조, API 전체 목록(5장), 권한(6장), 수당 엔진(7장), 백그라운드 작업(8장) |
| 5 | `docs/dev/schema.sql` | PostgreSQL 16 표 55개 (실행 가능한 초안, RLS 포함) |
| 6 | `docs/BONUS_RULES_V1.0.md` | 수당 기준서 (PV·직추천·바이너리·롤업·직급, 33%/35%) |
| 7 | `docs/DAILY_SETTLEMENT_DESIGN.md` | 일간 정산 00:30, 90%/10%, 월말 확정 |
| 8 | `docs/screens/ISSUES.md` | 결정된 사항과 남은 결정 |
| 9 | `simulation/` | 수당 계산 엑셀 예시 (엔진 검증용 기대값) |

---

## 3. 꼭 지켜야 할 결정 사항 (요약)

| 번호 | 규칙 | 근거 |
|---|---|---|
| 1 | PV = floor(판매가 ÷ 1.1 × 0.7). 중개(오픈마켓) 상품은 PV 0, 포인트 결제 불가 | 기준서 제2조 |
| 2 | 수당 포인트로 결제 시 원천징수 포함 환산: 원 + floor(원 × 33 ÷ 967) (10,000원 → 10,341P) | 기준서·지갑 설계 |
| 3 | 일간 정산 매일 00:30, 전날 구매 확정분. 출금 가능 90% · 정산 대기 10% | 일간 정산 설계 |
| 4 | 월말 33% 비례 삭감 기준, 연간 법정 상한 35% 감시 | 기준서, 방문판매법 |
| 5 | 출금: 최소 10,000P, 1,000P 단위, 원천징수 3.3%. 주민번호·계좌 없으면 보류 | OFF-06 |
| 6 | 출금 배치·월말 확정 승인은 **항상 2인** (같은 계정 2회 승인 거부, 최고관리자도 단독 불가) | TECH_SPEC 6장 |
| 7 | 수당 규정 변경은 통지일 + 3개월 이후만 적용 | 기준서 제17조 |
| 8 | **비회원 거래 불가**: 비회원은 보기·장바구니까지만. 주문·조회·취소·반품은 회원만 | 2026-12-04 결정 |
| 9 | **간편 소비자 회원**: 휴대폰 인증 로그인, `users.member_type=CONSUMER`, 추천인 = 개인몰 주인(변경 불가). 실적(PV)은 몰 주인에게 | 2026-12-04 결정, 변호사 확인 대기 |
| 10 | 상품 1개 판매가 상한 200만 원 (관리자가 변경 가능, `settings.priceCap`) | 2026-12-04 결정 |
| 11 | 발송 기한 = 결제일 + 영업일 3일 (주말·공휴일 제외, 공휴일 목록은 관리자 관리) | 2026-12-04 결정 |
| 12 | 파손 반품은 재판매 금지 → 회사 보관(30일 무료) → 판매자별로 모아 착불 반송. 비용은 판매자 부담(배송 중 파손은 택배사에 청구), 직매입은 회사, 구매자 과실은 반품 거절 | 2026-12-04·05 결정 |
| 13-1 | 영어 번역은 메뉴·버튼·안내 문구까지. 약관·기준서는 한국어본 우선(이용약관 제21조) | 2026-12-05 결정 |
| 13 | 하위 회원 이름은 가림 (이*연), 판매자에게 구매자 정보는 배송 완료 후 가림 | 개인정보 |
| 14 | 관리자 자동 로그아웃 15분, 회원 30분 | TECH_SPEC 10장 |
| 15 | 돈과 관련된 POST는 `Idempotency-Key` 필수, 응답은 `{data}` / `{error:{code,message}}` | TECH_SPEC 5장 |

---

## 4. 화면 ↔ API ↔ 표 대응표

> API는 `TECH_SPEC.md` 5장 이름 그대로입니다. 표는 `schema.sql` 이름입니다. "공통" 표(users, members, audit_logs)는 거의 모든 화면에 쓰이므로 꼭 필요한 경우만 적었습니다.

### 4-1. 몰 (MALL, 9개)

| 화면 | 주요 API | 주요 표 | 개발 주의 |
|---|---|---|---|
| MALL-01 홈 | `GET /api/products` · `/categories` · `GET /api/notices?audience=` | products, product_images, categories | 판매 주체(직매입·위탁·중개) 표시 |
| MALL-02 카테고리 목록 | `GET /api/products?cat=&sort=&cursor=` | products, categories | 커서 페이지 |
| MALL-03 검색 | `GET /api/products?q=` | products | 금지어·빈 결과 화면 |
| MALL-04 상품 상세 | `GET /api/products/:id` · `POST /api/me/wishlist/:productId` | products, product_options, product_images, wishlists | PV 표시, 중개 상품 고지 |
| MALL-05 장바구니 | `GET/POST/PATCH /api/cart` | carts | 판매자별 묶음·배송비, 비회원은 담기까지만 |
| MALL-06 주문·결제 | `POST /api/orders` · `POST /api/payments/prepare` · `/confirm` · `/webhook` | orders, order_items, payments, point_tx, consents | 결제 동의 체크, 포인트 사용 순서, 수당 포인트 환산(규칙 2), 웹훅 서명·금액 재확인 |
| MALL-07 주문 완료 | `GET /api/orders/:orderNo` | orders, mutual_aid_records | 공제번호 표시 |
| MALL-08 마이페이지 | `GET /api/me/orders` · `POST /api/order-items/:id/confirm` · `/cancel-request` · `/return-request` · `GET/POST /api/me/addresses` | orders, order_items, order_item_returns, member_addresses | 상품별 확정·취소·반품, 청약철회 7일 |
| MALL-09 고객센터 | `GET /api/notices` · `GET/POST /api/me/inquiries` | notices, inquiries | |

### 4-2. 회원 오피스 (OFF, 19개 + 전체 메뉴·언어)

| 화면 | 주요 API | 주요 표 | 개발 주의 |
|---|---|---|---|
| OFF-01 오피스 홈 | `GET /api/office/summary` | earnings_ledger, bonus_items, members | 추천 코드·링크 |
| OFF-02 매출 내역 | `GET /api/office/sales` | orders, order_items | 구매 확정분 자동 반영 |
| OFF-03 수당 내역 | `GET /api/office/bonuses?type=&from=&to=` | bonus_items, bonus_runs | 수당 4종 |
| OFF-04 일별 정산 | `GET /api/office/bonuses/daily?month=` · `/trueup?month=` | bonus_runs, earnings_ledger | 90%/10% 표시 |
| OFF-05 직급·자격 | `GET /api/office/rank` | qualification_daily, rank_history | 직전 30일 PV |
| OFF-06 포인트 지갑·출금 | `GET /api/wallet` · `/wallet/ledger` · `POST /api/withdrawals` · `GET /api/withdrawals` · `POST /api/withdrawals/:id/cancel` | earnings_ledger, withdrawals, point_lots, point_tx | 재인증, 규칙 5, 월말 22:00 자동 지급 |
| OFF-07 바이너리 조직도 | `GET /api/office/tree/binary?root=&depth=` · `/binary/volume` | members, binary_volume, binary_carry_lots | 좌·우 누적, 소실적, 이월 |
| OFF-08 추천 계보도 | `GET /api/office/tree/sponsor?root=&depth=` | members | 이름 가림, 휴대폰은 목록 |
| OFF-09 마이팀 | `GET /api/office/team?gen=&rank=&status=&q=&sort=&cursor=` | members, qualification_daily | 이름 가림 |
| OFF-10 판매원 등록 | `POST /api/distributor/register` · `GET /api/distributor/placement-check?parent=` | members, distributor_tax_ids, consents | `features.mlm=false`면 403 |
| OFF-11 등록증 | `GET /api/distributor/card?format=pdf` | members | |
| OFF-12 수당 기준서 | `GET /api/bonus-plans/public` | bonus_plans | 현재·예고 버전 |
| OFF-13 판매원 탈퇴 | `POST /api/distributor/leave` | members, audit_logs | 진행 중 출금 확인 |
| OFF-14~16 개인정보·수정·비밀번호 | `GET/PATCH /api/me` · `POST /api/me/password` | users | 비밀번호 변경 시 다른 세션 로그아웃 |
| OFF-17 금융정보 | `PUT /api/me/bank-account` · `PUT /api/me/tax-id` | members, distributor_tax_ids, sensitive_access_logs | 재인증, 주민번호 암호화 |
| OFF-18 공지 / OFF-19 문의 | `GET /api/notices?audience=` · `/api/me/inquiries` | notices, inquiries | |
| 전체 메뉴 · 언어 (2026-12-04) | 없음 (화면) | users.locale | SMART79 순서 메뉴, 하단 탭 5개, ko/en |

### 4-3. 판매자센터 (SEL, 11개)

| 화면 | 주요 API | 주요 표 | 개발 주의 |
|---|---|---|---|
| SEL-01 입점 신청 | `POST /api/seller/apply` · `POST /api/uploads?kind=` | sellers, seller_documents | 사업자번호 검사식, 중복, 서류 4종 |
| SEL-02 심사·반려·정지 | `GET /api/seller/me` | sellers | 상태별 안내, 정지 시 메뉴 제한 |
| SEL-03 홈 | `GET /api/seller/summary` | order_items, settlements | 발송 기한 임박 |
| SEL-04 상품 목록 | `CRUD /api/seller/products` | products | |
| SEL-05 개별 등록 | `CRUD /api/seller/products` · `POST /api/uploads` | products, product_options, product_images | 판매가 상한(규칙 10), 금지 문구 |
| SEL-06 일괄 등록 | `GET .../bulk/template` · `POST .../bulk` · `GET /bulk/:id` · `/errors` · `POST /bulk/:id/commit` | bulk_jobs, bulk_job_rows | 1,000줄, 상한·금지어·이미지 주소 검사 |
| SEL-07 주문·배송 | `GET /api/seller/order-items` · `PATCH /api/seller/order-items/:id` · `POST /api/seller/order-item-returns/:id/approve·reject·complete` | order_items, order_item_returns, damaged_return_lots | 택배사 선택, 발송 기한(규칙 11), 반품 시 정상/파손 선택(규칙 12) |
| SEL-08 정산 | `GET /api/seller/settlements` · `/:id` | settlements, settlement_items | 월 2회 |
| SEL-09 문의 | `GET /api/seller/inquiries` · `PATCH /:id` | inquiries | |
| SEL-10 판매자 정보 | `PATCH /api/seller/me` | sellers | 정산 계좌는 재인증 + 통장 사본 |
| SEL-11 공지 | `GET /api/notices?audience=seller` | notices | |
| 전체 메뉴 · 하단 탭 · 언어 (2026-12-04) | 없음 (화면) | | 오피스와 같은 방식 |

### 4-4. 관리자 (ADM, 20개)

| 화면 | 주요 API | 주요 표 | 개발 주의 |
|---|---|---|---|
| ADM-01 대시보드 | `GET /api/admin/...` 요약 | 여러 표 집계 | 35% 현황(`/compliance/cap`) |
| ADM-02 입점 승인 | `/api/admin/sellers*` | sellers, seller_documents, audit_logs | 반려 사유 필수 |
| ADM-03 판매자 목록 | `/api/admin/sellers*` | sellers | 정지·해제 |
| ADM-04 판매자 정산 | `/api/admin/settlements` | settlements, settlement_items | |
| ADM-05 전체 상품 / ADM-06 카테고리 | `/api/admin/products*` | products, categories | |
| ADM-07 전체 주문 | `/api/admin/orders*` · `GET /api/admin/order-item-returns` | orders, order_items, order_item_returns | 취소·반품 중재 |
| ADM-20 파손 반품 보관 | (추가 필요) `GET/POST /api/admin/damaged-returns` · `/lots/:id/ship` · `/lots/:id/dispose` | order_item_returns, damaged_return_lots | 판매자별 묶음 착불 반송, 원인·비용 부담 표시, 보관 만료(30일) 7일 전 판매자 알림 → 폐기·처분 |
| ADM-08 회원 관리 | `/api/admin/members*` | members, users | 회원 종류(판매원/소비자) |
| ADM-09 추천 계보도 + 후원(바이너리) 계보도 | `GET /api/office/tree/*?root=` (관리자 권한) | members, binary_volume | 회원 선택, 깊이 2~4, 다음 자동 배치 자리 |
| ADM-10 수당 정산 | `/bonus-runs` · `/bonus-runs/daily` · `/bonus-runs/trueup` | bonus_runs, bonus_items, earnings_ledger | 월말 확정 2인 승인 |
| ADM-11 출금 승인·배치 | `/withdrawals` · `/payout-batches` | withdrawals, payout_batches, payout_items | 2인 승인, 실패 시 잔액 복원 |
| ADM-12 판매 방식 | `/settings` | settings, products | 직매입·위탁·중개 |
| ADM-13 수당 규정 버전 | `/bonus-plans` | bonus_plans | 2단계(작성 → 승인·통지), 규칙 7 |
| ADM-14 유료회원 / ADM-15 포인트 | `/settings` · `/api/admin/point-refunds` | membership_plans, memberships, point_lots, point_tx, point_refund_requests | |
| ADM-16 개인몰 관리 | (추가 필요) `/api/admin/storefronts` | storefronts | 분양 B·C 부분은 보류 |
| ADM-17 공지 / ADM-18 문의 | `/notices` · `/inquiries` | notices, inquiries | |
| ADM-19 운영 설정 | `/settings` · `/policy-unlocks` | settings, policy_unlocks | 판매가 상한, 공휴일 목록, 수수료 |

### 4-5. 가입·포인트 (ACC, 19개)

| 화면 | 주요 API | 주요 표 | 개발 주의 |
|---|---|---|---|
| ACC-01 로그인 | `POST /api/auth/login` · `/login/phone` | users | 5회 실패 잠금, argon2id |
| ACC-02 아이디·비밀번호 찾기 | `POST /api/auth/find-id` · `/password/reset` | users | 본인확인 후 |
| ACC-03 추천 링크 | `GET /api/referrals/:code` | members | 추천인 이름 가림, 자동 입력·변경 불가 |
| ACC-04~08 가입 4단계·완료 | `GET /api/terms/current` · `POST /api/signup/consents` · `/auth/phone/send` · `/identity/verify` · `GET /signup/check-id` · `POST /signup/account` · `/signup/complete` | users, members, consents, terms_versions | 요청 횟수 제한 |
| ACC-09~11 설치 안내·오프라인 | 없음 (PWA) | | manifest, service worker |
| ACC-12~14 유료회원·충전 | `POST /api/memberships/checkout` | memberships, payments, point_lots | |
| ACC-15 내 포인트 | `GET /api/points` | point_lots, point_tx | 사용 순서 |
| ACC-16~17 환불 | `GET /api/points/refund/quote` · `POST /api/points/refund` · `/latest` · `/:id/cancel` | point_refund_requests | 재인증 |
| ACC-18~19 간편 소비자 가입 | `POST /api/signup/consumer` | users(`member_type=CONSUMER`, `login_id` 없음), members, consents | 규칙 9 |

### 4-6. 내 쇼핑몰 (SHOP, 10개)

| 화면 | 주요 API | 주요 표 | 개발 주의 |
|---|---|---|---|
| SHOP-01 소개 | 없음 | | |
| SHOP-02~05 개설 4단계 | `GET /api/storefronts/check-slug` · `PUT /api/storefronts/draft` · `POST /api/storefronts` | storefronts, storefront_drafts | 주소(slug) 금지어·중복 |
| SHOP-06 개설 완료·공유 | `GET /api/storefronts/me` | storefronts | 링크·QR·카톡 |
| SHOP-07 손님 화면 | `GET /api/storefronts/:slug/public` | storefronts, storefront_products, storefront_visits | 손님은 간편 가입 후 구매 |
| SHOP-08~09 관리·진열 | `PATCH /api/storefronts/me` · `PUT /api/storefronts/me/products` | storefronts, storefront_products | |
| SHOP-10 실적 | `GET /api/storefronts/me/stats` · `/me/orders` | storefront_visits, orders | 회원 종류별 실적 |

### 4-7. 바이럴 3단 (VIRAL, 3개)

| 화면 | 주요 API | 주요 표 | 개발 주의 |
|---|---|---|---|
| 확산 그림 · 카드뉴스 · 공유 흐름 | 화면 중심. 추천 링크는 `GET /api/office/summary`의 추천 코드 사용 | members | QR 생성은 화면에서. **수익 보장 문구 금지**(`scripts/check-banned-phrases.mjs`) |

---

## 5. 시안 데이터 ↔ 실제 표

시안 코드(`mockup/assets/common.js`의 `DB`)를 읽을 때 참고하세요. 시안은 단순화한 값이므로 칸 이름은 실제 표를 따릅니다.

| 시안 `DB.` | 실제 표 | 다른 점 |
|---|---|---|
| members | users + members | 시안의 grade·pv는 실제로 rank_history·qualification_daily에서 계산 |
| binary | members(`placement_parent`, `placement_side` L/R) + binary_volume | 시안은 `{회원:{L,R}}` |
| sellers | sellers + seller_documents | |
| products | products + product_options + product_images | 시안 `mode` = 판매 방식, `pv`는 규칙 1로 계산 |
| orders (`items:[[상품번호,수량]]`) | orders + order_items | 실제는 주문상품마다 상태·스냅샷 가격 |
| bonuses | bonus_items (+ bonus_runs) | |
| withdrawals | withdrawals + payout_batches + payout_items | |
| settlements | settlements + settlement_items | |
| damagedReturns | order_item_returns(item_condition) + damaged_return_lots | |
| notices · inquiries | notices · inquiries | |
| settings (priceCap, holidays 등) | settings | 공휴일은 별도 표로 분리 권장 |

---

## 6. 개발 순서와 완료 기준

| 단계 | 내용 | 화면 | 완료 기준 (모두 통과해야 다음 단계) |
|---|---|---|---|
| 0. 차이 확인 | 기존 프로젝트와 대조 (8장) | — | 8장 표 작성, 새로 만들 표·칸 목록 확정 |
| 1. 기반 | 로그인·권한·감사 기록·설정 | ACC-01·02, 레이아웃 4종 | 권한 표(TECH_SPEC 6장) 테스트, 관리자 2단계 인증 |
| 2. 가입 | 추천 링크 가입, 약관 동의, 간편 소비자 가입 | ACC-03~08·18·19 | 추천인 자동·변경 불가, 동의 이력 저장 |
| 3. 상품·몰 | 카테고리·상품, 몰 화면 | MALL-01~04, SEL-04·05, ADM-05·06 | 판매가 상한 거부, PV 자동 계산 |
| 4. 주문·결제 | 장바구니·주문·PG·포인트 결제 | MALL-05~08 | 테스트 결제 성공·실패·웹훅 재전송, 비회원 주문 불가 |
| 5. 판매자 | 입점·승인, 일괄 등록, 발송·반품, 파손 보관 | SEL 전체, ADM-02·03·07·20 | 발송 기한(공휴일) 계산, 파손 반품 재판매 불가 |
| 6. **구매 확정** | 수동·자동(7일) 확정 | MALL-08 | 확정 시 PV·바이너리·판매자 정산·35% 기준 4가지 기록 |
| 7. 수당 엔진 | 직추천·바이너리·롤업·직급, 33% 삭감 | — | `simulation/` 엑셀과 **1원 단위 일치** (골드 예시 835,219원) |
| 8. 일간 정산·지갑 | 00:30 정산, 90/10, 월말 확정 | OFF-01~06, ADM-10 | 원장 합계 대조(ledger.reconcile) 0원 차이 |
| 9. 출금 | 신청·보류·배치·2인 승인·이체 결과 | OFF-06·17, ADM-11 | 같은 계정 2회 승인 거부, 실패 시 잔액 복원 |
| 10. 조직·오피스 | 계보도 2종, 마이팀, 직급, 등록증 | OFF-07~13, ADM-09 | 이름 가림, 자동 배치 자리 |
| 11. 개인몰·바이럴 | 개설·공유·실적, 카드뉴스 | SHOP 전체, VIRAL | 손님 → 간편 가입 → 구매 → 몰 주인 실적 |
| 12. 마무리 | 보안·부하 테스트, 운영 매뉴얼 | — | TECH_SPEC 10·11장 항목 |

---

## 7. 테스트 시나리오 (시안과 같은 흐름)

시안 첫 화면의 「3분 안에 해 보는 흐름」을 실제 서비스에서도 그대로 통과해야 합니다.

1. **주문 → 배송 → 확정**: 회원이 2개 판매자 상품 결제(포인트 일부) → 판매자 송장 입력 → 구매 확정 → 오피스 매출·예상 수당 반영
2. **입점 승인**: 신규 판매자 신청 → 관리자 승인 → 상품 일괄 등록(상한 초과 행은 오류)
3. **출금 2인 승인**: 판매원 출금 신청 → 관리자 A 1차 → 관리자 B 2차 → A가 2차 시도 시 거부
4. **간편 가입**: 개인몰 손님 → 간편 가입 → 구매 → 몰 주인 PV 반영, 추천인 변경 불가
5. **파손 반품**: 반품 요청 → 판매자 승인(파손) → 관리자 보관 → 판매자별 반송, 재고 미복원

---

## 8. 기존 프로젝트와 맞춰 볼 질문표 (단계 0)

| 번호 | 확인할 것 | 기존 프로젝트 답 | 결정 |
|---|---|---|---|
| 1 | 개발 언어·프레임워크 (이 설계는 Next.js + TypeScript 기준) | | |
| 2 | DB 종류·버전 (이 설계는 PostgreSQL 16, RLS) | | |
| 3 | 회원 표 구조 (아이디 없는 소비자 회원 가능한지) | | |
| 4 | 주문 표가 주문상품 단위 상태를 갖는지 | | |
| 5 | PG사·본인인증·문자 업체 | | |
| 6 | 기존 포인트·적립금 구조 (포인트 3종과 충돌 여부) | | |
| 7 | 배포 환경 (AWS 등)·서버 수 | | |
| 8 | 기존 회원·주문 데이터 이전 필요 여부 | | |
| 9 | 관리자 계정·권한 체계 | | |
| 10 | 직접판매공제조합 연동 상태 | | |

---

## 9. 결정 상태 (2026-12-05)

| 번호 | 항목 | 상태 | 내용 |
|---|---|---|---|
| 1 | 파손 상품 비용 부담 | ✅ 결정 | 판매자 원칙, 배송 중 파손은 택배사 청구, 직매입은 회사, 보관 30일·착불 반송 (ISSUES D) |
| 2 | 영어 번역 범위 | ✅ 결정 | 메뉴·버튼·안내 문구까지, 한국어본 우선 (ISSUES E) |
| 3 | 공휴일 목록 확인 | ✅ 결정 | 운영팀 매년 12월. 개발 시 관리자 "내년 공휴일 미확인" 알림 추가 |
| 4 | 분양 B·C 재개 | ✅ 결정 | 몰 오픈 후 6개월 실적 보고 판단 (그때까지 보류) |
| 5 | 소비자 회원 실적(PV) 귀속·35% 분모, 약관 변경 | ⏳ 확인 대기 | 변호사 |
| 6 | 파손 반품 약관(청약철회 제한 근거, 폐기 통지 기간), 이용약관 제21조 | ⏳ 확인 대기 | 변호사 |
| 7 | 10원 단위 처리(원천징수 환산) | ⏳ 확인 대기 | 세무사 |
