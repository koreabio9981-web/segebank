# 소개뱅크 개발 설계서 (v1.5)

| 항목 | 내용 |
|---|---|
| 작성일 | 2026-12-10 |
| 대상 | 소개뱅크 개발팀 (직접 개발) |
| 범위 | 1차 오픈 전체: 몰 · 회원/가입 · 오피스 · 판매자센터 · 관리자 · 수당/정산/출금 · 개인몰 · 설치형 앱 |
| 기준 | 설계·시안 저장소 `koreabio9981-web/segebank`, 커밋 `7359a9b`(2026-12-06) |
| 시안 | https://claude.ai/artifact/JS44fxrxKvM9Ddynep3nz3 (웹 93개 화면 + 앱 시제품) |
| 우선순위 | **이 문서 > `db/*.sql` > `reference/` 문서**. 서로 다르면 이 문서를 따르고, 고친 내용은 이 문서에 먼저 적습니다 |

> 이 문서는 지금까지 따로 있던 기술 명세(TECH_SPEC), 개발 인계서(HANDOFF), DB 초안(schema.sql), 앱 설계(APP_DESIGN)를 **한 권으로 합친 것**입니다. 원본은 `reference/`에 그대로 복사해 두었습니다. 원본 안의 링크(`../` 경로)는 원래 저장소 기준이므로 깨질 수 있습니다.

---

## 1. 결론

| 항목 | 결정 |
|---|---|
| 개발 방식 | **소개뱅크 내부 개발자 2명 + 앱 1명(8주) + Claude Code 보조** |
| 구조 | **모노레포(한 저장소에 여러 프로그램)**: 웹(Next.js) 1개 + 앱(Expo) 1개 + 수당 엔진 패키지 1개. 서버와 DB는 하나 |
| 언어 | TypeScript 하나로 화면 · API · 백그라운드 작업 · 수당 엔진 · 앱을 모두 만듦 |
| DB | PostgreSQL 16. 표 63개(`db/001_core.sql` 55개 + `002` 5개 + `003` 3개). **실제 PostgreSQL 16에서 두 파일 모두 실행해 확인함** |
| 돈 원칙 | ① 돈은 **원장(추가만 하는 장부)**으로만 움직임 ② 금액은 원 단위 정수 ③ 주문 당시 값은 **스냅샷(그때 값 복사)** ④ 돈이 나가는 승인은 **항상 2명** |
| 일정 | 웹 약 **18주(9 스프린트)** + 앱 **8주**(웹 10주차부터 함께 진행) → 약 **4.5개월** (추정) |
| 오픈 순서 | ① 쇼핑몰 먼저(10주차) → ② 판매원·수당(18주차, **등록증·PG·공제조합 완료 후**) → ③ 앱 스토어(18~20주차) |

### 판단 근거
1. 수당 규칙은 자주 바뀌고 회사 핵심이라 **외주보다 내부 개발**이 안전합니다.
2. 앱을 웹 화면 재사용 방식(하이브리드)으로 만들면 화면을 두 번 만들지 않아도 됩니다. 그래서 언어를 TypeScript 하나로 통일하고, 수당 엔진 같은 공통 코드를 웹·앱이 함께 씁니다.
3. 처음부터 서비스를 잘게 나누면 2~3명 팀에는 운영 부담이 큽니다. 그래서 **하나의 서버 + 모듈 구분**으로 시작합니다.

---

## 2. 범위

### 2-1. 1차에 넣는 것

| 영역 | 화면 수 | 핵심 기능 |
|---|---|---|
| 몰 (MALL) | 9 | 상품 · 검색 · 장바구니(판매자별 배송비) · 주문 · 결제 · 마이페이지 · 고객센터 |
| 가입·계정·포인트 (ACC) | 19 | 추천 링크 가입, 간편 소비자 회원, 휴대폰 로그인, 유료회원·포인트, 환불 |
| 오피스 (OFF) | 19 + 전체 메뉴 | 매출 · 수당 · 일별 정산 · 지갑·출금 · 계보도 2종 · 마이팀 · 개인정보 · 금융정보 · 언어 |
| 판매자센터 (SEL) | 11 | 입점 · 상품 개별/일괄 등록 · 주문·발송 · 취소·반품(정상/파손) · 정산 |
| 관리자 (ADM) | 20 | 입점 승인 · 주문 중재 · 파손 보관 · 회원 · 계보도 · 수당 정산 · 출금 2인 승인 · 규정 버전 · 설정 |
| 내 쇼핑몰 (SHOP) | 10 | 개인몰 개설 4단계 · 공유(링크·QR) · 진열 · 실적 |
| 바이럴 (VIRAL) | 3 | 확산 그림 · 카드뉴스 · 공유 흐름 (수익 보장 문구 금지) |
| 설치형 앱 (APP) | 16 | 몰 + 오피스 탭(판매원만), 푸시, 생체인증, QR, 링크로 앱 열기 |

화면별 상세: `reference/screens/01~06_*.md`, 앱: `reference/app/APP_DESIGN.md`

### 2-2. 1차에서 빼는 것

| 항목 | 이유 | 다시 볼 시점 |
|---|---|---|
| 분양 B·C (판매자 독립몰, 솔루션 분양) | 2026-12-04 보류 결정 | 몰 오픈 후 6개월 실적 보고 |
| 앱 안 유료회원 결제·포인트 충전 | 스토어 결제 정책 위험 | 스토어 정책 확인 후 |
| 판매자센터·관리자 앱 | 웹 모바일 화면으로 충분, 보안 | 필요 시 |
| 비회원 주문 | 2026-12-04 결정(비회원 거래 불가) | — |

---

## 3. 필요한 조건과 전제

| 번호 | 조건 | 없으면 | 담당 |
|---|---|---|---|
| 1 | **다단계판매업 등록증** | 판매원 등록·수당 기능을 켤 수 없음 (`features.mlm=false` 유지) | 대표 |
| 2 | **PG 계약(다단계 업종 심사)** | 결제 불가. 2~3곳 동시 상담 필요 | 대표 |
| 3 | **공제조합 가입 + 공제번호 연동 규격** | 거래마다 공제번호 발급(법정 의무) 불가 | 대표 |
| 4 | 본인확인·펌뱅킹(대량 이체) 계약 | 가입·출금 불가 | 대표 |
| 5 | 변호사 확인: 소비자 회원 실적 귀속, 파손 반품 약관 | 해당 기능 오픈 보류 | 변호사 |
| 6 | 세무사 확인: 원천징수 10원 단위 처리 | 출금 금액 계산 확정 불가 | 세무사 |
| 7 | 애플 법인 개발자 계정(D-U-N-S 번호) | 아이폰 앱 출시 불가. 발급에 수 주 걸릴 수 있음 | 대표 |
| 8 | AWS 계정(기존 사용 중) | — | 개발 |

**전제**: 개발자는 TypeScript·React·PostgreSQL 경험자, 1명은 결제·정산 경험자. 기존 AWS(EC2 · CodePipeline) 계정을 그대로 씁니다.

---

## 4. 전체 구조

```text
[휴대폰 앱 (Expo)]──┐  웹 화면 재사용 + 네이티브(푸시·생체·QR·공유)
[휴대폰·PC 브라우저]─┤  sogaebank.com · *.sogaebank.com(개인몰)
                     │  HTTPS (ALB, 와일드카드 인증서)
                     ▼
[웹 서버: Next.js (EC2 × 2, PM2)]
  ├─ 화면: (mall) (office) (seller) (admin) (shop)   ← 접속 주소로 사이트 결정
  ├─ API: /api/**  (웹·앱 공용)
  ├─ 업무 모듈: src/modules/*
  └─ 백그라운드 작업기: worker (pg-boss, 같은 코드 · 별도 프로세스)
        │
        ├─ PostgreSQL 16 (RDS) ← RLS(행 단위 보안)로 사이트 데이터 분리
        ├─ S3 + CloudFront (상품 이미지 공개 / 사업자 서류 비공개)
        └─ 외부: PG · 본인확인 · 펌뱅킹 · 공제조합 · 알림톡/문자 · SES · 택배 · 세금계산서 · FCM/APNs(푸시)
```

### 4-1. 기술 구성

| 영역 | 선택 | 설치 항목 |
|---|---|---|
| 웹 화면 + API | Next.js (App Router), TypeScript | Node.js 20 LTS, pnpm |
| 입력 검사 | zod | |
| DB 접근 | Kysely 또는 Drizzle(형식 검사되는 SQL) | |
| DB | PostgreSQL 16 (로컬 Docker / 운영 RDS) | Docker Desktop |
| 백그라운드 작업 | pg-boss (DB를 작업 대기열로 사용, 별도 서버 불필요) | |
| 앱 | Expo (React Native) + react-native-webview, EAS Build | Expo 계정, 테스트폰(아이폰 1·안드로이드 2) |
| 테스트 | Vitest(계산·통합), Playwright(화면 흐름), k6(부하) | |
| 배포 | CodePipeline → CodeDeploy → EC2(PM2) | AWS CLI |
| 감시 | CloudWatch, Sentry | |

> 라이브러리 버전은 착수일 기준 최신 안정판으로 정하고 `package.json`에 고정합니다(이 문서에서는 버전을 정하지 않음).

### 4-2. 저장소 폴더 구조 (이 저장소에 코드를 함께 둠)

```text
sogaebank-dev/
├─ docs/DEV_DESIGN.md            # 이 문서 (단일 기준)
├─ db/                           # 번호 순 SQL. 001_core, 002_app_and_ops, 003~ 추가
├─ reference/                    # 원본 설계 문서 사본 (규칙·화면·약관·앱)
├─ simulation/                   # 수당 엑셀·Access·웹 시뮬레이터 (엔진 검증 기대값)
├─ apps/
│  ├─ web/                       # Next.js (화면 + API + worker)
│  │  ├─ app/(mall|office|seller|admin|shop)/  app/api/
│  │  ├─ src/modules/<모듈>/  service.ts repo.ts schema.ts policy.ts *.test.ts
│  │  ├─ src/lib/  db.ts tenant.ts auth.ts ledger.ts money.ts audit.ts
│  │  ├─ src/integrations/  pg/ identity/ banking/ mutual-aid/ messaging/ push/
│  │  └─ worker/
│  └─ mobile/                    # Expo 앱
├─ packages/
│  └─ bonus-engine/              # 수당 계산 순수 함수 (DB 모름, 웹·테스트 공용)
├─ tests/e2e/                    # Playwright
└─ infra/                        # buildspec.yml appspec.yml, 배포 스크립트
```

---

## 5. 업무 모듈

| 모듈 | 책임 | 주요 표 | 스프린트 |
|---|---|---|---|
| tenant | 접속 주소 → 사이트 결정, 설정 | tenants, settings, domains | S1 |
| auth | 로그인·세션·역할·관리자 2단계 인증, 앱 토큰 | users, app_devices, app_handoff_codes | S1 |
| consent | 약관 버전·동의 이력 | terms_versions, consents | S2 |
| audit | 관리자 작업 기록, 민감정보 열람 기록 | audit_logs, sensitive_access_logs | S1 |
| catalog | 카테고리·상품·옵션·이미지·판매 방식 | categories, products, product_* | S2 |
| order | 장바구니·주문(회원만)·주문상품 상태·취소/반품 요청·찜·배송지 | carts, orders, order_items, order_item_returns, wishlists, member_addresses | S3 |
| payment | PG 결제·취소·부분취소 | payments, refunds | S3 |
| member | 회원·판매원 등록·추천인/후원인 배치·직급 | members, rank_history, qualification_daily | S2·S6 |
| seller | 입점·심사·판매자 정보 | sellers, seller_documents | S4 |
| bulk | 상품 일괄 등록 | bulk_jobs, bulk_job_rows | S4 |
| fulfillment | 발송·송장·반품·파손 보관 | order_items, order_item_returns, damaged_return_lots | S5 |
| settlement | 판매자 정산 | settlements, settlement_items | S5 |
| bonus | 수당 정산 실행(엔진 호출)·삭감·회수 | bonus_plans, bonus_runs, bonus_items, bonus_estimates, binary_volume, binary_carry_lots | S6·S7 |
| wallet | 수당 원장(출금 가능/정산 대기)·출금·이체 배치·주민번호 | earnings_ledger, withdrawals, payout_batches, payout_items, distributor_tax_ids | S8 |
| mutual-aid | 공제번호 발급·해지 | mutual_aid_records | S8 |
| compliance | 35% 감시·규정 변경 통지 | (뷰), notifications | S7 |
| points | 유료회원·포인트·환불 | membership_plans, memberships, point_lots, point_tx, point_refund_requests | S8 |
| storefront | 개인몰 개설·진열·방문 집계 | storefronts, storefront_products, storefront_drafts, storefront_visits | S8 |
| notify | 알림톡·문자·메일·푸시, 앱 알림함 | notifications, notification_prefs | S3 |
| cms | 공지·문의 | notices, inquiries | S2 |
| app | 앱 버전·기기·로그인 넘겨주기 | app_versions, app_devices, app_handoff_codes | A1~A4 |

**모듈 규칙**
1. 모듈끼리는 상대 모듈의 `service`만 호출합니다. 다른 모듈의 표를 직접 고치지 않습니다.
2. 돈이 바뀌는 작업은 `lib/ledger.ts`의 트랜잭션 함수로만 처리합니다.

---

## 6. 데이터 모델

전체 정의: `db/001_core.sql`(55개 표), `db/002_app_and_ops.sql`(앱·공휴일 5개 표 + 알림 표 칸 추가)

### 6-1. 설계 규칙

| 번호 | 규칙 |
|---|---|
| 1 | 모든 업무 표에 `tenant_id`가 있고, RLS 정책 `tenant_id = current_setting('app.tenant_id')`를 겁니다. 요청마다 `SET LOCAL app.tenant_id`를 설정합니다 |
| 2 | 금액은 `BIGINT`(원), 비율은 `NUMERIC(7,4)`. **부동소수점 금지** |
| 3 | `order_items`에 가격·PV·판매 방식·판매자·포인트 가능 여부를 스냅샷으로 저장합니다 |
| 4 | 조직은 `ltree` 경로로 저장합니다. **추천인** = `referrer_id`·`referrer_path`(직추천·롤업), **후원인** = `placement_parent`·`placement_side`·`placement_path`(바이너리 좌·우). 코드에서 'sponsor'라는 말은 쓰지 않습니다 |
| 5 | 원장 표(`point_tx`, `earnings_ledger`)는 **추가만** 합니다. 정정은 반대 금액 행을 추가합니다 |
| 6 | 주민등록번호·계좌번호는 앱에서 암호화(AWS KMS 데이터 키, AES-256-GCM) 후 `*_enc BYTEA`에 저장합니다 |
| 7 | 간편 소비자 회원은 `users.member_type='CONSUMER'`, `login_id`·`password_hash` 없음(휴대폰 인증 로그인) |
| 8 | 공휴일은 `holidays` 표(002)로 관리합니다. 001의 `settings.holidays`는 쓰지 않습니다 |

### 6-2. 상태 흐름

```text
판매자     PENDING → APPROVED ⇄ SUSPENDED ;  PENDING → REJECTED → PENDING(재신청)
주문상품   PAID → PREPARING → SHIPPING → DELIVERED → CONFIRMED
            └→ CANCELLED          └→ RETURN_REQUESTED → RETURNED
취소·반품  REQUESTED → APPROVED → (COLLECTING) → COMPLETED ; REJECTED(사유) / WITHDRAWN(구매자 철회)
수당       결제 → 예상(bonus_estimates) → 구매 확정 → 일간 정산 00:30: AVAILABLE 90% + RESERVED 10%
            → 월말 확정(1일 03:00 계산 → 검토 → 2인 승인 → 3일 반영): RESERVED 해제/조정
출금       REQUESTED → (HELD: 주민번호·계좌 없음/마이너스) → IN_BATCH(영업일 16:00) → PAID ; FAILED(잔액 복원)
포인트     ISSUE / USE / RESTORE / REFUND / EXPIRE / ADJUST
공제       REQUESTED → ISSUED → CANCELLED ; FAILED(10분마다 재시도, 3회 실패 시 관리자 알림)
```

**구매 확정(CONFIRMED)이 모든 실적의 출발점**입니다. 이때 한 트랜잭션에서 다음 네 가지를 기록합니다.
1. PV
2. 바이너리 실적
3. 판매자 정산 대상
4. 35% 기준 금액

---

## 7. 꼭 지켜야 할 업무 규칙

| 번호 | 규칙 | 계산식·값 | 근거 |
|---|---|---|---|
| 1 | PV | `floor(판매가 × 7 ÷ 11)` (= 판매가 ÷ 1.1 × 0.7, **정수 계산**). 990,000원 → 630,000PV. 중개 상품은 PV 0 | 기준서 제2조 |
| 2 | 수당 포인트 결제 환산 | `원 + floor(원 × 33 ÷ 967)` (10,000원 → 10,341P) | 기준서·지갑 |
| 3 | 일간 정산 | 매일 00:30, 전날 구매 확정분. 출금 가능 90% · 정산 대기 10% | 일간 정산 설계 |
| 4 | 지급 상한 | 월말 33% 비례 삭감, 연간 법정 상한 35% 감시 | 기준서, 방문판매법 |
| 5 | 출금 | 최소 10,000P, 1,000P 단위. 원천징수 3.3% = `round(금액 × 0.033 ÷ 10) × 10` (100,000 → 3,300). 주민번호·계좌 없으면 보류 | OFF-06 (10원 처리는 세무사 확인 대기) |
| 6 | 2인 승인 | 출금 배치·월말 확정은 요청자와 다른 관리자 2명. 같은 계정 2회 승인 거부, 최고관리자도 단독 불가 | 2026-11-29 결정 |
| 7 | 규정 변경 | 적용일 ≥ 통지일 + 3개월. 아니면 저장 거부. 통지 발송 결과 보관 | 기준서 제17조 |
| 8 | 비회원 | 보기·장바구니까지만. 주문·조회·취소·반품은 회원만 | 2026-12-04 |
| 9 | 간편 소비자 회원 | 추천인 = 개인몰 주인(변경 불가), 구매 PV는 몰 주인에게 | 2026-12-04, 변호사 확인 대기 |
| 10 | 판매가 상한 | 상품 1개 2,000만 원 (`settings.priceCap`, 관리자 변경 가능). 2026-12-04 200만 원 → 2026-12-21 2,000만 원(고가 가전·매트리스·안마의자 등록) | 2026-12-21 |
| 11 | 발송 기한 | 결제일 + 영업일 3일 (주말·`holidays` 제외) | 2026-12-04 |
| 12 | 파손 반품 | 재판매 금지 → 회사 보관 30일 → 판매자별 착불 반송. 비용은 판매자(배송 중 파손은 택배사, 직매입은 회사), 구매자 과실은 거절 | 2026-12-04·05 |
| 13 | 배송비 | 판매자 묶음마다 3,000원, 50,000원 이상 무료 | 시안 |
| 14 | 개인정보 가림 | 하위 회원 이름 `이*연`, 판매자에게 구매자 정보는 배송 완료 후 가림 | 개인정보 |
| 15 | 자동 로그아웃 | 관리자 15분, 회원 30분 | 보안 |
| 16 | 번역 | 영어는 메뉴·버튼·안내 문구까지. 약관·기준서는 한국어본 우선 | 2026-12-05 |
| 17 | 반올림 | 원 미만 버림, 원천징수만 10원 단위 반올림 (시뮬레이터와 같음) | 개발 규칙 |

---

## 8. API

전체 목록: `reference/TECH_SPEC.md` 5장(경로 이름 그대로 사용). 화면별 대응: `reference/HANDOFF.md` 4장.

### 8-1. 영역별 요약

| 영역 | 대표 경로 | 권한 |
|---|---|---|
| 인증·가입 | `POST /api/auth/login` · `/logout` · `/mfa/setup` · `/mfa/verify`(관리자 2단계, **구현됨**) · `/login/phone` · `/phone/send` · `/find-id` · `/password/reset` · `GET /api/referrals/:code` · `POST /api/signup/*` | 공개(요청 횟수 제한) |
| 상품 | `GET /api/products` · `/products/:id` · `/categories` | 공개 |
| 주문·결제 | `/api/cart` · `POST /api/orders` · `/payments/prepare` · `/confirm` · `/webhook` · `POST /api/order-items/:id/confirm` · `/cancel-request` · `/return-request` | 회원 · PG 서명 |
| 내 정보 | `GET/PATCH /api/me` · `/me/password` · `/me/orders` · `/me/addresses` · `/me/wishlist` · `/me/leave` | 회원(재인증) |
| 오피스 | `GET /api/office/summary` · `/sales` · `/bonuses` · `/bonuses/daily` · `/tree/sponsor` · `/tree/binary` · `/team` · `/rank` | 판매원 |
| 지갑·출금 | `GET /api/wallet` · `/wallet/ledger` · `POST /api/withdrawals` · `/withdrawals/:id/cancel` · `PUT /api/me/bank-account` · `/me/tax-id` | 판매원(재인증) |
| 포인트 | `POST /api/memberships/checkout` · `GET /api/points` · `/points/refund/*` | 회원 |
| 개인몰 | `POST /api/storefronts` · `PUT /storefronts/draft` · `PATCH /storefronts/me` · `GET /storefronts/:slug/public` · `/me/stats` | 판매원(public은 공개) |
| 판매자 | `POST /api/seller/apply` · `CRUD /seller/products` · `/products/bulk*` · `/seller/order-items` · `/order-item-returns/:id/approve·reject·complete` · `/seller/settlements` | 판매자(승인) |
| 관리자 | `/api/admin/sellers*` · `/orders*` · `/members*` · `/bonus-runs*` · `/bonus-plans` · `/withdrawals` · `/payout-batches` · `/damaged-returns` · `/settings` · `/compliance/cap` | 관리자(2단계 인증) |
| **앱 전용 (추가)** | `POST/DELETE /api/app/devices`(푸시 토큰) · `GET /api/app/version` · `POST /api/auth/app-token`(앱 로그인 토큰) · `POST /api/auth/app-handoff`(웹 화면용 1회용 코드) · `GET/PATCH /api/notifications`(알림함·읽음) · `GET/PUT /api/me/notification-prefs` | 회원 |

### 8-2. 공통 규칙

1. 입력은 zod 스키마로 검사합니다.
2. 응답은 `{ data }` / `{ error: { code, message } }` 형식 하나로 통일합니다.
3. 목록은 커서 방식으로 나눕니다(`?cursor=`).
4. 돈과 관련된 POST는 `Idempotency-Key` 헤더가 필수입니다. 같은 키로 다시 요청하면 처음 결과를 그대로 돌려줍니다(중복 결제·중복 출금 방지).
5. `features.mlm=false`이면 판매원·오피스·개인몰·수당 API는 403을 돌려줍니다.

---

## 9. 권한

| 기능 | 비회원 | 회원 | 판매원 | 판매자 | 관리자 | 최고관리자 |
|---|---|---|---|---|---|---|
| 상품 보기 / 구매 | 보기·담기만 | ✔ | ✔ | ✔ | — | — |
| 오피스·개인몰 | | | ✔ | | 조회 | 조회 |
| 판매자센터 | | | | ✔(승인 후) | 조회 | 조회 |
| 판매자 승인·정지 | | | | | ✔ | ✔ |
| 수당 확정·출금 배치 승인 | | | | | ✔(**항상 2인**) | 2인 중 1명으로만 |
| 수당 규정 변경 | | | | | 작성 | 승인·통지 |
| 잠금 해제(판매 방식 등) | | | | | | ✔ + 의견서 |
| 앱 오피스 탭 | | 안 보임 | ✔ | | | |

역할은 `users.roles` 배열(`member`, `distributor`, `seller`, `admin`, `platform_admin`)로 판단합니다. 화면에서 숨기는 것과 별개로 **API에서 반드시 다시 검사**합니다.

---

## 10. 수당 엔진과 정산

```text
packages/bonus-engine/
  types.ts      # Member, Sale, Rule 타입
  direct.ts     # 직추천
  binary.ts     # 좌·우 누적, 소실적, 이월, 소멸, 월 상한
  rollup.ts     # 롤업(압축)
  rankPool.ts   # 직급 보너스
  scaling.ts    # 33% 비례 삭감
  run.ts        # 기간 입력 → 수당 목록 (순수 함수)
  fixtures/     # simulation/ 예제 조직·기대값
```

- **입력**: 기간, 규칙 JSON(`bonus_plans`), 판매원 스냅샷(직급·자격·두 조직 경로), 구매 확정 PV 목록, 직전 이월값
- **출력**: `bonus_items[]`, 새 이월값, 지급률, 삭감 계수
- **DB 접근 없음**: 그래서 같은 입력이면 항상 같은 결과가 나오고, 엑셀과 1원 단위로 대조할 수 있습니다.
- **검증 기준**: `simulation/`의 개인 수당 예시(골드, 최종 835,219원), 12개월 시뮬레이션 합계, 롤업 압축 사례 3개, 소멸·상한·반품 회수. 모두 엑셀과 **1원 단위 일치**해야 합니다.
- **실행**: 일간 정산 매일 00:30 / 월말 확정 매월 1일 03:00 계산 → 관리자 검토 → 2인 승인 → 3일 반영. 상세는 `reference/rules/DAILY_SETTLEMENT_DESIGN.md`, 규칙은 `reference/rules/BONUS_RULES_V1.0.md`

---

## 11. 백그라운드 작업

| 작업 | 주기·계기 | 내용 |
|---|---|---|
| order.autoConfirm | 매일 04:00 | 배송 완료 7일 지나면 자동 구매 확정 |
| qualification.daily | 매일 00:10 | 직전 30일 PV 자격 |
| bonus.daily | 매일 00:30 | 전날 확정분 정산, 90/10 원장 기록, 알림 |
| bonus.estimate | 결제·확정·반품 시 | 실시간 예상 수당 |
| rank.evaluate | 매월 1일 02:00 | 직급 판정 |
| bonus.monthlyTrueup | 매월 1일 03:00 → 3일 반영 | 지급률 확인, 정산 대기 해제·조정 |
| points.expireMonthly | 매월 1일 00:05 | 지난달 무료 포인트 소멸 |
| points.notify | 매일 | 소멸 예정 알림 |
| payout.batch | 영업일 16:00 | 출금 신청 → 배치 → 2인 승인 → 펌뱅킹 |
| payout.monthEndSweep | 매월 말일 22:00 | 출금 가능 잔액 자동 출금 신청(1만 원 미만 이월) |
| mutualAid.issue / retry | 결제 완료 시 · 10분 | 공제번호 발급, 3회 실패 시 관리자 알림 |
| bulk.validate / commit | 업로드 시 | 1,000줄 한도 |
| settlement.seller | 월 2회 | 판매자 정산 |
| compliance.capCheck | 매일 | 33% 경고 · 35% 차단 플래그 |
| ledger.reconcile | 매일 05:00 | 원장 합계 대조, 차이 있으면 알림 |
| holidays.check | 매년 12월 1일 | 내년 공휴일 미확인이면 관리자 알림 |
| notify.send / push.send | 즉시 | 알림톡 실패 시 문자, 푸시 실패 토큰 정리 |

---

## 12. 설치형 앱

| 항목 | 결정 |
|---|---|
| 앱 개수 | **1개 "소개뱅크"**. 기본은 몰, 판매원(`roles`에 `distributor`)에게만 오피스 탭 |
| 만드는 방식 | Expo + WebView 하이브리드. 화면은 웹을 재사용하고, 앱은 푸시·생체인증·QR·공유·링크로 열기만 직접 처리 |
| 하단 탭 | 홈 · 카테고리 · 장바구니 · 오피스(판매원만) · 마이 |
| 로그인 | 앱 토큰은 안전 저장소에 저장. 웹 화면은 1회용 코드(60초, `app_handoff_codes`)로 로그인을 넘겨받음 |
| 돈 관련 | 생체인증은 편의 기능일 뿐. 출금·계좌 변경은 **서버 인증번호 + 2인 승인을 그대로** 거침 |
| 앱 안에서 뺄 것 | 유료회원 결제·포인트 충전, 판매자센터, 관리자 |
| 브리지 | 우리 도메인에서 온, 정해진 종류의 메시지만 처리 |

시제품: 시안 링크의 "소개뱅크 앱 (설치형)" 카드. 상세 설계·예시 코드·심사 위험: `reference/app/APP_DESIGN.md`

---

## 13. 외부 연동

| 우선 | 연동 | 후보 (계약 전 조건 확인 필요) | 필요 시점 |
|---|---|---|---|
| 🔴 | 결제(PG) | 토스페이먼츠, KG이니시스, NHN KCP | S3 |
| 🔴 | 휴대폰 본인확인 | NICE평가정보, KCB, PASS | S2 |
| 🔴 | 공제조합 공제번호 | 가입한 조합 | S8 |
| 🔴 | 계좌 실명확인 + 대량 이체 | 은행 펌뱅킹, 헥토파이낸셜 등 | S8 |
| 🟠 | 알림톡·문자 | NHN Cloud, 솔라피, 알리고 | S3 |
| 🟡 | 택배 조회 / 세금계산서 | 굿스플로·스위트트래커 / 바로빌·팝빌 | S5 |
| 🟢 | 메일 / 주소 / 사업자 진위 / 소셜 로그인 / 푸시 | AWS SES / 도로명주소·카카오 / 국세청 API / 카카오·네이버 / FCM·APNs | S1~S3 |

모든 연동은 `src/integrations/types.ts`의 **같은 모양의 인터페이스**와 `fake/`의 **가짜(테스트용) 구현**으로 먼저 개발하고(INT-0, 구현됨), 계약이 끝나면 `src/integrations/<업체>/`에 실제 구현을 붙입니다. 호출하는 쪽 코드는 바뀌지 않습니다. `INTEGRATIONS_MODE=fake`는 운영에서 실행되지 않도록 막혀 있습니다. 결제 웹훅은 JSON으로 읽기 전에 **원문(`req.text()`)으로 서명을 검사**합니다. 계약이 늦어져도 개발이 멈추지 않습니다. 상세: `reference/rules/INTEGRATIONS.md`

---

## 14. 환경·배포·운영

| 환경 | 용도 | 비고 |
|---|---|---|
| local | 개발 | Docker PostgreSQL, 연동은 가짜 구현 |
| staging | 테스트·시연 | PG·본인확인 테스트 키, 앱 내부 테스트판 |
| production | 운영 | 실제 키, 관리자 접속 IP 제한 |

1. 비밀값은 저장소에 넣지 않고 AWS Secrets Manager에서 읽습니다.
2. 배포 순서: DB 마이그레이션 → 웹 → 작업기. 실패하면 CodeDeploy로 이전 버전으로 되돌립니다.
3. 마이그레이션은 되돌리기 SQL과 함께 작성합니다.
4. 백업: RDS 자동 백업 7일 이상 + 매주 스냅샷. **분기마다 복구 연습**을 합니다.
5. 앱: 웹만 고치면 바로 반영됩니다. 네이티브 부분을 바꿨을 때만 스토어에 다시 내고, 필요하면 `app_versions.minimum`으로 강제 업데이트합니다.

---

## 15. 보안

1. 비밀번호는 argon2id로 저장합니다. 로그인 5회 실패 시 잠그고, 관리자는 2단계 인증(TOTP, 시간 기반 일회용 번호)을 씁니다.
2. 쿠키는 HttpOnly·Secure를 씁니다. 자동 로그아웃은 관리자 15분, 회원 30분입니다.
3. 주민번호·계좌는 암호화하고, 열람할 때마다 `sensitive_access_logs`에 기록하고 가려서 보여 줍니다.
4. 결제 웹훅은 서명을 검증하고, 금액은 서버에서 다시 확인합니다.
5. 업로드 파일은 형식·크기를 검사하고, 비공개 S3에 둔 뒤 짧은 유효기간 주소로만 엽니다.
6. 관리자 작업은 모두 `audit_logs`에 남깁니다(누가, 언제, 바꾸기 전 값, 바꾼 뒤 값).
7. 앱: 토큰은 안전 저장소에 두고 기기마다 따로 발급합니다. 로그아웃·탈퇴·비밀번호 변경 시 모두 폐기합니다.
8. 오픈 전에 OWASP Top 10(웹 보안 10대 위험)을 점검하고, 라이브러리 취약점은 자동 검사합니다.

---

## 16. 테스트

| 종류 | 도구 | 대상 | 통과 기준 |
|---|---|---|---|
| 단위 | Vitest | 수당 엔진·포인트·원장·금액 계산 | 엔진 커버리지 95% 이상 |
| 통합 | Vitest + 테스트 DB | 주문→확정→PV→수당, RLS 분리, 2인 승인 | 핵심 흐름 전부 |
| 시뮬레이터 대조 | Vitest | `simulation/` 기대값 | **1원 단위 일치** |
| 화면 흐름 | Playwright | 아래 시나리오 5개 + 결제(테스트 키) | 매 배포 전 |
| 앱 | 실제 기기 | `reference/app/APP_DESIGN.md` 12장 체크리스트 | 아이폰·안드로이드 각각 |
| 부하 | k6 | 상품 목록·결제·월말 정산(판매원 5만 명 가정) | 정산 30분 이내 |

**필수 시나리오** (시안과 같은 흐름)
1. **주문 → 확정**: 회원이 판매자 2곳 상품을 포인트 일부로 결제 → 송장 입력 → 구매 확정 → 오피스 매출·예상 수당 반영
2. **입점**: 신규 판매자 신청 → 관리자 승인 → 일괄 등록(상한 초과 행은 오류)
3. **출금 2인 승인**: 출금 신청 → 관리자 A 1차 → B 2차. A가 2차를 시도하면 거부
4. **간편 가입**: 개인몰 손님 → 간편 가입 → 구매 → 몰 주인 PV 반영, 추천인 변경 불가
5. **파손 반품**: 반품 요청 → 판매자 승인(파손) → 회사 보관 → 판매자별 반송, 재고 복원 안 됨

---

## 17. 일정 (추정)

| 스프린트(2주) | 주차 | 목표 | 완료 기준(마일스톤) |
|---|---|---|---|
| S1 | 1~2 | 저장소·DB·로그인·권한·감사·staging 배포 | **M1 테스트 서버 가동** |
| S2 | 3~4 | 상품·몰 화면, 가입(본인확인·추천 링크·간편 소비자), 약관 | 추천인 자동·변경 불가 |
| S3 | 5~6 | 장바구니·주문·PG·취소, 알림 | **M2 테스트 결제 완료** |
| S4 | 7~8 | 입점·승인, 상품 개별·일괄 등록 | 상한 초과 거부 |
| S5 | 9~10 | 발송·반품·파손 보관, 자동 구매 확정, 판매자 정산 | **M3 쇼핑몰 먼저 오픈 가능** |
| S6 | 11~12 | 판매원 등록·배치·계보도, 수당 엔진(직추천·롤업) | 엔진 단위 테스트 |
| S7 | 13~14 | 바이너리·직급·삭감·회수, 정산 화면, 35% 감시 | **M4 엑셀과 1원 일치** |
| S8 | 15~16 | 일간 정산·지갑·출금·2인 승인, 공제번호, 포인트, 개인몰 | 원장 대조 0원 차이 |
| S9 | 17~18 | 통합·보안·부하 테스트, 운영 매뉴얼 | **M5 판매원 기능 오픈** |
| A1~A4 | 10~18 (앱 담당) | 앱 뼈대·로그인 넘겨주기 → 푸시·생체 → 결제 앱 전환·링크 → 스토어 심사 | **M6 스토어 출시**(심사 기간 별도) |

> 오픈 날짜는 개발이 끝나는 시점이 아니라 **등록증·PG·공제조합이 끝나는 시점**으로 정해집니다. 개발과 계약 준비를 동시에 시작하세요.

---

## 18. 예상 비용·자원 (추정, 확인 필요)

| 자원 | 내용 | 비용 |
|---|---|---|
| 웹 개발자 2명 × 18주 | 풀스택 1, 결제·정산 경험 1 | 시장 단가 확인 필요 |
| 앱 개발자 1명 × 8주 | React Native(Expo) 경험 | 시장 단가 확인 필요 |
| Claude Code | 코드·테스트 보조 | 구독 요금(확인 필요) |
| AWS | EC2 2대, RDS, S3·CloudFront, SES, ALB | 초기 월 수십만 원대(사용량에 따라 다름) |
| 앱 스토어 | 애플 연 99달러, 구글 1회 25달러 | 2026-12 기준 공지 금액, 확인 필요 |
| 외부 연동 | PG 수수료, 본인확인·이체·알림톡 건당 요금, 공제조합 담보금 | 계약 시 확인 |
| 테스트폰 | 아이폰 1, 안드로이드 2 | 보유 기기 활용 가능 |
| 법률·세무 | 약관·원천징수 검토 | 별도 |

---

## 19. 발생할 수 있는 문제와 해결

| 문제 | 원인 | 해결 |
|---|---|---|
| PG 심사 거절 | 다단계 업종 | 2~3곳 동시 상담, 쇼핑몰만 먼저 승인받고 판매원 기능은 등록증 후 |
| 수당이 엑셀과 다름 | 반올림·순서 차이 | 엔진을 순수 함수로 두고 `fixtures/`로 매 커밋 대조. 반올림은 `money.ts`만 사용 |
| 원장 합계 불일치 | 직접 UPDATE, 중복 요청 | 원장은 추가만, `Idempotency-Key`, 매일 05:00 대조 작업 |
| 같은 관리자가 두 번 승인 | 권한 검사 누락 | DB 제약(승인자 2명 서로 다름) + API 검사 둘 다 |
| 다른 사이트 데이터가 보임 | tenant 설정 누락 | RLS + 요청마다 `SET LOCAL`, 통합 테스트로 확인 |
| 공제번호 발급 실패 | 조합 장애·규격 차이 | 주문은 "공제 대기"로 두고 10분 재시도, 3회 실패 시 관리자 알림. API가 없으면 파일 업로드 방식 |
| 앱 결제 중 카드사 앱 이동 실패 | WebView가 외부 앱 주소를 못 엶 | 외부 주소는 `Linking.openURL`, 카드사 목록 등록 (APP_DESIGN 11장) |
| 애플 심사 거절 | 웹 감싸기 판단·다단계 정책 | 네이티브 기능 보강, 거절되면 몰 앱만 먼저 출시 |
| 월말 정산이 느림 | 판매원 수 증가 | 조직 경로 인덱스, 정산을 판매원 묶음 단위로 나눠 실행, k6로 미리 측정 |

---

## 20. 아직 정해지지 않은 것

| 번호 | 항목 | 상태 | 담당 | 영향 |
|---|---|---|---|---|
| 1 | 소비자 회원 실적(PV) 귀속·35% 분모, 약관 변경 | ⏳ 확인 대기 | 변호사 | 간편 가입 기능(S2·S8) |
| 2 | 파손 반품 약관(청약철회 제한, 폐기 통지 기간) | ⏳ 확인 대기 | 변호사 | S5 |
| 3 | 원천징수 10원 단위 처리 | ⏳ 확인 대기 | 세무사 | 출금(S8) |
| 4 | 앱 1개 vs 몰 앱만 | 추천: 1개, 거절 시 몰 앱만 | 대표 | A1 |
| 5 | DB 접근 도구(Kysely / Drizzle) | S1 첫 주에 개발팀 결정 | 개발 | S1 |
| 6 | PG·본인확인·펌뱅킹 업체 | 상담 필요 | 대표 | S2·S3·S8 |
| 7 | 일간 정산 90/10 끝전 처리 | 제안: 정산 대기 = 10% 버림, 출금 가능 = 나머지 | 대표 + 세무사 | S8 |

---

## 21. 현장 체크리스트

### 21-1. 착수 전
- [ ] 이 저장소에 개발자 초대, `main` 보호(리뷰 1명 + 자동 검사 통과)
- [ ] AWS staging 계정 권한, Secrets Manager 준비
- [ ] PG 2~3곳 상담 예약, 공제조합에 공제번호 API 규격 요청
- [ ] 애플 D-U-N-S 번호 신청
- [ ] 시안 링크로 개발팀 전원이 시나리오 5개 직접 눌러 보기
- [ ] `db/001`, `002`를 로컬 DB에 적용해 보기

### 21-2. 오픈 전
- [ ] 시나리오 5개 Playwright 통과
- [ ] 엑셀 대조 1원 일치
- [ ] 원장 대조 0원 차이 (7일 연속)
- [ ] 2인 승인, 같은 계정 거부 확인
- [ ] 백업 복구 연습 1회
- [ ] 수익 보장 문구 검사 통과
- [ ] 등록증·PG·공제조합 완료 → `features.mlm=true`

---

## 22. 예시 코드

### 22-1. 금액 계산 (실제 코드: `packages/bonus-engine/src/money.ts`, 테스트 14개 통과)

> 아래는 요약입니다. 실제 파일에는 입력 검사, 출금 검사(`checkWithdrawal`), 실지급액(`payoutNet`), 90/10 나누기(`splitDaily`)가 더 있습니다.

```ts
// 모든 금액은 원 단위 정수. 부동소수점 계산 금지.
export type Won = number; // 안전 범위(9천조) 안의 정수만 사용

/** PV = floor(판매가 ÷ 1.1 × 0.7) = floor(판매가 × 7 ÷ 11) */
export function pvOf(price: Won, mode: 'DIRECT' | 'CONSIGN' | 'MARKET'): number {
  if (mode === 'MARKET') return 0;            // 중개 상품은 PV 0
  return Math.floor((price * 7) / 11);        // 990,000 → 630,000
}

/** 원천징수 3.3%, 10원 단위 반올림 (세무사 확인 대기) */
export function withholding(amount: Won): Won {
  return Math.round((amount * 33) / 10000) * 10; // 100,000 → 3,300
}

/** 수당 포인트로 결제할 때 차감할 포인트 (원천징수 포함) */
export function pointsForPayment(won: Won): number {
  return won + Math.floor((won * 33) / 967);  // 10,000 → 10,341
}

/** 판매자 묶음 배송비 */
export function shippingFee(groupSubtotal: Won): Won {
  return groupSubtotal >= 50_000 ? 0 : 3_000;
}
```

### 22-2. 원장 기록 (`apps/web/src/lib/ledger.ts`)

```ts
import { sql, type Tx } from './db';
import { ApiError } from './errors';

// kind·bucket 값은 db/001_core.sql 의 earnings_ledger CHECK 목록과 같다.
type Entry = {
  userId: bigint;
  bucket: 'AVAILABLE' | 'RESERVED';
  kind: 'DAILY_ACCRUAL' | 'RESERVE_RELEASE' | 'SCALING_ADJ' | 'CARRY_ADJ' | 'CLAWBACK'
      | 'WITHDRAW_HOLD' | 'WITHDRAW_PAID' | 'WITHDRAW_FAIL' | 'WITHHOLDING' | 'SPEND' | 'SPEND_REFUND' | 'ADJUST';
  amount: bigint;           // 늘면 +, 줄면 -
  refType: string; refId: bigint; createdBy?: bigint;
};

/** 원장은 추가만 한다. 출금 가능 잔액이 마이너스가 되면 트랜잭션 전체를 되돌린다. */
export async function appendLedger(tx: Tx, entries: Entry[]) {
  const users = [...new Set(entries.map((e) => e.userId))].sort();
  // 같은 회원의 동시 출금·결제를 막기 위해 회원 행을 먼저 잠근다(항상 같은 순서로)
  for (const u of users) await tx.execute(sql`SELECT 1 FROM members WHERE user_id = ${u} FOR UPDATE`);

  for (const e of entries) {
    await tx.execute(sql`
      INSERT INTO earnings_ledger (tenant_id, user_id, bucket, kind, amount, ref_type, ref_id, created_by)
      VALUES (current_setting('app.tenant_id')::bigint, ${e.userId}, ${e.bucket}, ${e.kind},
              ${e.amount}, ${e.refType}, ${e.refId}, ${e.createdBy ?? null})`);
  }
  for (const u of users) {
    const { rows } = await tx.execute<{ bal: string }>(sql`
      SELECT COALESCE(SUM(amount), 0) AS bal FROM earnings_ledger
      WHERE user_id = ${u} AND bucket = 'AVAILABLE'`);
    if (BigInt(rows[0].bal) < 0n) throw new ApiError(409, 'INSUFFICIENT_BALANCE', '출금 가능 잔액이 부족합니다');
  }
}
```

### 22-3. 같은 요청 두 번 막기 (`Idempotency-Key`)

```ts
export async function withIdempotency<T>(key: string | null, userId: bigint, run: () => Promise<T>) {
  if (!key) throw new ApiError(400, 'IDEMPOTENCY_KEY_REQUIRED', '요청 키가 필요합니다');
  const saved = await findIdempotent(key, userId);   // 저장된 결과가 있으면
  if (saved) return saved.response as T;              // 처음 결과를 그대로 돌려줌
  const result = await run();
  await saveIdempotent(key, userId, result);          // (key, userId) 유일 제약
  return result;
}
```

> 22-2, 22-3은 구조를 보여 주는 예시입니다. `db.ts`, `ApiError`, 결과 저장 표는 S1에서 만듭니다. 결과 저장 표(`idempotency_keys`)는 S1에서 `db/003_*.sql`로 추가합니다.

---

## 23. 다음에 바로 할 일

1. **개발팀**: [KICKOFF.md](KICKOFF.md) 3장 절차로 서버를 띄우고, 4장 S1 작업 시작
2. **대표**: PG·공제조합·본인확인 상담, 애플 D-U-N-S 신청 (3장 조건 1~4, 7)
3. **변호사·세무사**: 20장 1~3번 답변 받기

---

## 부록 A. 변경 기록

| 버전 | 날짜 | 내용 |
|---|---|---|
| v1.3 | 2026-12-10 | Docker: 웹·DB 준비 이미지(`Dockerfile`), `docker compose up` 한 번에 DB → 준비 → 웹, CI에 Docker 검사 추가. UI-1: 몰·오피스·판매자·관리자 화면 틀(시안 색·글꼴, 휴대폰·다크 모드). INT-0: 외부 연동 인터페이스 + 가짜 구현 6종 |
| v1.4 | 2026-12-10 | 회원가입·로그인 화면(ACC-1, `db/004`), 상품·카테고리 API와 몰 화면(CAT-1, `db/005`: 판매자 정산주기 칸 길이 수정 포함), `APP_ENV`(local·staging·production)로 가짜 연동 허용 여부 결정, 화면 흐름 자동 테스트(Playwright, CI Docker 단계에서 실행) |
| v1.7 | 2026-12-21 | 판매가 상한 200만 원 → 2,000만 원(규칙 10). 계보도 코드 정리(화면 변화 없음, 공통 규칙 `ui/tree/orgTreeBase.module.css`). 개발용 상품 데이터에 코웨이 상품 254개(`scripts/seed-coway.sql`, 사진 `public/products/coway/`) |
| v1.6 | 2026-12-11 | 로그인 상태 유지 기간 30일 → 14일(회원만, 관리자는 항상 꺼짐, 유휴 30분 규칙은 그대로). 계보도 화면(시안): 바이너리 계보도 · 추천 관계도 모두 수직/가로 트리 · 목록, 단계 1~20, 바이너리 빈자리 칸 보기/숨기기. 운영 설정(시안)에 로그인 유지 기간 · 계보도 표시 옵션 |
| v1.5 | 2026-12-10 | ACC-2: 아이디 찾기(`POST /api/auth/find-id`), 비밀번호 재설정(`POST /api/auth/password/reset/start` → `POST /api/auth/password/reset`, 15분 1회용 토큰·sha256 저장, 성공 시 전체 세션 폐기), `db/006_account_recovery.sql`, 로그인 `?next=`(사이트 안 상대경로만), 로그인 상태 유지(회원만 30일 쿠키, 유휴 30분 규칙은 유지 — 며칠 유지하려면 규칙 15 변경 결정 필요). MALL-2: 몰 머리글 로그인 상태·마이페이지, `features.mlm=false` 사이트는 상품 API·화면·예시 PV API 모두 PV 비노출. INF-1: ESLint·Prettier, CI 실행 |
| v1.2 | 2026-12-10 | S1 개발: `db/003`(세션·같은 요청 막기·`resolve_tenant`·마이그레이션 기록, 표 63개), 마이그레이션 도구, 앱 전용 DB 계정(원장·감사 표 수정·삭제 금지), 로그인(argon2id·5회 잠금·아이디 존재 숨김)·관리자 2단계 인증(TOTP)·자동 로그아웃 15/30분·비밀번호 변경(다른 기기 로그아웃)·감사 기록·사이트 분리. API 추가: `POST /api/auth/mfa/setup`, `POST /api/auth/mfa/verify`, `GET /api/admin/audit-logs`. 개발용 계정 스크립트, 금지 문구 검사(CI) |
| v1.1 | 2026-12-10 | 개발 뼈대 추가: 모노레포, `apps/web`(Next.js·DB 연결·응답 형식·상태 확인 API), `packages/bonus-engine`(금액 규칙 + 테스트), docker-compose, CI, PR 양식, [KICKOFF.md](KICKOFF.md). 90/10 끝전 규칙 제안(20장 7번). RLS는 표 주인·슈퍼유저 계정에서 적용되지 않으므로 앱 전용 계정 필요 |
| v1.0 | 2026-12-10 | TECH_SPEC v1.0 + HANDOFF v1.0 + schema.sql + APP_DESIGN v0.1을 한 권으로 합침. 모노레포 구조, 앱 API·표(002), 공휴일 표, 앱 일정(A1~A4) 추가. 기존 `notifications` 표는 새로 만들지 않고 칸을 더하는 방식으로 정리 |
