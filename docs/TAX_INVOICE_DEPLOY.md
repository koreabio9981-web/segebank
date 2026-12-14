# 세금계산서 서버 운영 배포 가이드

> 결론: **EC2 한 대 + 같은 서버의 PostgreSQL + S3 백업**으로 운영합니다.
> 비밀값(DB 비밀번호, 팝빌 키 등)은 **AWS Secrets Manager**(비밀 보관 서비스)에 두고,
> 서버는 **systemd**(리눅스 서비스 관리자)로 자동 시작·재시작합니다.
> 월 10건 규모라면 RDS(관리형 DB)는 비용 대비 이득이 적어 선택 사항으로 둡니다.

## 1. 전체 구조

```
[인터넷] ──HTTPS──▶ Caddy (메일 서버 docker-compose 안) ──▶ 127.0.0.1:3100 taxinvoice (systemd)
                                                                 │
                                         PostgreSQL 16 (같은 EC2) ◀┘
                                                                 │ 매일 03:10 pg_dump
                                                                 ▼
                                                  /opt/taxinvoice/backups + S3
```

| 파일 | 역할 |
|---|---|
| `taxinvoice/deploy/install.sh` | 최초 설치·업데이트 (root 로 1회 실행) |
| `taxinvoice/deploy/load-secrets.js` | Secrets Manager JSON → `/etc/taxinvoice/env` (권한 0640) |
| `taxinvoice/deploy/taxinvoice.service` | 서버 실행. 시작할 때마다 비밀값 갱신 → DB 마이그레이션 → 서버 시작 |
| `taxinvoice/deploy/taxinvoice-backup.{service,timer}` | 매일 03:10(한국 시간) DB 백업 |
| `taxinvoice/deploy/Caddyfile.snippet` | HTTPS 연결 예시 |

## 2. 사전 조건

1. EC2: Amazon Linux 2023 기준 (다른 배포판이면 패키지 이름이 다름)
2. 프로그램 설치 — **패키지 이름은 설치 시점에 `dnf search` 로 확인 필요**
   ```bash
   sudo dnf install -y nodejs20 postgresql16-server postgresql16 awscli-2 git
   # node 명령이 node-20 처럼 다른 이름이면: sudo alternatives --set node /usr/bin/node-20
   sudo postgresql-setup --initdb
   sudo systemctl enable --now postgresql
   ```
3. DB 와 계정 생성 (비밀번호는 영문·숫자 32자 권장)
   ```bash
   sudo -u postgres psql -c "CREATE USER taxinvoice PASSWORD '여기에_비밀번호';"
   sudo -u postgres psql -c "CREATE DATABASE taxinvoice OWNER taxinvoice;"
   ```
   PostgreSQL 이 비밀번호 로그인을 받도록 `/var/lib/pgsql/data/pg_hba.conf` 의 `host ... 127.0.0.1/32` 줄을 `scram-sha-256` 으로 바꾸고 `sudo systemctl restart postgresql`.

## 3. 비밀값 등록 (Secrets Manager)

AWS 콘솔 → Secrets Manager → "다른 유형의 보안 암호" → 키/값. 이름 예: `taxinvoice/prod`

```json
{
  "DATABASE_URL": "postgres://taxinvoice:비밀번호@127.0.0.1:5432/taxinvoice",
  "PORT": "3100",
  "TAXINVOICE_PROVIDER": "popbill",
  "POPBILL_LINK_ID": "팝빌에서 받은 값",
  "POPBILL_SECRET_KEY": "팝빌에서 받은 값",
  "POPBILL_IS_TEST": "false",
  "TAXINVOICE_ADMIN_TOKEN": "32자 이상 무작위 문자열",
  "SMTP_HOST": "mail.example.com",
  "SMTP_PORT": "587",
  "SMTP_USER": "noreply@example.com",
  "SMTP_PASS": "메일 비밀번호",
  "NOTIFY_FROM": "noreply@example.com",
  "NOTIFY_ADMIN_TO": "admin@example.com",
  "BACKUP_S3_BUCKET": "백업 버킷 이름",
  "SOLAPI_API_KEY": "솔라피 키 (문자 알림을 쓸 때만)",
  "SOLAPI_API_SECRET": "솔라피 시크릿",
  "SOLAPI_FROM": "등록한 발신번호",
  "NOTIFY_ADMIN_PHONES": "01012345678"
}
```

규칙: 키는 대문자·숫자·`_` 만, 값에 **작은따옴표(')와 줄바꿈 금지** (어기면 서비스가 시작을 거부하고 이유를 기록합니다).
무작위 문자열 만들기: `openssl rand -hex 24`

## 4. IAM 권한 (EC2 인스턴스 역할에 추가)

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": "secretsmanager:GetSecretValue",
      "Resource": "arn:aws:secretsmanager:ap-northeast-2:계정번호:secret:taxinvoice/prod-*" },
    { "Effect": "Allow", "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::백업버킷/taxinvoice/*" }
  ]
}
```
백업 버킷에는 **버전 관리 + 수명 주기(예: 400일 후 삭제)**를 켜 두세요. 세금계산서 관련 자료는 법정 보관 기간(5년, 국세기본법)이 있으므로 로컬 월간 백업(60개월)과 함께 보관 정책을 세무사와 확인하세요.

## 5. 설치 절차

```bash
git clone <이 저장소> ~/segebank && cd ~/segebank/taxinvoice
sudo ./deploy/install.sh taxinvoice/prod
```
설치 스크립트가 하는 일:
1. `taxinvoice` 시스템 계정 생성 (로그인 불가)
2. 코드를 `/opt/taxinvoice` 로 복사, `npm ci --omit=dev`
3. 비밀값을 한 번 받아 보며 IAM 권한 확인
4. systemd 서비스·백업 타이머 등록 후 시작, `/health` 확인

### HTTPS 연결
`deploy/Caddyfile.snippet` 을 `mailserver/Caddyfile` 끝에 붙이고, `mailserver/docker-compose.yml` 의 caddy 서비스에 아래를 추가한 뒤 `docker compose up -d caddy`:
```yaml
    extra_hosts:
      - "host.docker.internal:host-gateway"
```
DNS 에 `tax.도메인` A 레코드(EC2 고정 IP)를 추가하세요. 보안 그룹에서 3100 포트는 **열지 않습니다**.

## 6. 업데이트 · 되돌리기

| 작업 | 명령 |
|---|---|
| 업데이트 | `git pull && sudo ./deploy/install.sh taxinvoice/prod` |
| 비밀값만 변경 | 콘솔에서 값 수정 → `sudo systemctl restart taxinvoice` |
| 로그 보기 | `journalctl -u taxinvoice -f` |
| 백업 수동 실행 | `sudo systemctl start taxinvoice-backup && journalctl -u taxinvoice-backup -n 50` |
| 다음 백업 시각 | `systemctl list-timers taxinvoice-backup` |
| 되돌리기 | `git checkout <이전 커밋> && sudo ./deploy/install.sh taxinvoice/prod` |

> 주의: DB 마이그레이션은 앞으로만 진행됩니다. 마이그레이션이 포함된 업데이트를 되돌릴 때는 **먼저 백업**하고 `scripts/restore_db.sh` 로 별도 DB 에 복원해 확인하세요.

## 7. 발생할 수 있는 문제

| 증상 | 확인 순서 |
|---|---|
| 서비스 시작 실패 | `journalctl -u taxinvoice -n 100` → ① 비밀값 받기 실패(IAM·이름) ② 마이그레이션 실패(DB 접속) ③ 서버 오류 |
| `AccessDeniedException` | 인스턴스 역할 정책의 Resource ARN, 리전 확인 |
| `password authentication failed` | DATABASE_URL 비밀번호, pg_hba.conf 의 scram-sha-256 설정 |
| 502 (Caddy) | `curl 127.0.0.1:3100/health`, caddy 의 extra_hosts 설정 |
| 백업 S3 업로드 실패 | `s3:PutObject` 권한, BACKUP_S3_BUCKET 값 |
| 알림 메일 미발송 | SMTP_* 값, 메일 서버 587 포트, `notification_log` 테이블의 error 열 |

## 8. 현장 체크리스트

- [ ] `systemctl is-active taxinvoice` → active
- [ ] `curl https://tax.도메인/health` → `{"ok":true}`
- [ ] 서버 재부팅 후 자동 시작 확인
- [ ] `ls -l /etc/taxinvoice/env` → `-rw-r----- root taxinvoice`
- [ ] 백업 수동 1회 실행 → `backups/daily/` 와 S3 에 파일 생김
- [ ] 백업 파일로 빈 DB 복원 시험 (`scripts/restore_db.sh`)
- [ ] 보안 그룹에 3100, 5432 포트가 열려 있지 않음
- [ ] `TAXINVOICE_PROVIDER=popbill`, `POPBILL_IS_TEST=false` 는 **팝빌 테스트 완료 후**에만

## 9. 검증 범위 (정직하게)

- 시험 완료: 비밀값 변환(특수문자·`$`·백틱이 글자 그대로 유지, 잘못된 키·작은따옴표·JSON 아님·DATABASE_URL 없음 → 거부), 서비스 파일 문법(`systemd-analyze verify`), 설치 스크립트 문법.
- **실제 EC2 에서 설치·재부팅·HTTPS 는 아직 시험하지 못했습니다.** 위 체크리스트로 첫 설치 때 확인해 주세요.
- 기존 CodePipeline/CodeDeploy 는 다른 앱(CodeCommit)용이라 이 서버는 별도 설치 스크립트로 배포합니다. 자동 배포가 필요하면 백로그 항목으로 추가하세요.
