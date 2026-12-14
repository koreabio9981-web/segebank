#!/bin/bash
# 메일 계정 목록 → SOGo 로그인 표(sogo_users) 동기화
# 메일 계정을 추가·삭제하거나 비밀번호를 바꾸면 add_account.sh 가 자동으로 실행합니다.
# 사용법:
#   ./scripts/sogo_sync_users.sh                       동기화
#   ./scripts/sogo_sync_users.sh name cs@example.com "고객지원팀"   그룹웨어에 표시할 이름 지정
. "$(dirname "$0")/common.sh"
cd "$MAIL_DIR"

# 시험할 때는 SOGO_PSQL / SOGO_ACCOUNTS_CMD 로 바꿔 끼울 수 있음
PSQL="${SOGO_PSQL:-docker compose exec -T sogo-db psql -U sogo -d sogo -q -v ON_ERROR_STOP=1}"
ACCOUNTS_CMD="${SOGO_ACCOUNTS_CMD:-docker exec mailserver cat /tmp/docker-mailserver/postfix-accounts.cf}"

SCHEMA="CREATE TABLE IF NOT EXISTS sogo_users (
  c_uid      VARCHAR(255) PRIMARY KEY,   -- 로그인 아이디 = 메일 주소
  c_name     VARCHAR(255) NOT NULL UNIQUE,
  c_password VARCHAR(255) NOT NULL,      -- 메일 서버와 같은 해시({SHA512-CRYPT}...)
  c_cn       VARCHAR(255),               -- 화면에 표시할 이름
  mail       VARCHAR(255) NOT NULL);"

if [ "${1:-}" = "name" ]; then
  uid="${2:?메일 주소}"; cn="${3:?표시 이름}"
  # psql 변수(:'x')로 넘겨 따옴표·특수문자가 SQL 로 해석되지 않게 함
  out=$($PSQL -At -v uid="$uid" -v cn="$cn" <<'SQL'
UPDATE sogo_users SET c_cn = :'cn' WHERE c_uid = :'uid' RETURNING c_uid;
SQL
)
  [ -n "$out" ] && ok "$uid 표시 이름: $cn" || die "$uid 는 SOGo 계정 목록에 없습니다. 먼저 동기화하세요."
  exit 0
fi

values=""; count=0; skipped=0
while IFS='|' read -r email hash _rest; do
  [ -z "$email" ] && continue
  # 메일 주소와 해시에 SQL 에 쓰일 수 없는 문자가 있으면 건너뜀(따옴표 등)
  if [[ ! "$email" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+$ ]] || [[ ! "$hash" =~ ^\{[A-Z0-9-]+\}[A-Za-z0-9./\$=+]+$ ]]; then
    warn "형식이 달라 건너뜀: ${email:-'(빈 줄)'}"; skipped=$((skipped + 1)); continue
  fi
  local_part="${email%@*}"
  values+="${values:+,}('$email','$email','$hash','$local_part','$email')"
  count=$((count + 1))
done < <($ACCOUNTS_CMD 2>/dev/null | tr -d '\r')

# 목록을 못 읽었을 때 모든 직원이 지워지는 사고를 막음
[ "$count" -gt 0 ] || die "메일 계정을 하나도 읽지 못했습니다. 메일 서버가 실행 중인지 확인하세요. (변경 없음)"

$PSQL <<SQL
SET client_min_messages = warning;
BEGIN;
$SCHEMA
CREATE TEMP TABLE incoming (LIKE sogo_users) ON COMMIT DROP;
INSERT INTO incoming VALUES $values;
-- 새 계정 추가, 비밀번호 바뀐 계정 갱신 (표시 이름 c_cn 은 관리자가 정한 값 유지)
INSERT INTO sogo_users SELECT * FROM incoming
  ON CONFLICT (c_uid) DO UPDATE SET c_password = EXCLUDED.c_password, mail = EXCLUDED.mail
  WHERE sogo_users.c_password IS DISTINCT FROM EXCLUDED.c_password;
-- 메일 서버에서 삭제된 계정은 그룹웨어 로그인도 막음 (일정·주소록 데이터는 남음)
DELETE FROM sogo_users WHERE c_uid NOT IN (SELECT c_uid FROM incoming);
COMMIT;
SQL
msg="SOGo 계정 동기화: ${count}개"
[ "$skipped" -gt 0 ] && msg+=" (건너뜀 ${skipped}개)"
ok "$msg"
