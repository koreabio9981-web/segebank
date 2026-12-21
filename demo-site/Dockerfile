# 소개뱅크 데모 사이트 — 정적 웹 서버(nginx) 컨테이너
FROM nginx:1.27-alpine

# 기본 설정을 소개뱅크용 설정으로 교체
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/sogaebank.conf

# 데모 파일 복사 (.dockerignore 에 적힌 파일은 빠짐)
COPY --chown=nginx:nginx . /usr/share/nginx/html
RUN rm -f /usr/share/nginx/html/nginx.conf

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
