# 그룹웨어 캘린더 (SOGo) 설치·사용 가이드

웹메일(Roundcube)을 **SOGo 그룹웨어**로 바꿉니다. 같은 주소(`https://webmail.<도메인>`)에서 메일·캘린더·주소록을 함께 쓰고, 휴대폰·맥·아웃룩 캘린더와 동기화됩니다.

## 1. 바뀌는 점

| 항목 | 이전 (Roundcube) | 이후 (SOGo) |
|---|---|---|
| 주소 | `https://webmail.<도메인>` | 같음 |
| 로그인 | 메일 주소 + 비밀번호 | 같음 (메일 계정 그대로) |
| 메일 | ○ | ○ (메일함은 메일 서버에 있어 그대로 유지) |
| 캘린더 | × | ○ 개인·팀 캘린더, 회의 초대, 일정 공유 |
| 주소록 | 개인 주소록 | 개인 주소록 + **직원 공용 주소록 자동 생성** |
| 휴대폰 동기화 | 메일만 | 메일 + 캘린더(CalDAV) + 주소록(CardDAV) |
| 부재중 자동 응답 | × | ○ |
| 비밀번호 변경 | 웹메일에서 불가 | 같음 (관리자가 `add_account.sh passwd` 로 변경) |

```
[직원 브라우저] ─https─▶ Caddy ─▶ SOGo ─IMAP 993/SMTP 587/Sieve 4190─▶ 메일 서버(docker-mailserver)
[휴대폰·맥 캘린더] ─CalDAV─┘         │
                                     └──▶ sogo-db (PostgreSQL: 일정·주소록·설정)
메일 계정 목록 ──sogo_sync_users.sh──▶ sogo-db.sogo_users (로그인 목록, 비밀번호 해시 그대로)
```

사용 이미지: `salvoxia/sogo:3.5.12.14` (SOGo 5.12.14를 공식 소스에서 빌드한 커뮤니티 이미지. SOGo 제작사는 공식 Docker 이미지를 제공하지 않습니다.)

## 2. 필요한 자원·비용

| 항목 | 내용 |
|---|---|
| 서버 | 기존 EC2(t3.medium, 메모리 4GB) 그대로. SOGo+DB 추가 메모리 약 0.5~0.8GB (직원 50명 이하 기준, 추정) |
| 추가 비용 | 없음. 메모리가 부족하면 t3.large로 올림(월 약 $38 추가, 추정) |
| 열어야 할 포트 | 없음 (기존 443 사용. Sieve 4190은 내부 전용) |

## 3. 설치

### 새로 설치하는 경우

[MAIL_SERVER_SETUP.md](MAIL_SERVER_SETUP.md) 3단계를 그대로 따르면 됩니다. `.env`에 `SOGO_DB_PASSWORD`만 추가로 채웁니다.

### 이미 Roundcube로 운영 중인 경우

1. **직원 주소록 내보내기 (꼭 먼저)**: Roundcube 주소록은 메일 서버가 아니라 Roundcube 안에만 있습니다. 각 직원이 Roundcube → 주소록 → 내보내기(vCard)로 파일을 받아 둡니다.
2. 서버에서 새 파일 받기:

```bash
cd /opt/mail
sudo cp -r /tmp/segebank/mailserver/. /opt/mail/     # 저장소 최신본을 받아 둔 경로 기준
sudo chown -R ubuntu:ubuntu /opt/mail
```

3. `.env`에 항목 추가 (`.env.example` 참고):

```bash
echo "SOGO_DB_PASSWORD=$(openssl rand -hex 24)" >> .env
echo "SOGO_EMAIL_ALARMS=0" >> .env
echo "SOGO_VERSION=3.5.12.14" >> .env
sed -i '/^ROUNDCUBE_VERSION=/d' .env
```

4. 실행: `./scripts/02_start.sh`
   - 설정 파일 생성 → 전체 실행(예전 Roundcube 컨테이너 자동 정리) → 직원 계정 동기화까지 한 번에 진행
5. 각 직원이 SOGo 주소록 → 가져오기로 1번의 vCard 파일을 넣습니다.
6. 한 달쯤 문제가 없으면 `data/roundcube` 폴더를 지웁니다.

되돌리기: 이전 버전의 `mailserver/` 파일로 바꾸고 `docker compose up -d --remove-orphans`. 메일은 메일 서버에 있으므로 잃지 않습니다(SOGo에서 만든 일정은 SOGo DB에 남음).

## 4. 계정 관리

| 할 일 | 명령 |
|---|---|
| 직원 추가 | `./scripts/add_account.sh add 홍길동@도메인` → 그룹웨어 로그인 자동 등록 |
| 비밀번호 변경 | `./scripts/add_account.sh passwd 주소` → 그룹웨어에도 자동 반영 |
| 퇴사자 삭제 | `./scripts/add_account.sh del 주소` → 그룹웨어 로그인 차단 (일정 데이터는 남음) |
| 화면 표시 이름 | `./scripts/sogo_sync_users.sh name 홍길동@도메인 "홍길동 과장"` |
| 수동 동기화 | `./scripts/sogo_sync_users.sh` |

> 메일 서버의 `setup email add` 를 직접 쓴 경우에는 `./scripts/sogo_sync_users.sh` 를 따로 실행해야 합니다.

## 5. 캘린더 사용법

### 팀 캘린더 만들기

1. 그룹웨어 → 캘린더 → 왼쪽 **+** → 이름(예: `영업팀`)
2. 캘린더 이름 옆 메뉴 → **공유** → 직원 추가 → 권한 선택(보기만 / 수정 가능)
3. 다른 직원은 캘린더 → **구독** → 공유한 사람 검색 → 캘린더 선택

기본 설정: 새 개인 캘린더는 동료에게 **일정이 있는 시간만** 보이고 제목·내용은 보이지 않습니다(`SOGoCalendarDefaultRoles`). 회의 시간 잡을 때 빈 시간 확인용입니다.

### 휴대폰·PC 연결

| 기기 | 방법 | 서버 주소 |
|---|---|---|
| 아이폰·아이패드 | 설정 → 캘린더 → 계정 → 계정 추가 → 기타 → **CalDAV 계정 추가** (주소록은 CardDAV) | `webmail.<도메인>` |
| 안드로이드 | 기본 기능 없음 → **DAVx⁵** 앱 설치 → "URL과 사용자 이름으로 로그인" | `https://webmail.<도메인>/SOGo/dav/` |
| 맥 캘린더 | 캘린더 → 계정 추가 → 기타 CalDAV 계정 → 수동 | `https://webmail.<도메인>/SOGo/dav/` |
| 썬더버드 | 새 캘린더 → 네트워크 → 위치 입력 | `https://webmail.<도메인>/SOGo/dav/` |
| 윈도우 아웃룩 | 기본 CalDAV 미지원 → 무료 추가 기능 "Outlook CalDav Synchronizer" 사용 (외부 프로그램, 설치 전 회사 보안 정책 확인) | `https://webmail.<도메인>/SOGo/dav/` |

아이디는 **전체 메일 주소**, 비밀번호는 메일 비밀번호입니다. 아웃룩의 Exchange 방식(ActiveSync)은 켜지 않았습니다.

### 세금계산서 일정 넣기

세금계산서 모듈의 구독 주소([TAX_INVOICE_SETUP.md](TAX_INVOICE_SETUP.md) 4-2)를 그룹웨어에 구독하면 발급 기한·인증서 만료·부가세 신고 기한이 회사 캘린더에 함께 보입니다.

1. 세금계산서 서버에서 구독 주소 만들기: `POST /api/tax/calendar/feeds` (담당자별로 따로 발급 권장)
2. 그룹웨어 → 캘린더 → **웹 캘린더 구독** → `https://<세금계산서 서버>/api/tax/calendar/feed/<토큰>.ics`
3. SOGo 서버가 이 주소를 직접 가져가므로, 세금계산서 서버는 **메일 서버에서 HTTPS로 접속 가능**해야 합니다.

읽기 전용입니다. 일정 완료·변경은 세금계산서 API에서 합니다.

### 일정 알림 메일 (선택)

웹·휴대폰 화면 알림은 따로 설정 없이 동작합니다. **메일로 알림**까지 받으려면:

```bash
./scripts/add_account.sh add calendar-noreply@도메인          # 알림 발송 전용 계정
printf '%s:%s' 'calendar-noreply@도메인' '위에서 정한 비밀번호' > /tmp/smtp.creds
sudo install -m 0600 -o 999 -g 999 /tmp/smtp.creds data/sogo/etc/smtp.creds && rm /tmp/smtp.creds
sed -i 's/^SOGO_EMAIL_ALARMS=.*/SOGO_EMAIL_ALARMS=1/' .env
docker compose up -d sogo
```

## 6. 테스트

| 번호 | 테스트 | 기대 결과 |
|---|---|---|
| 1 | `https://webmail.<도메인>` 에 `info@도메인`으로 로그인 | 한국어 화면, 받은편지함 표시 |
| 2 | 그룹웨어에서 외부 주소로 메일 발송·답장 | 정상 발송, 보낸편지함에 저장 |
| 3 | 웹에서 일정 등록 → 휴대폰 캘린더 확인 | 몇 분 안에 표시 |
| 4 | 휴대폰에서 일정 등록 → 웹 확인 | 표시 |
| 5 | 동료를 참석자로 넣어 회의 생성 | 동료에게 초대 메일, 수락하면 내 일정에 반영 |
| 6 | 팀 캘린더 공유 → 다른 직원 로그인 | 구독 후 보임, 권한대로 수정 가능·불가 |
| 7 | 세금계산서 구독 주소 추가 | 발급 기한 일정 표시 |
| 8 | 비밀번호 5번 틀리기 | 15분 로그인 잠금 |
| 9 | 시험 계정 삭제 (`add_account.sh del`) | 그룹웨어 로그인 불가 |
| 10 | `curl -I https://webmail.<도메인>/.well-known/caldav` | `301` → `/SOGo/dav/` |

## 7. 문제 해결

| 증상 | 확인 순서 |
|---|---|
| 로그인 실패 | ① 아이디가 전체 메일 주소인지 ② `./scripts/sogo_sync_users.sh` ③ `docker compose exec -T sogo-db psql -U sogo -c "select c_uid from sogo_users"` ④ `docker compose logs sogo` |
| 로그인은 되는데 메일이 안 보임 | `docker compose logs sogo` 에서 IMAP 오류 확인 → 메일 서버 실행 여부 → 인증서 이름 `mail.<도메인>` (메일 서버의 네트워크 별칭) |
| 메일 발송 실패 | 587 인증 오류인지 `docker compose logs mailserver` 확인 |
| 휴대폰 연결 실패 | 서버 주소 끝의 `/SOGo/dav/`, 아이디 전체 주소, 테스트 10번 |
| 화면 링크가 `http://` 로 열림 | `sogo/apache-SOGo.conf` 가 컨테이너에 연결됐는지 (`docker compose config` 의 volumes) |
| 느려지거나 "No child available" 로그 | `sogo/sogo.conf.template` 의 `WOWorkersCount` 를 늘리고 `./scripts/sogo_setup.sh && docker compose restart sogo` |
| 시작 시 권한 경고 | `./scripts/sogo_setup.sh` 다시 실행 (`data/sogo` 소유자를 UID 999로 맞춤) |

## 8. 알아 둘 점

1. **설정 변경은 `sogo/sogo.conf.template` 에서** 하고 `./scripts/sogo_setup.sh` 를 실행합니다. `data/sogo/etc/sogo.conf` 를 직접 고치면 다음 실행 때 덮어써집니다.
2. 백업: `backup.sh` 가 그룹웨어 DB(`sogo-*.sql.gz`)도 함께 백업합니다. 복구 연습을 한 번 해 두세요.
3. 업데이트: `.env` 의 `SOGO_VERSION` 을 바꾸기 전에 SOGo 릴리스 노트와 이미지 변경 내역을 확인합니다.
4. 외부 자동 전달은 정보 유출 위험 때문에 꺼 두었습니다(`SOGoForwardEnabled = NO`).
5. 이 구성은 실제 서버에서 아직 실행해 보지 않았습니다. SOGo 소스 코드로 설정 키와 비밀번호 방식을 확인했고, 계정 동기화 스크립트는 PostgreSQL로 시험했습니다. **처음 적용할 때는 6번 테스트를 모두 해 보세요.**
