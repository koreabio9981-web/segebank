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
| POST | `/invoices/:id/modifications` | 수정세금계산서 작성(`issueNow:true`면 바로 발급) |

## 4-1. 수정세금계산서

국세청 전송이 끝난(`NTS_SENT`) 일반 세금계산서만 수정할 수 있습니다. 전송 전(`ISSUED`)이면 **발행취소 후 다시 발급**합니다.

| 코드 | 사유 | 만들어지는 문서 | 작성일자 | 입력 |
|---|---|---|---|---|
| 1 | 기재사항 착오·정정 | 원본과 같은 (-) 1건 + 바로잡은 (+) 1건 | 원본 작성일자 | `correction` (바로잡은 buyer, items 등) |
| 2 | 공급가액 변동 | 차액 (+ 또는 -) 1건 | 변동일 | `writeDate`, `items` |
| 3 | 환입(반품) | 돌아온 만큼 (-) 1건 | 환입일 | `writeDate`, `items`(음수) |
| 4 | 계약의 해제 | 원본 전체 (-) 1건 | 계약 해제일 | `writeDate` |
| 5 | 내국신용장 사후개설 | **미지원** (홈택스 이용) | - | - |
| 6 | 착오에 의한 이중발급 | 원본 전체 (-) 1건 | 원본 작성일자 | 없음 |

```bash
# 환입: 12월 10일에 30,000원어치 반품
curl -X POST localhost:3100/api/tax/invoices/1/modifications -H "$H" -H "$J" -d '{
  "modifyCode":3,"sourceRef":"RETURN-20261210-001","writeDate":"20261210","issueNow":true,
  "items":[{"itemName":"상품A 반품","supplyCost":-30000}]}'

# 착오·정정: 구매자 사업자번호를 잘못 적은 경우 → -1(취소분), -2(정정분) 2건 생성
curl -X POST localhost:3100/api/tax/invoices/1/modifications -H "$H" -H "$J" -d '{
  "modifyCode":1,"sourceRef":"FIX-001","issueNow":true,
  "correction":{"buyer":{"corpNum":"올바른번호","corpName":"구매(주)","ceoName":"홍길동"},
                "items":[{"itemName":"서비스 이용료","supplyCost":100000}]}}'
```

안전장치:
1. 같은 `sourceRef`로 다시 요청하면 새로 만들지 않습니다(착오·정정은 `-1`, `-2`가 붙음).
2. 원본과 기존 수정분을 합친 금액이 음수가 되면 거부합니다(원본보다 많이 차감하는 실수 방지).
3. 이미 수정분이 있는 원본에는 계약 해제(4)와 이중발급(6)을 막습니다. 남은 금액은 2, 3으로 처리합니다.
4. 수정세금계산서를 다시 수정하는 것은 막습니다. 항상 처음 원본을 기준으로 작성합니다.
5. 착오·정정과 이중발급은 '다음 달 10일' 기한 점검(`findDeadlineRisk`)에서 뺍니다.

팝빌로는 `modifyCode`(사유 코드)와 `orgNTSConfirmNum`(원본 국세청 승인번호)이 함께 전송됩니다. **이 두 필드 이름과 음수 금액 처리는 팝빌 테스트 환경에서 최종 확인해야 합니다.** 사유별 작성일자와 발급 기한도 세무사 확인을 권장합니다.

## 4-2. 일정(캘린더) 관리

일정은 두 종류입니다.

| 종류 | 내용 | 날짜 | 미리 알림 | 수정 |
|---|---|---|---|---|
| 발급 기한 (자동) | 세금계산서마다 1건. 발급하면 완료, 취소하면 취소로 바뀜 | 작성월 다음 달 10일 → 휴일이면 다음 영업일 | 3일 전 | 불가 (세금계산서 상태를 따름) |
| 인증서 만료 (자동) | 공급자마다 1건 | 인증서 만료일 | 30일 전 | 상태만 변경 가능 |
| 부가세 신고 (자동, 자사만) | 1·4·7·10월 25일 | 휴일이면 다음 영업일 | 7일 전 | 상태만 변경 가능 |
| 일반 일정 (직접 등록) | 미팅, 결산 등 | 하루 종일 / 시간 지정 / 여러 날 | 직접 지정(0~90일) | 수정·삭제 가능 |

자동 일정은 서버가 10분마다 갱신합니다(`POST /calendar/sync`로 바로 갱신 가능). 착오·정정(1)과 이중발급(6) 수정세금계산서는 기한 일정을 만들지 않습니다.

| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/calendar/events?from=2026-12-01&to=2026-12-31[&issuerId=&category=&status=]` | 기간 조회 (최대 400일) |
| GET·POST·PATCH·DELETE | `/calendar/events[/:id]` | 일정 1건 조회·등록·수정·삭제 |
| GET | `/calendar/reminders[?date=&issuerId=]` | 오늘 챙길 일정 (알림 기간 안 + 기한 지난 것) |
| POST | `/calendar/sync` | 자동 일정 즉시 갱신 (관리자) |
| GET·POST·DELETE | `/calendar/holidays` | 공휴일 관리 (관리자) |
| POST·DELETE | `/calendar/feeds[/:id]` | 캘린더 구독 주소 발급·폐기 |
| GET | `/calendar/feed/{토큰}.ics` | 구독 주소 (로그인 없이 토큰으로 확인) |

```bash
# 공휴일 등록 (매년 초에 한 번. 대체공휴일·임시공휴일 포함)
curl -X POST localhost:3100/api/tax/calendar/holidays -H "$H" -H "$J" -d '{"date":"2027-01-01","name":"신정"}'

# 일반 일정 등록
curl -X POST localhost:3100/api/tax/calendar/events -H "$H" -H "$J" -d '{
  "title":"세무사 미팅","startDate":"2026-12-16","startTime":"14:00","endTime":"15:00","remindDays":1}'

# 구글 캘린더 구독 주소 만들기 → 응답의 path 앞에 서버 주소를 붙여 사용
curl -X POST localhost:3100/api/tax/calendar/feeds -H "$H" -H "$J" -d '{"label":"관리자 구글 캘린더"}'
# 구글 캘린더 → 다른 캘린더 + → URL로 추가 → https://서버주소/api/tax/calendar/feed/{토큰}.ics
```

주의사항:
1. **구독 주소는 비밀번호와 같습니다.** 주소를 아는 사람은 일정 제목(거래처 이름 포함)을 볼 수 있습니다. 유출되면 바로 폐기(DELETE)하고 새로 만드세요. 금액 같은 상세 설명은 구독 피드에 넣지 않습니다.
2. 구글 캘린더가 가져가려면 서버가 **HTTPS로 외부에 공개**되어 있어야 하고, 구글은 몇 시간 간격으로 새로 가져오므로 즉시 반영되지 않습니다.
3. **공휴일은 직접 등록해야 합니다.** 등록하지 않으면 토·일만 미룹니다.
4. 부가세 일정은 법인 기준입니다. 개인사업자는 세무사와 확인하세요.

## 4-3. 문자 알림 (솔라피)

매일 아침 일정 알림을 **관리자 휴대폰으로 문자**로도 보냅니다. 메일과 따로 기록되어 하루 1번만 나가며, 문자가 실패해도 메일은 나갑니다.

1. 솔라피 가입 → 충전 → **발신번호 등록**(본인 인증 또는 서류, 승인까지 시간이 걸릴 수 있음)
2. 솔라피 콘솔 > 개발/연동 > **API Key 발급** (API Key, API Secret)
3. `.env`(운영은 Secrets Manager)에 추가
   ```
   SOLAPI_API_KEY=...
   SOLAPI_API_SECRET=...
   SOLAPI_FROM=0212345678          # 등록한 발신번호
   NOTIFY_ADMIN_PHONES=01012345678 # 쉼표로 여러 명
   ```
4. 시험 발송
   ```bash
   npm run sms:test -- 01012345678 --dry-run   # 보내지 않고 요청 내용만 확인
   npm run sms:test -- 01012345678             # 실제 1건 발송 (요금 발생)
   ```
5. 서버 재시작 → 로그에 `[notify] … sms/admin:SENT` 확인

| 증상 | 원인과 해결 |
|---|---|
| `InvalidAPIKey`, `SignatureDoesNotMatch` | 키·시크릿 오타, 서버 시계 오차(`timedatectl` 로 NTP 동기화 확인) |
| `발신번호 미등록` 류 실패 코드 | 솔라피 콘솔에서 발신번호 승인 상태 확인 |
| 잔액 부족 | 충전. `notification_log` 의 error 열에 기록됨 |
| 문자 길이 | 90바이트 넘으면 솔라피가 장문(LMS)으로 자동 전환. 일정은 최대 8건 + "외 N건" |

- 요금(단문·장문 단가)은 바뀔 수 있으니 솔라피 요금표에서 확인하세요.
- 고객사에게 보내는 문자는 아직 지원하지 않습니다 (수신 동의·발송 비용 정책이 먼저 필요).
- 솔라피 연동 방식(주소·서명)은 공식 SDK `solapi` 6.1.0 소스에서 확인했습니다. **실제 발송 시험은 아직 하지 않았습니다.**

## 5. 테스트

```bash
cd taxinvoice
npm test                                                   # 입력 검증 테스트
TEST_DATABASE_URL=postgres://user:pw@localhost/빈테스트DB npm test   # DB 포함 전체 (테이블을 지우므로 운영 DB 금지)
```

시험 항목: 일정(자동 기한·휴일 조정·구독 주소·권한), 수정세금계산서 사유 1·2·3·4·6, 정상 발급, 중복 요청 차단, 동시 발급 차단, 실패 후 재발급, 응답 유실 시 재확인, 고객사 대리 발급, 발행취소, 기한 임박 조회, 이력 기록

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
| 수정세금계산서 사유 5(내국신용장 사후개설), 수정본의 재수정 | 영세율 수출 거래가 있을 때 |
| 계산서(면세) 발급 | 면세 품목을 팔 때 |
| 개인·외국인 구매자 | 주민번호 처리 보안 설계가 필요 |
| 역발행, 휴폐업 조회 | 매입 측 요청 발행, 발급 전 거래처 확인 |
| 공휴일 자동 등록 | 지금은 관리자가 직접 등록 (전체 목록: `docs/DEVELOPMENT_BACKLOG.md`) |
