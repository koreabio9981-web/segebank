#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
docker version >/dev/null 2>&1 || { echo "[오류] Docker 가 실행 중이 아닙니다. Docker Desktop(맥) 또는 docker 서비스(리눅스)를 먼저 켜 주세요."; exit 1; }
[ -f .env ] || cp .env.example .env
echo "소개뱅크 공유 데모를 시작합니다. 처음에는 3~5분 걸릴 수 있습니다..."
docker compose up -d --build
echo "완료: http://localhost:${PORT:-8080}"
command -v open >/dev/null && open "http://localhost:8080" || true
