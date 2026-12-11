# 소개뱅크 공유 데모 서버

시안 화면(`demo-site/`)을 그대로 보여 주면서, 화면에서 입력한 데이터(주문·승인·출금·공지 등)를 **PostgreSQL에 저장**합니다.
그래서 **같은 주소로 접속한 모든 사람이 같은 데이터**를 봅니다.

> 실제 서비스 코드가 아닙니다. 회의·시연·사용자 테스트용 데모입니다. 실제 개발은 기존 소개뱅크 프로젝트(Next.js)에서 진행합니다.

## 실행 (Docker)
```bash
cd demo-server
cp .env.example .env        # 비밀번호 바꾸기 (또는 start-windows.bat / start-mac-linux.sh 실행) (외부 공개 시 DEMO_PASSWORD 꼭 설정)
docker compose up -d --build
# → http://localhost:8080   (서버라면 http://서버주소:8080)
```
| 할 일 | 명령 |
|---|---|
| 상태 | `docker compose ps` (app·db 모두 healthy) |
| 로그 | `docker compose logs -f app` |
| 끄기 | `docker compose down` (데이터는 남음) |
| 데이터까지 지우기 | `docker compose down -v` |
| 화면 고친 뒤 반영 | `mockup/` 수정 → `demo-site/`로 복사 → `docker compose up -d --build` |

## 쓰는 법
- 처음 접속하면 예시 데이터가 서버에 올라갑니다. 화면 왼쪽 아래에 **「공유 모드 · 방 main · 접속 N」** 이 보이면 정상입니다.
- 다른 사람이 바꾼 내용은 **4초 안에** 내 화면에 반영됩니다. 입력 중일 때는 화면을 바꾸지 않고 「새로 보기」 알림만 띄웁니다.
- **방 나누기**: 주소 끝에 `?room=team1` 을 붙이면 그 방만의 데이터로 따로 연습합니다(영문 소문자·숫자·`-`, 32자 이내). 한 번 붙이면 그 브라우저는 계속 그 방을 씁니다. 원래대로는 `?room=main`.
- **초기화**: 첫 화면의 「예시 데이터로 되돌리기」 → 그 방 전체가 처음 상태로 돌아갑니다.
- 변경 기록: `http://주소:8080/api/log?room=main` (최근 50건, 어느 화면에서 무엇이 바뀌었는지)

## 동시에 고칠 때 (병합 규칙)
| 상황 | 결과 |
|---|---|
| 서로 다른 곳을 고침 | 둘 다 반영 |
| 같은 목록에 각자 추가 (예: 주문, 입점 신청) | 둘 다 반영 |
| 같은 항목의 다른 칸 | 칸별로 합침 |
| 같은 칸을 둘 다 고침 | 나중에 저장한 사람 것 |

## 구조
```
브라우저(시안 화면) ──/api/state──▶ server.mjs (Node 20) ──▶ PostgreSQL 16
   common.js: 서버가 있으면 공유 모드, 없으면 브라우저 저장(기존 방식)
```
| 표 | 내용 |
|---|---|
| `demo_rooms` | 방별 최신 데이터(JSON)와 버전 |
| `demo_versions` | 최근 100개 버전 (동시 저장 병합용) |
| `demo_log` | 변경 기록 (화면 이름, 바뀐 항목) — IP·개인정보는 저장하지 않음 |

| API | 설명 |
|---|---|
| `GET /api/state?room=` | 최신 데이터 |
| `PUT /api/state?room=` | 저장 `{base, doc}` → 병합 결과 |
| `GET /api/version?room=` | 버전·접속 수 (4초마다 확인) |
| `POST /api/reset?room=` | 방 초기화 |
| `GET /api/log?room=` | 변경 기록 |
| `GET /healthz` | 상태 확인 |

## 테스트
```bash
cd demo-server && npm install && npm test          # 병합 규칙 8개
DATABASE_URL=postgres://... npm test               # + API 2개 (DB 필요)
```

## 주의
- 외부 공개 시: `.env`에 `DEMO_PASSWORD` 설정 + 앞단에 HTTPS. 이 서버는 HTTP만 제공합니다.
- 누구나 초기화할 수 있는 데모입니다. 실제 개인정보·결제정보를 넣지 마세요.
- 사진을 많이 올리면 데이터가 커집니다(한 번 저장 최대 12MB).
