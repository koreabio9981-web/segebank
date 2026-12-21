# 소개뱅크 웹 서버 이미지 (Next.js standalone) + DB 준비용 도구 이미지
# 빌드: docker build -t sogaebank-web .            (웹)
#       docker build -t sogaebank-tools --target tools .   (마이그레이션·계정 준비)
# 회사망처럼 HTTPS 를 검사하는 프록시 뒤라면 그 인증서를 넘깁니다(선택, 이미지에 남지 않음):
#       docker build --secret id=extra_ca,src=/경로/ca.crt ...

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo
# pnpm 을 미리 받아 둠 (package.json 의 packageManager 버전)
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; \
    corepack prepare pnpm@10.28.0 --activate

# ---- 의존성 (package.json·lock 이 바뀔 때만 다시 받음) ----
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/bonus-engine/package.json packages/bonus-engine/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; \
    pnpm install --frozen-lockfile

# ---- 빌드 ----
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/web apps/web
RUN pnpm --filter web build

# ---- DB 준비 도구: 마이그레이션 + 앱 전용 계정 + (선택) 개발용 데이터 ----
# 필요한 패키지(pg, argon2)만 따로 받아 이미지를 작게 유지합니다 (버전은 apps/web/package.json 과 같게)
FROM node:22-bookworm-slim AS tools-deps
WORKDIR /repo
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; \
    npm install --no-save --no-package-lock --no-audit --no-fund pg@8.23.1 @node-rs/argon2@2.2.2

FROM node:22-bookworm-slim AS tools
WORKDIR /repo
COPY --from=tools-deps /repo/node_modules node_modules
COPY db db
COPY scripts scripts
COPY apps/web/scripts apps/web/scripts
USER node
CMD ["node", "scripts/db-setup.mjs"]

# ---- 운영 이미지: 빌드 결과만, root 아닌 계정으로 실행 ----
FROM node:22-bookworm-slim AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health',{headers:{host:'localhost'}}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]
