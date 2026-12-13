#!/bin/bash
# SOGo(그룹웨어) 설정 파일 만들기: sogo/sogo.conf.template + .env → data/sogo/etc/sogo.conf
# 02_start.sh 가 자동으로 실행합니다. sogo.conf.template 을 고친 뒤에도 실행하세요.
# 사용법: ./scripts/sogo_setup.sh   (그 다음 docker compose restart sogo)
. "$(dirname "$0")/common.sh"
load_env
cd "$MAIL_DIR"

[[ "${SOGO_DB_PASSWORD:-}" =~ ^[A-Za-z0-9]{24,}$ ]] \
  || die "SOGO_DB_PASSWORD 는 영문·숫자 24자 이상이어야 합니다. 예: openssl rand -hex 24"
[[ "$DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]] || die "DOMAIN 형식이 올바르지 않습니다: $DOMAIN"

# 컨테이너 안의 SOGo 는 UID 999 로 실행되므로 폴더 소유자를 맞춤
as_root() { if [ "$(id -u)" -eq 0 ]; then "$@"; else sudo "$@"; fi; }

as_root mkdir -p data/sogo/etc data/sogo/lib/sogo
TMP="$(mktemp)"
sed -e "s/__SOGO_DB_PASSWORD__/$SOGO_DB_PASSWORD/g" -e "s/__DOMAIN__/$DOMAIN/g" sogo/sogo.conf.template > "$TMP"
grep -q "__[A-Z_]*__" "$TMP" && { rm -f "$TMP"; die "sogo.conf 에 채워지지 않은 값이 있습니다."; }
as_root install -m 0640 -o 999 -g 999 "$TMP" data/sogo/etc/sogo.conf
rm -f "$TMP"
as_root chown -R 999:999 data/sogo
ok "data/sogo/etc/sogo.conf 생성 (DB 비밀번호 포함, 권한 0640)"
