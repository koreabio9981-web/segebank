#!/bin/bash
# 공통 설정: 모든 배포 스크립트가 이 파일을 불러옴
APP_NAME="segebank"
APP_DIR="/home/ec2-user/segebank"
export PORT="${PORT:-3000}"
export NODE_ENV="production"

# CodeDeploy는 로그인 셸이 아니므로 node/pm2 경로를 직접 잡아 줌
export PATH="/usr/local/bin:/usr/bin:$PATH"
export NVM_DIR="/home/ec2-user/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

# 비밀값(솔라피 키 등)을 SSM Parameter Store의 /segebank/ 경로에서 불러옴
# 예: /segebank/SOLAPI_API_KEY → 환경변수 SOLAPI_API_KEY
# EC2 역할에 ssm:GetParametersByPath, kms:Decrypt 권한이 필요 (docs/KAKAO_ALIMTALK.md 참고)
SSM_PREFIX="${SSM_PREFIX:-/segebank/}"
if command -v aws >/dev/null 2>&1; then
  while IFS=$'\t' read -r name value; do
    [ -n "$name" ] && export "${name#"$SSM_PREFIX"}=$value"
  done < <(aws ssm get-parameters-by-path --path "$SSM_PREFIX" --with-decryption \
             --region "${AWS_REGION:-ap-northeast-2}" \
             --query 'Parameters[].[Name,Value]' --output text 2>/dev/null)
fi
