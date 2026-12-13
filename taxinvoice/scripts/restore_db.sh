#!/bin/bash
# 세금계산서 DB 복원
# 사용법: ./scripts/restore_db.sh <백업파일.dump> <복원할 DB 주소>
#  - 안전을 위해 '비어 있는 DB' 에만 복원합니다. 운영 DB(DATABASE_URL)에는 복원하지 않습니다.
#  - 복원 연습: 빈 DB 를 만들어 복원 → 표별 건수를 확인 → 연습용 DB 삭제
set -euo pipefail
cd "$(dirname "$0")/.."
FILE="${1:?백업 파일을 지정하세요}"
TARGET="${2:?복원할 DB 주소를 지정하세요 (postgres://...)}"
PG_RESTORE="${PG_RESTORE:-pg_restore}"
[ -f "$FILE" ] || { echo "파일이 없습니다: $FILE" >&2; exit 1; }

# 같은 DB 인지는 주소 글자가 아니라 서버·포트·DB 이름으로 비교
db_id() { node -e 'const u=new URL(process.argv[1]);console.log(`${u.hostname.toLowerCase()}:${u.port||5432}/${decodeURIComponent(u.pathname.slice(1))}`)' "$1"; }
if [ -f .env ]; then
  PROD_URL="$(set -a; . ./.env >/dev/null 2>&1 || exit 1; echo "${DATABASE_URL:-}")" \
    || { echo ".env 를 읽지 못했습니다. 운영 DB 확인이 불가능해 중단합니다." >&2; exit 1; }
  if [ -n "$PROD_URL" ] && [ "$(db_id "$PROD_URL")" = "$(db_id "$TARGET")" ]; then
    echo "운영 DB(DATABASE_URL)에는 복원하지 않습니다. 빈 DB 에 복원한 뒤 확인하고 교체하세요." >&2
    exit 1
  fi
fi

if [ -f "$FILE.sha256" ]; then
  (cd "$(dirname "$FILE")" && sha256sum -c --quiet "$(basename "$FILE").sha256") \
    || { echo "백업 파일이 손상되었습니다(체크섬 불일치)." >&2; exit 1; }
  echo "체크섬 확인: 정상"
fi

. scripts/pg_env.sh "$TARGET"
TABLES="$(psql -XAtc "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")"
[ "$TABLES" = "0" ] || { echo "복원할 DB 가 비어 있지 않습니다(표 ${TABLES}개). 새 DB 를 만들어 지정하세요." >&2; exit 1; }

$PG_RESTORE --no-owner --no-privileges --exit-on-error -d "$PGDATABASE" "$FILE"
echo "복원 완료. 표별 건수:"
psql -XAt -F ' : ' -c "
  SELECT 'issuers', count(*) FROM issuers UNION ALL
  SELECT 'tax_invoices', count(*) FROM tax_invoices UNION ALL
  SELECT 'tax_invoice_items', count(*) FROM tax_invoice_items UNION ALL
  SELECT 'tax_invoice_events', count(*) FROM tax_invoice_events UNION ALL
  SELECT 'schema_migrations', count(*) FROM schema_migrations"
