// DB 준비 한 번에: ① 마이그레이션 ② 앱 전용 계정(sgb_app) ③ (SEED_DEV=1 일 때만) 개발용 데이터·계정
// Docker 의 tools 이미지가 실행합니다. 표 주인 계정 주소(DATABASE_URL)로 실행하세요.
//   필요한 환경 변수: DATABASE_URL, APP_DB_PASSWORD   선택: SEED_DEV=1
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
const url = process.env.DATABASE_URL;
const appPw = process.env.APP_DB_PASSWORD;
if (!url) {
  console.error('DATABASE_URL 이 없습니다');
  process.exit(1);
}
if (!appPw || appPw.length < 12) {
  console.error('APP_DB_PASSWORD(12자 이상)가 필요합니다');
  process.exit(1);
}

// ① 마이그레이션 (적용 안 된 파일만)
execFileSync(process.execPath, [join(here, 'migrate.mjs')], { stdio: 'inherit' });

const c = new pg.Client({ connectionString: url });
await c.connect();
try {
  // ② 앱 전용 계정: psql 변수 자리를 안전하게 따옴표 처리한 값으로 바꿔 실행
  const roleSql = (await readFile(join(here, 'create-app-role.sql'), 'utf8')).replace(":'app_password'", c.escapeLiteral(appPw));
  await c.query(roleSql);
  console.log('앱 전용 계정 sgb_app 준비 완료');

  // ③ 개발용 데이터 (운영 금지)
  if (process.env.SEED_DEV === '1') {
    if (process.env.NODE_ENV === 'production') throw new Error('운영에서는 SEED_DEV 를 쓸 수 없습니다');
    await c.query(await readFile(join(here, 'seed-dev.sql'), 'utf8'));
    // 영역별 개발용 데이터 (있는 것만): 약관, 상품·카테고리
    for (const f of ['seed-terms.sql', 'seed-catalog.sql', 'seed-coway.sql']) {
      const sql = await readFile(join(here, f), 'utf8').catch(() => null);
      if (sql) {
        await c.query(sql);
        console.log(`개발용 데이터: ${f}`);
      }
    }
    // 컨테이너에서 접속하는 주소도 사이트 1로 등록
    await c.query(`INSERT INTO domains (host, tenant_id, status) VALUES ('web', 1, 'ACTIVE') ON CONFLICT (host) DO NOTHING`);
    execFileSync(process.execPath, [join(here, '..', 'apps', 'web', 'scripts', 'seed-dev-users.mjs')], { stdio: 'inherit' });
  }
} finally {
  await c.end();
}
console.log('DB 준비 끝');
