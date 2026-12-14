'use strict';
// migrations/*.sql 을 이름 순서대로 한 번씩만 실행
const fs = require('fs');
const path = require('path');
const { createPool, withTx } = require('../src/db');

async function migrate(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(200) PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const dir = path.join(__dirname, '..', 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const applied = [];
  for (const f of files) {
    const done = await pool.query('SELECT 1 FROM schema_migrations WHERE name = $1', [f]);
    if (done.rowCount) continue;
    await withTx(pool, async (db) => {
      await db.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
    });
    applied.push(f);
  }
  return applied;
}

if (require.main === module) {
  const pool = createPool();
  migrate(pool)
    .then((a) => console.log(a.length ? `적용: ${a.join(', ')}` : '적용할 마이그레이션 없음'))
    .catch((e) => { console.error(e); process.exitCode = 1; })
    .finally(() => pool.end());
}

module.exports = { migrate };
