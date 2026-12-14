#!/bin/bash
# 세금계산서 DB 백업
#   매일: backups/daily/  (기본 35일 보관)
#   매월 1일: backups/monthly/ 에도 복사 (기본 60개월 = 5년 보관, 세금계산서 보관 의무 대비)
#   BACKUP_S3_BUCKET 이 있으면 S3 에도 업로드
# 등록 예: crontab -e →  10 3 * * * cd /opt/taxinvoice && ./scripts/backup_db.sh >> backups/backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && { set -a; . ./.env; set +a; }
: "${DATABASE_URL:?DATABASE_URL 이 없습니다}"

OUT="${BACKUP_DIR:-backups}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-35}"
KEEP_MONTHS="${BACKUP_KEEP_MONTHS:-60}"
PG_DUMP="${PG_DUMP:-pg_dump}"     # DB 서버보다 낮은 버전이면 실패하므로 같은 버전 이상 사용
STAMP="$(TZ=Asia/Seoul date +%Y%m%d-%H%M)"
umask 077
mkdir -p "$OUT/daily" "$OUT/monthly"

. scripts/pg_env.sh "$DATABASE_URL"
FILE="$OUT/daily/taxinvoice-$STAMP.dump"
trap 'rm -f "$FILE.part"' EXIT   # 실패하면 만들다 만 파일 삭제
# -Fc: 압축된 사용자 지정 형식(표 단위 복원 가능), 소유자·권한은 빼서 다른 계정으로도 복원 가능
$PG_DUMP -Fc --no-owner --no-privileges -f "$FILE.part"
mv "$FILE.part" "$FILE"
(cd "$(dirname "$FILE")" && sha256sum "$(basename "$FILE")" > "$(basename "$FILE").sha256")
echo "[$STAMP] 백업 완료: $FILE ($(du -h "$FILE" | cut -f1))"

if [ "$(TZ=Asia/Seoul date +%d)" = "01" ]; then
  cp -p "$FILE" "$FILE.sha256" "$OUT/monthly/"
  echo "[$STAMP] 월간 보관본 복사"
fi

if [ -n "${BACKUP_S3_BUCKET:-}" ]; then
  aws s3 cp "$FILE" "s3://$BACKUP_S3_BUCKET/taxinvoice/daily/" --only-show-errors
  aws s3 cp "$FILE.sha256" "s3://$BACKUP_S3_BUCKET/taxinvoice/daily/" --only-show-errors
  echo "[$STAMP] S3 업로드 완료"
fi

find "$OUT/daily" -name 'taxinvoice-*.dump*' -mtime +"$KEEP_DAYS" -delete
find "$OUT/monthly" -name 'taxinvoice-*.dump*' -mtime +"$((KEEP_MONTHS * 31))" -delete
