# 소개뱅크 개발 저장소

소개뱅크(sogaebank.com) 쇼핑몰 · 오피스 · 판매자센터 · 관리자 · 설치형 앱을 **소개뱅크 개발팀이 직접 개발**하기 위한 저장소입니다.

- 단일 기준 문서: **[docs/DEV_DESIGN.md](docs/DEV_DESIGN.md)**
- 시안(눌러 보는 화면): https://claude.ai/artifact/JS44fxrxKvM9Ddynep3nz3
- 설계·시안 원본 저장소: `koreabio9981-web/segebank` (커밋 `7359a9b` 기준으로 옮김)

## 바로 시작

```bash
docker compose up -d --build      # DB + DB 준비 + 웹 → http://localhost:3000/api/health
```

개발용 계정 `kim01 / Sogae2026ok`(판매원), `admin01 / Admin2026ok`(관리자). 코드를 고치며 개발하는 방법은 **[docs/KICKOFF.md](docs/KICKOFF.md) 3장**.

| 지금 동작하는 것 | 확인 |
|---|---|
| 로그인 · 로그아웃 · 5회 잠금 · 관리자 2단계 인증 · 자동 로그아웃 · 비밀번호 변경 | 통합 테스트 36개 |
| 접속 주소 → 사이트 / 개인몰 주소(`kim01.도메인`) · 사이트 데이터 분리(RLS) | 통합 테스트 |
| 같은 요청 두 번 막기(Idempotency-Key) · 감사 기록 | 통합 테스트 |
| 금액 규칙(PV · 원천징수 · 출금 · 포인트 환산 · 배송비 · 90/10) | 단위 테스트 14개 |
| 회원가입 4단계 · 추천 링크 · 휴대폰 로그인 | 통합 테스트 26개 |
| 상품·카테고리 API · 몰 홈·카테고리·검색·상세 | 통합 테스트 27개 |
| 아이디 찾기 · 비밀번호 재설정 · 로그인 상태 유지 · 로그인 후 돌아가기 | 통합 테스트 14개 |
| 몰 머리글 로그인 상태 · 마이페이지 · 다단계 기능 끈 사이트 PV 숨김 | 통합 테스트 12개 |
| 화면 흐름(몰 · 가입→로그인 · 찾기·재설정 · 관리자 2단계 인증), PC·휴대폰 | 브라우저 자동 테스트 24개 (`pnpm e2e`) |
| 코드 검사 · 자동 정렬 | `pnpm lint` · `pnpm format:check` |

## 읽는 순서

| 순서 | 파일 | 내용 |
|---|---|---|
| 1 | `docs/DEV_DESIGN.md` | 구조 · 모듈 · DB · 업무 규칙 · API · 권한 · 수당 엔진 · 앱 · 일정 · 비용 · 위험 · 체크리스트 |
| 2 | 시안 링크 | 실제 화면과 흐름 (첫 화면 "3분 안에 해 보는 흐름") |
| 3 | `reference/screens/` | 화면별 상세 설계 (MALL · OFF · SEL · ADM · ACC · SHOP) |
| 4 | `db/001~003_*.sql` | PostgreSQL 16 표 63개 (`pnpm db:migrate`가 번호 순서대로 적용) |
| 5 | `reference/rules/BONUS_RULES_V1.0.md` · `DAILY_SETTLEMENT_DESIGN.md` | 수당 기준서, 일간 정산 |
| 6 | `reference/app/APP_DESIGN.md` | 설치형 앱 설계 · 예시 코드 · 스토어 심사 위험 |
| 7 | `simulation/` | 수당 계산 엑셀 (엔진 검증 기대값) |
| 8 | `reference/TECH_SPEC.md` · `HANDOFF.md` | API 전체 목록, 화면 ↔ API ↔ 표 대응표 |

## 폴더

```text
docs/        개발 설계서 (단일 기준)
db/          번호 순 SQL 마이그레이션
reference/   원본 설계 문서 사본 (규칙 · 화면 · 약관 · 앱). 안의 ../ 링크는 원본 저장소 기준
simulation/  수당 시뮬레이터 (엑셀 · Access · 웹)
apps/web     Next.js (화면 + API). 지금: 로그인·권한·사이트 분리·감사 기록·같은 요청 막기
apps/mobile  (A1에서 추가) Expo 앱
packages/bonus-engine  금액·수당 계산 순수 함수 + 테스트
```

## 규칙

1. 기준이 바뀌면 `docs/DEV_DESIGN.md`를 먼저 고치고 부록 A(변경 기록)에 적습니다.
2. 비밀값(.env, 키, 계정)은 저장소에 넣지 않습니다. AWS Secrets Manager를 씁니다.
3. `main`은 리뷰 1명 이상 + 자동 검사 통과 후에만 병합합니다.
4. 화면 문구에 수익 보장 표현을 쓰지 않습니다.
