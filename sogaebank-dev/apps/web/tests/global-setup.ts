// 테스트 DB 를 매번 새로 만듭니다: 마이그레이션 → 앱 전용 계정(RLS 적용) → 기본 데이터
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = fileURLToPath(new URL('../../../', import.meta.url));

export default async function setup() {
  const owner = process.env.TEST_OWNER_URL;
  if (!owner) throw new Error('TEST_OWNER_URL 이 필요합니다. 예: postgres://sogaebank:dev-only-password@localhost:5432/sogaebank');
  const base = new URL(owner);
  const admin = new pg.Client({ connectionString: owner });
  await admin.connect();
  await admin.query('DROP DATABASE IF EXISTS sgb_test WITH (FORCE)');
  await admin.query('CREATE DATABASE sgb_test');
  await admin.end();

  const testOwner = new URL(owner);
  testOwner.pathname = '/sgb_test';
  execFileSync(process.execPath, [`${root}scripts/migrate.mjs`], { env: { ...process.env, DATABASE_URL: testOwner.href }, stdio: 'pipe' });

  const c = new pg.Client({ connectionString: testOwner.href });
  await c.connect();
  const role = readFileSync(`${root}scripts/create-app-role.sql`, 'utf8').replace(":'app_password'", "'test-app-pw'");
  await c.query(role);
  await c.query(readFileSync(`${root}scripts/seed-dev.sql`, 'utf8'));
  await c.query(`INSERT INTO tenants (id, name) VALUES (2, '다른 사이트') ON CONFLICT DO NOTHING;
                 INSERT INTO domains (host, tenant_id, status) VALUES ('other.test', 2, 'ACTIVE') ON CONFLICT DO NOTHING;
                 SELECT setval(pg_get_serial_sequence('tenants','id'), 2);`);
  await c.end();

  const app = new URL(testOwner.href);
  app.username = 'sgb_app';
  app.password = 'test-app-pw';
  process.env.TEST_APP_URL = app.href;
  process.env.TEST_DB_OWNER_URL = testOwner.href;
  void base;
}
