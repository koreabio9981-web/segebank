// DB 마이그레이션: db/*.sql 을 번호 순서로, 아직 적용 안 된 것만 적용합니다.
// 사용: DATABASE_URL=... node scripts/migrate.mjs   (표 주인 계정으로 실행)
import { readdir, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'db');
const url = process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL 이 없습니다');
  process.exit(1);
}

const c = new pg.Client({ connectionString: url });
await c.connect();
try {
  await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  const done = new Set((await c.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
  const files = (await readdir(dir)).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  let n = 0;
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = await readFile(join(dir, f), 'utf8');
    await c.query('BEGIN');
    try {
      await c.query(sql);
      await c.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
      await c.query('COMMIT');
      console.log(`적용: ${f}`);
      n++;
    } catch (e) {
      await c.query('ROLLBACK');
      console.error(`실패: ${f}\n${e.message}`);
      process.exit(1);
    }
  }
  console.log(n ? `${n}개 적용 완료` : '새로 적용할 파일 없음');
} finally {
  await c.end();
}
