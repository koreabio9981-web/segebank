#!/usr/bin/env bash
# 세금계산서 서버 설치/업데이트 (EC2, Amazon Linux 2023 기준, root 로 실행)
# 사용: sudo ./deploy/install.sh <Secrets Manager 비밀 이름>   예) taxinvoice/prod
# 다시 실행하면 코드만 갱신하고 서비스를 재시작합니다 (DB 마이그레이션은 시작 시 자동).
set -euo pipefail

SECRET_ID="${1:-}"
APP=/opt/taxinvoice
SRC="$(cd "$(dirname "$0")/.." && pwd)"

[ "$(id -u)" -eq 0 ] || { echo "root 로 실행하세요 (sudo)"; exit 1; }
[[ "$SECRET_ID" =~ ^[A-Za-z0-9/_+=.@-]+$ ]] || { echo "사용법: $0 <비밀 이름>"; exit 1; }
for c in node npm pg_dump aws; do
  command -v "$c" >/dev/null || { echo "필요한 프로그램이 없습니다: $c"; exit 1; }
done
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 20 ] || { echo "Node.js 20 이상이 필요합니다 (현재 $NODE_MAJOR)"; exit 1; }
[ "$(command -v node)" = /usr/bin/node ] || echo "주의: node 가 /usr/bin/node 가 아닙니다. 서비스 파일 경로를 고치세요."

# 1) 실행 계정 (로그인 불가)
id taxinvoice >/dev/null 2>&1 || useradd --system --home-dir "$APP" --shell /sbin/nologin taxinvoice

# 2) 코드 복사 (.env, node_modules, backups 는 덮어쓰지 않음)
mkdir -p "$APP/backups"
tar -C "$SRC" --exclude=./node_modules --exclude=./.env --exclude=./backups -cf - . | tar -C "$APP" -xf -
(cd "$APP" && npm ci --omit=dev --no-audit --no-fund)
chown -R root:root "$APP"
chown taxinvoice:taxinvoice "$APP/backups"
chmod 0750 "$APP/backups"

# 3) 비밀 이름 저장 + 첫 비밀값 받아 보기 (IAM 권한 확인)
install -d -m 0750 -o root -g taxinvoice /etc/taxinvoice
printf "TAXINVOICE_SECRET_ID=%s\n" "$SECRET_ID" > /etc/taxinvoice/secret-id
chmod 0644 /etc/taxinvoice/secret-id
node "$APP/deploy/load-secrets.js" "$SECRET_ID" /etc/taxinvoice/env
chown root:taxinvoice /etc/taxinvoice/env && chmod 0640 /etc/taxinvoice/env

# 4) systemd 등록
install -m 0644 "$APP/deploy/taxinvoice.service" /etc/systemd/system/
install -m 0644 "$APP/deploy/taxinvoice-backup.service" /etc/systemd/system/
install -m 0644 "$APP/deploy/taxinvoice-backup.timer" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now taxinvoice-backup.timer
systemctl enable taxinvoice
systemctl restart taxinvoice

sleep 3
systemctl --no-pager --lines=15 status taxinvoice || true
PORT="$(grep -E "^PORT=" /etc/taxinvoice/env | cut -d"'" -f2)"
curl -fsS "http://127.0.0.1:${PORT:-3100}/health" && echo || echo "헬스체크 실패: journalctl -u taxinvoice -n 100 확인"
