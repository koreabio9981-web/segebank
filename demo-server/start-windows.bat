@echo off
chcp 65001 >nul
cd /d "%~dp0"
docker version >nul 2>&1 || (echo [오류] Docker Desktop 이 실행 중이 아닙니다. Docker Desktop 을 먼저 켜 주세요. & pause & exit /b 1)
if not exist .env copy .env.example .env >nul
echo 소개뱅크 공유 데모를 시작합니다. 처음에는 3~5분 걸릴 수 있습니다...
docker compose up -d --build || (echo [오류] 시작하지 못했습니다. 위 메시지를 확인하세요. & pause & exit /b 1)
echo.
echo 완료: http://localhost:8080
start "" http://localhost:8080
pause
