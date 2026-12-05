@echo off
chcp 65001 >nul
cd /d "%~dp0"
docker compose down
echo 껐습니다. 데이터는 남아 있습니다. (모두 지우려면: docker compose down -v)
pause
