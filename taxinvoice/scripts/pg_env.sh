#!/bin/bash
# DATABASE_URL 형식(postgres://user:pass@host:port/db)을 PG* 환경변수로 바꿈
# 비밀번호가 명령줄(ps 목록)에 보이지 않게 PGPASSWORD 로 넘김
# 사용: . scripts/pg_env.sh "$DATABASE_URL"
_url="${1:?DB 주소가 필요합니다}"
eval "$(node -e '
const u = new URL(process.argv[1]);
if (!/^postgres(ql)?:$/.test(u.protocol)) { console.error("postgres:// 주소가 아닙니다"); process.exit(1); }
const q = (s) => "\x27" + String(s).replace(/\x27/g, "\x27\\\x27\x27") + "\x27";
console.log([
  "export PGHOST=" + q(u.hostname || "localhost"),
  "export PGPORT=" + q(u.port || "5432"),
  "export PGUSER=" + q(decodeURIComponent(u.username)),
  "export PGPASSWORD=" + q(decodeURIComponent(u.password)),
  "export PGDATABASE=" + q(decodeURIComponent(u.pathname.slice(1))),
].join("\n"));
' "$_url")" || { echo "DB 주소를 해석하지 못했습니다." >&2; exit 1; }
unset _url
