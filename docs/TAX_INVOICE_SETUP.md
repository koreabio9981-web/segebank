# 전자세금계산서 발급 모듈 설치·운영 가이드

코드 위치: `taxinvoice/`
전제: Node.js 20 이상, PostgreSQL 13 이상, 중계 사업자는 **팝빌**, 월 10건 안팎

## 1. 한눈에 보기

```
[관리자 / 고객사 화면]
        │  POST /api/tax/issuers/:issuerId/invoices
        ▼
[Node.js 서버] ── 검증 → DB 저장(DRAFT) → 발급 선점(ISSUING) → 팝빌 호출
        │                                              │
   [PostgreSQL]                                   [팝빌] → [국세청]
   issuers / tax_invoices / items / events             │
        ▲                                              │
        └──── 10분마다 상태 재확인(syncPending) ◀───────┘
```

| 발급 방식 | issuer_type | 세금계산서상 공급자 | 공동인증서 | 팝빌 과금 |
|---|---|---|---|---|
| 자사 발급 | `SELF` | 우리 회사 | 우리 회사 인증서 | 우리 회사 |
| 고객사 대리 발급 | `CUSTOMER` | 고객사 | **고객사 본인 인증서** | 연동 계약에 따라 다름(확인 필요) |

상태 흐름:

```
DRAFT ─발급→ ISSUING ─성공→ ISSUED ─국세청 전송 성공→ NTS_SENT
                │                    └─전송 실패→ NTS_FAILED
                └─실패→ FAILED (다시 발급 가능)
ISSUED ─발행취소(국세청 전송 전만)→ CANCELED
```

## 2. 설치

```bash
cd taxinvoice
npm ci
cp .env.example .env        # 값 채우기 (커밋 금지)

# DB 계정·DB 만들기 (예시)
sudo -u postgres psql -c "CREATE ROLE segebank LOGIN PASSWORD '강한비밀번호'"
sudo -u postgres psql -c "CREATE DATABASE segebank OWNER segebank"

set -a; . ./.env; set +a
npm run migrate             # 테이블 생성 (여러 번 실행해도 안전)
npm start                   # 단독 실행 (기본 3100번 포트)
```

기존 앱에 붙이는 경우:

```js
const tax = require('./taxinvoice/src');
const pool = tax.createPool();
const service = tax.createTaxInvoiceService({ pool, provider: tax.createProviderFromEnv() });

// 관리자는 전체, 고객사 사용자는 자기 issuerId만 허용
const authorize = (req, { issuerId }) =>
  req.user?.isAdmin || (issuerId != null && req.user?.issuerId === issuerId);

app.use('/api/tax', tax.createTaxInvoiceRouter({ service, authorize }));
setInterval(() => service.syncPending().catch(console.error), 10 * 60 * 1000);
```

## 3. 팝빌 연동 절차

1. 팝빌 홈페이지에서 **연동 신청** → 연동 아이디(LinkID)와 비밀키(SecretKey) 발급
2. `.env`에 `TAXINVOICE_PROVIDER=popbill`, `POPBILL_IS_TEST=true`로 테스트 환경부터 시작
3. 자사 등록 → 팝빌 회원 가입 → 인증서 등록

```bash
H="Authorization: Bearer $TAXINVOICE_ADMIN_TOKEN"; J="Content-Type: application/json"

# 1) 자사 등록
curl -X POST localhost:3100/api/tax/issuers -H "$H" -H "$J" -d '{
  "issuerType":"SELF","corpNum":"우리사업자번호","corpName":"세게뱅크(주)","ceoName":"대표자",
  "bizType":"업태","bizClass":"종목","contactEmail":"tax@회사도메인"}'

# 2) 팝빌 연동회원 가입
curl -X POST localhost:3100/api/tax/issuers/1/provider-member -H "$H" -H "$J" \
  -d '{"userId":"팝빌아이디","password":"팝빌비밀번호"}'

# 3) 인증서 등록 화면 주소 받기 → 브라우저에서 열어 공동인증서 등록 (주소는 잠깐만 유효)
curl localhost:3100/api/tax/issuers/1/cert-url -H "$H"

# 4) 인증서 만료일 저장
curl -X POST localhost:3100/api/tax/issuers/1/cert-refresh -H "$H"

# 5) 작성 + 즉시 발급
curl -X POST localhost:3100/api/tax/issuers/1/invoices -H "$H" -H "$J" -d '{
  "sourceRef":"ORDER-20261213-001","writeDate":"20261213","purposeType":"영수","issueNow":true,
  "buyer":{"corpNum":"구매자사업자번호","corpName":"구매(주)","ceoName":"홍길동","email":"buyer@example.com"},
  "items":[{"itemName":"서비스 이용료","qty":1,"unitCost":100000,"supplyCost":100000}]}'
```

4. 테스트 환경에서 아래 체크리스트를 모두 통과하면 `POPBILL_IS_TEST=false`로 바꾸고 **실제 1건**을 발급해 홈택스에서 조회되는지 확인

고객사 대리 발급은 같은 순서에서 `"issuerType":"CUSTOMER", "consent":true`로 등록하고, 3)의 인증서 등록은 **고객사 담당자가 직접** 하도록 주소를 전달합니다.

## 4. API 목록

| 메서드 | 경로 | 설명 |
|---|---|---|
| POST | `/issuers` | 공급자 등록 (관리자) |
| POST | `/issuers/:issuerId/provider-member` | 팝빌 연동회원 가입 |
| GET | `/issuers/:issuerId/cert-url` | 인증서 등록 화면 주소 |
| POST | `/issuers/:issuerId/cert-refresh` | 인증서 만료일 갱신 |
| POST | `/issuers/:issuerId/invoices` | 작성(`issueNow:true`면 바로 발급). 같은 `sourceRef`는 기존 건 반환(200) |
| GET | `/invoices/:id` | 조회 |
| POST | `/invoices/:id/issue` | 발급 / 실패 건 재발급 |
| POST | `/invoices/:id/sync` | 국세청 전송 결과 갱신 |
| POST | `/invoices/:id/cancel` | 발행취소(국세청 전송 전만) |

## 5. 테스트

```bash
cd taxinvoice
npm test                                                   # 입력 검증 테스트
TEST_DATABASE_URL=postgres://user:pw@localhost/빈테스트DB npm test   # DB 포함 전체 (테이블을 지우므로 운영 DB 금지)
```

시험 항목: 정상 발급, 중복 요청 차단, 동시 발급 차단, 실패 후 재발급, 응답 유실 시 재확인, 고객사 대리 발급, 발행취소, 기한 임박 조회, 이력 기록

## 6. 운영 주의사항

1. **비밀값**: `POPBILL_SECRET_KEY`, DB 비밀번호, 관리자 토큰은 AWS Secrets Manager 또는 서버 환경변수로만 관리합니다.
2. **IP 제한**: 팝빌 관리 화면에 EC2 탄력적 IP를 등록합니다.
3. **권한**: 고객사 사용자가 다른 고객사의 `issuerId`에 접근하지 못하도록 `authorize`를 반드시 구현합니다.
4. **이력 보관**: `tax_invoice_events`는 지우지 않습니다. DB는 매일 백업합니다.
5. **매월 점검**: `service.findDeadlineRisk(3)`(발급 기한 임박)와 `service.findExpiringCerts(30)`(인증서 만료 임박) 결과를 메일로 받도록 연결합니다.
6. **팝빌 오류**: 같은 문서번호 재사용, 인증서 만료, 잔여 포인트 부족이 흔한 원인입니다. `last_error`에 팝빌 오류 코드가 남습니다.

## 7. 고객사 대리 발급 시 법·계약 확인 사항 (전문가 확인 필요)

1. 이 구조는 고객사 **본인 명의·본인 인증서**로 발급되도록 대신 처리해 주는 방식입니다. 부가가치세법상 '위수탁 세금계산서'(수탁자가 자기 명의로 발급)와는 다릅니다.
2. 고객사와 **대리 발급 동의서/이용약관**을 받아야 합니다. DB에는 동의 시각(`consent_at`)과 IP만 남으므로 동의서 원문은 별도 보관합니다.
3. 고객사 인증서 비밀번호를 우리 서버에 저장하지 않습니다(팝빌 화면에서 고객사가 직접 등록).
4. 팝빌 요금을 누가 부담할지, 재판매 형태인지는 팝빌과 연동 계약 시 확인합니다.

## 8. 아직 구현하지 않은 기능

| 기능 | 필요한 경우 |
|---|---|
| 수정세금계산서(금액 정정, 계약 해제, 환입 등) | 국세청 전송 후 오류를 바로잡을 때 |
| 계산서(면세) 발급 | 면세 품목을 팔 때 |
| 개인·외국인 구매자 | 주민번호 처리 보안 설계가 필요 |
| 역발행, 휴폐업 조회 | 매입 측 요청 발행, 발급 전 거래처 확인 |
| 공휴일 발급 기한 연장 계산 | 현재는 다음 달 10일로 보수적으로 계산 |
