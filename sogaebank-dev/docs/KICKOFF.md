# 개발 착수 준비서 (S0 → S1)

> 기준: [DEV_DESIGN.md](DEV_DESIGN.md) 17장 일정. 이 문서는 **개발 첫 2주를 바로 시작**하기 위한 것입니다.
> 작성일 2026-12-10. 기간·비용은 추정입니다.

## 1. 결론

1. 개발 뼈대와 **S1 로그인·권한 기반이 동작합니다**. 웹 서버, DB 표 63개, 금액 계산(테스트 14개), 로그인·2단계 인증·사이트 분리·감사 기록·같은 요청 막기(통합 테스트 36개 + 연동 21개), 자동 검사(CI)가 들어 있습니다.
2. 개발자는 첫날 **2시간 안에** 자기 컴퓨터에서 서버를 띄울 수 있습니다(아래 3장).
3. 개발과 동시에 대표가 할 일(PG·공제조합·애플 계정)을 **이번 주에 시작**해야 오픈이 늦어지지 않습니다(6장).

## 2. 지금 들어 있는 것 (확인 완료)

| 항목 | 위치 | 확인 결과 |
|---|---|---|
| 작업 공간(모노레포) | `package.json`, `pnpm-workspace.yaml` | pnpm 설치 통과 |
| 금액 계산 | `packages/bonus-engine/src/money.ts` | 테스트 14개 통과: PV, 원천징수(시안 값 4건), 출금 검사, 포인트 환산, 배송비, 90/10 |
| 웹 서버 | `apps/web` (Next.js 16) | 빌드 통과, `/api/health` → 표 63개, `/api/demo/pv?price=990000` → 630,000PV, 상한 초과 → 오류 형식 |
| 로그인·권한 (S1) | `apps/web/src/lib/*`, `src/modules/auth`, `app/api/auth/*`, `/api/me*`, `/api/admin/audit-logs` | **통합 테스트 36개 통과**(실제 DB, 앱 전용 계정). 일부러 버그를 넣으면 테스트가 잡는 것도 확인 |
| DB 연결·사이트 분리 | `apps/web/src/lib/db.ts` (`withTenant`) | RLS 실제 확인: 사이트 1은 자기 행만, 사이트 미설정 시 0행 |
| 응답 형식 | `apps/web/src/lib/api.ts` | `{data}` / `{error:{code,message}}` |
| DB | `db/001`, `db/002`, `docker-compose.yml` | PostgreSQL 16에서 오류 없이 적용 |
| 자동 검사 | `.github/workflows/ci.yml` | 타입 검사·테스트·빌드 + DB 적용. **GitHub에 올린 뒤 첫 실행에서 확인 필요** |
| PR 양식 | `.github/pull_request_template.md` | |

## 3. 개발자 첫날 절차

### 3-0. 가장 빠른 방법: Docker 로 전체 실행 (5분)

Docker Desktop 만 있으면 Node.js 설치 없이 DB · DB 준비 · 웹 서버가 한 번에 뜹니다.

```bash
git clone <저장소 주소> && cd sogaebank-dev
docker compose up -d --build        # 처음엔 이미지 만드는 데 수 분
# → http://localhost:3000/api/health  ("tables":63)
# → 개발용 계정 kim01 / Sogae2026ok, admin01 / Admin2026ok
docker compose down                 # 끄기 (데이터 유지)
docker compose down -v              # 데이터까지 지우고 처음부터
```

| 컨테이너 | 하는 일 |
|---|---|
| db | PostgreSQL 16 (데이터는 `sgb-db` 볼륨에 보관) |
| db-setup | 마이그레이션 → 앱 전용 계정(sgb_app) → 개발용 데이터·계정. 끝나면 종료(다시 실행해도 안전) |
| web | 웹 서버(운영과 같은 이미지, root 아닌 계정, 상태 검사 포함). 앱 전용 계정으로 DB 접속 |

> 회사망 등 HTTPS 를 검사하는 프록시 뒤에서 이미지 만들기가 `self-signed certificate` 로 실패하면:
> `docker build --secret id=extra_ca,src=<회사 인증서.crt> --target tools -t sogaebank-tools .` 와 `--target web -t sogaebank-web` 로 먼저 만든 뒤 `docker compose up -d --no-build`

### 3-1. 코드를 고치며 개발할 때 (DB만 Docker)



| 순서 | 할 일 | 명령 |
|---|---|---|
| 1 | 설치: Node.js 22 이상, Docker Desktop, Git, psql | — |
| 2 | pnpm 켜기 → 저장소 받기 → 패키지 설치 | `corepack enable` → `git clone <주소> && cd sogaebank-dev` → `pnpm install` |
| 3 | DB만 켜기 | `pnpm db:up` (= `docker compose up -d db`) |
| 4 | 표 만들기 (표 주인 계정) | `export OWNER=postgres://sogaebank:dev-only-password@localhost:5432/sogaebank`<br>`DATABASE_URL=$OWNER pnpm db:migrate` |
| 5 | 앱 전용 계정 만들기 | `DATABASE_URL=$OWNER APP_DB_PASSWORD=dev-app-password-local pnpm db:app-role` |
| 6 | 기본 데이터 + 개발용 계정 | `DATABASE_URL=$OWNER pnpm db:seed`<br>`DATABASE_URL=$OWNER pnpm --filter web seed:users` |
| 7 | 설정 파일 | `cp .env.example apps/web/.env.local` 후 `DATA_KEY=` 에 `openssl rand -base64 32` 결과 넣기 |
| 8 | 테스트 (테스트 DB를 따로 만들어 검사) | `TEST_OWNER_URL=$OWNER pnpm test` → 금지 문구 통과, 14개 + 36개 통과 |
| 9 | 서버 실행 | `pnpm dev` → http://localhost:3000/api/health 에서 `"tables":63` |
| 10 | 로그인 해 보기 | 아래 예시. 개발용 계정: `kim01 / Sogae2026ok`(판매원), `admin01 / Admin2026ok`(관리자) |

```bash
curl -c jar -X POST localhost:3000/api/auth/login -H 'content-type: application/json' \
     -d '{"loginId":"kim01","password":"Sogae2026ok"}'
curl -b jar localhost:3000/api/me
```

## 4. S1 작업 목록 (1~2주차)

> 상태(2026-12-10): ✅ 완료·테스트 통과 / 🟡 일부 / ⬜ 남음

| ID | 작업 | 담당 | 완료 기준 | 상태 |
|---|---|---|---|---|
| INF-1 | 린트·포맷 규칙, 수익 보장 금지 문구 검사 스크립트 | B | CI에서 실행 | ✅ ESLint(`pnpm lint`)·Prettier(`pnpm format:check`)·금지 문구 검사, CI 실행 |
| INF-2 | 마이그레이션 도구 선택(DB 접근 도구와 함께), 되돌리기 SQL 규칙 | A | 새 DB 적용·되돌리기 | ✅ `scripts/migrate.mjs` (두 번 실행해도 안전) |
| INF-3 | staging: EC2×2, ALB, `*.sogaebank.com` 인증서, RDS, S3, Secrets Manager, CodePipeline | A | main 병합 시 자동 배포, `/api/health` 응답 | 🟡 Docker 이미지·compose 완료(로컬·CI), AWS 배포는 권한 필요 |
| INF-4 | **앱 전용 DB 계정**: 표 주인이 아닌 일반 계정으로 접속(아래 7장 1번) | A | 그 계정으로 RLS 테스트 통과 | ✅ `scripts/create-app-role.sql`, 원장·감사 표 수정·삭제 금지 |
| AUTH-1 | 로그인·로그아웃·세션, argon2id, 5회 실패 잠금 | A | 단위·통합 테스트 | ✅ |
| AUTH-2 | 역할·권한 검사, 관리자 2단계 인증(TOTP), 자동 로그아웃 15/30분 | A | DEV_DESIGN 9장 권한 표 테스트 | ✅ |
| TEN-1 | 접속 주소 → 사이트 결정, 요청마다 `withTenant` | A | 다른 사이트 데이터 조회 불가 테스트 | ✅ `resolve_tenant` + 개인몰 주소 |
| AUD-1 | 감사 기록 공통 함수 | A | 관리자 API 전부 기록 | ✅ 비밀값 가림 |
| IDEM-1 | `Idempotency-Key` 처리 + `db/003_auth_platform.sql` | A | 같은 키 두 번 → 같은 응답, 한 번만 실행 | ✅ `db/003`, 동시 요청 테스트 포함 |
| UI-1 | 공통 디자인(시안 색·글꼴), 레이아웃 4종(몰·오피스·판매자·관리자) | B | 시안과 같은 틀, 휴대폰 폭에서 가로 넘침 없음 | ✅ 몰·오피스·판매자·관리자 틀, 휴대폰 375px 넘침 없음, 다크 모드 |
| INT-0 | 외부 연동 인터페이스 + 가짜 구현: PG, 본인확인, 문자, 공제조합, 이체 | B | 가짜 구현으로 흐름 테스트 가능 | ✅ PG·본인확인·문자·공제·이체·푸시 가짜 구현, 테스트 21개 |
| E2E-0 | Playwright 설정, 첫 테스트(`/api/health`, 홈) | B | CI에서 통과 | ✅ 몰·가입·찾기·관리자 흐름 12개 × PC·휴대폰 = 24개 통과 (Docker 대상) |
| ACC-1 | 로그인·회원가입 화면 (약관 → 본인확인 → 계정 → 추천인), 추천 링크 `/r/코드`, `db/004` | B | 4단계 가입·건너뛰기 차단 | ✅ 통합 테스트 26개 |
| ACC-2 | 아이디 찾기·비밀번호 재설정(휴대폰 본인인증), 로그인 후 돌아가기(`?next=`), 로그인 상태 유지, `db/006` | B | 계정 존재 여부 비노출, 재설정 후 세션 폐기 | ✅ 통합 14개 + 화면 흐름 8개 |
| MALL-2 | 몰 머리글 로그인 상태·로그아웃, 휴대폰 메뉴 서랍, 마이페이지(비밀번호 변경), `features.mlm=false` 사이트 PV 숨김 | B | 다른 사이트에서 PV 미노출 | ✅ 통합 12개 + 화면 흐름 2개 |
| CAT-1 | 상품·카테고리 API + 몰 화면(홈·카테고리·검색·상세), `db/005` | B | PV 표시·중개 상품 고지·숨김 404 | ✅ 통합 테스트 27개 |

A = 백엔드·결제·정산 담당, B = 화면·판매자·개인몰 담당

### 화면 흐름 자동 테스트 실행

```bash
docker compose up -d --build --wait   # 컨테이너 띄우기
pnpm exec playwright install chromium  # 처음 한 번
pnpm e2e                               # 기본 주소 http://localhost:3000 (BASE_URL 로 변경)
```

## 5. 개발 규칙 (첫날 합의)

| 항목 | 규칙 |
|---|---|
| 브랜치 | `main` 보호. 작업은 `feat/ID-짧은설명`(예: `feat/AUTH-1-login`) |
| 병합 | PR + 리뷰 1명 + CI 통과 |
| 금액 | `@sogaebank/bonus-engine` 함수만 사용. 화면·API에서 직접 계산 금지 |
| DB 변경 | `db/` 다음 번호 파일. 기존 파일은 고치지 않음(운영 적용 후) |
| 기준 변경 | `docs/DEV_DESIGN.md` 먼저 고치고 부록 A에 기록 |
| 비밀값 | 저장소 금지. `.env.local`(개인), Secrets Manager(서버) |
| 회의 | 매일 15분 진행 공유, 2주마다 시연(시안 시나리오 기준) |

## 6. 대표가 이번 주에 할 일 (개발과 동시 진행)

| 순서 | 할 일 | 늦어지면 | 필요한 시점 |
|---|---|---|---|
| 1 | **PG 2~3곳 상담** (다단계 업종 가능 여부, 부분취소, 서브몰 정산) | S3 결제 테스트 불가 | 4주차 |
| 2 | 본인확인 업체 1곳 선정, 테스트 키 | S2 가입 개발 지연 | 3주차 |
| 3 | 공제조합 가입 상담 + **공제번호 API 규격 요청** | S8 연동 불가 → 판매원 오픈 지연 | 15주차 |
| 4 | **애플 D-U-N-S 번호 신청** (수 주 걸릴 수 있음) | 아이폰 앱 출시 지연 | 18주차 |
| 5 | AWS 계정에 개발자 권한(IAM) 발급 | staging 지연 | 1주차 |
| 6 | 변호사(소비자 회원 실적·파손 반품 약관), 세무사(원천징수 10원 처리) 질의 | 해당 기능 보류 | 8~15주차 |
| 7 | 카카오 비즈니스 채널 개설(알림톡) | 알림이 문자로만 | 6주차 |

## 7. 발생할 수 있는 문제와 해결

| 문제 | 원인 | 해결 |
|---|---|---|
| 1. RLS가 있는데도 다른 사이트 데이터가 보임 | **관리자(슈퍼유저) 계정이나 표 주인 계정은 RLS를 건너뜀** | 앱은 표 주인이 아닌 일반 계정으로 접속(INF-4). 필요하면 `ALTER TABLE ... FORCE ROW LEVEL SECURITY` |
| 2. `/api/health` 표 개수가 63이 아님 | 마이그레이션을 안 했거나 일부만 적용 | 3장 4번 다시 실행(적용 안 된 파일만 실행됨) |
| 3. `/api/health` 오류 또는 모든 API가 UNKNOWN_SITE | `DATABASE_URL` 누락, 기본 데이터(`db:seed`) 안 넣음 | `.env.local` 확인, `domains` 표에 `localhost`가 있는지 확인 |
| 3-1. 로그인 후 모든 요청이 401 | 운영 모드(`pnpm start`)는 Secure 쿠키라 http 다른 주소에서 안 붙음 | 개발은 `pnpm dev`, 운영은 HTTPS |
| 4. CI 첫 실행 실패 | 잠금 파일·pnpm 버전 차이 | `pnpm install` 후 `pnpm-lock.yaml`을 함께 커밋 |
| 5. 엑셀과 금액 1원 차이 | 끝전 처리 차이 | `money.ts`만 사용, 90/10 끝전 규칙(아래 8장 2번) 결정 |

## 8. 착수 전에 정할 것

| 번호 | 질문 | 추천 | 정할 사람 |
|---|---|---|---|
| 1 | DB 접근 도구 | Kysely (SQL에 가깝고 RLS·원장 쿼리를 그대로 쓰기 쉬움) | 개발팀 |
| 2 | 일간 정산 90/10 끝전 | 정산 대기 = 10% 버림, 출금 가능 = 나머지 (합계 항상 일치, 지금 코드에 이 방식으로 들어 있음) | 대표 + 세무사 |
| 3 | 개발 시작일·인원 확정 | 웹 2명 + 앱 1명(10주차부터) | 대표 |

## 9. 체크리스트

- [ ] 저장소에 개발자 초대, `main` 보호 설정
- [ ] 개발자 전원 3장 절차 완료 (`/api/health` 표 63개, kim01 로그인)
- [ ] GitHub에서 CI 첫 실행 통과
- [ ] 8장 1~3번 결정
- [ ] 6장 1~5번 시작
- [ ] S1 작업(4장)을 GitHub 이슈로 등록
