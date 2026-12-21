# 소개뱅크 공유 데모 서버 — 빌드 위치(context)는 저장소 맨 위 폴더입니다 (docker-compose.yml 참고)
FROM node:20-alpine
ENV NODE_ENV=production PORT=8080 PUBLIC_DIR=/app/public
WORKDIR /app
COPY demo-server/package.json demo-server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY demo-server/server.mjs demo-server/merge.mjs ./
COPY demo-site/ ./public/
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server.mjs"]
