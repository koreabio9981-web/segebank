// 로컬 개발용 계정 만들기 (운영 DB 에서 실행 금지). 표 주인 계정 주소로 실행:
//   DATABASE_URL=postgres://sogaebank:dev-only-password@localhost:5432/sogaebank pnpm --filter web seed:users
import { hash } from '@node-rs/argon2';
import pg from 'pg';

if (process.env.NODE_ENV === 'production') {
  console.error('운영에서는 실행할 수 없습니다');
  process.exit(1);
}
const users = [
  { login: 'kim01', name: '김민수', roles: ['member', 'distributor'], pw: 'Sogae2026ok', distributorNo: 'D-000001' },
  { login: 'lee01', name: '이수진', roles: ['member'], pw: 'Sogae2026ok' },
  { login: 'admin01', name: '관리자', roles: ['member', 'admin'], pw: 'Admin2026ok' },
  { login: 'admin02', name: '관리자2', roles: ['member', 'admin'], pw: 'Admin2026ok' },
];
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
for (const u of users) {
  await c.query(
    `INSERT INTO users (tenant_id, login_id, password_hash, name, roles) VALUES (1, $1, $2, $3, $4)
     ON CONFLICT (tenant_id, login_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, status = 'ACTIVE', failed_logins = 0`,
    [u.login, await hash(u.pw), u.name, u.roles],
  );
  // 회원 행(members): 추천인 지정·오피스 화면에 필요. 판매원이면 등록번호도 넣음
  await c.query(
    `INSERT INTO members (user_id, tenant_id, distributor_no, registered_at, referrer_path)
     SELECT id, 1, $2::varchar, CASE WHEN $2::varchar IS NULL THEN NULL ELSE now() END, id::text::ltree
       FROM users WHERE tenant_id = 1 AND login_id = $1
     ON CONFLICT (user_id) DO NOTHING`,
    [u.login, u.distributorNo ?? null],
  );
  console.log(`${u.login} / ${u.pw}  (${u.roles.join(', ')})`);
}
await c.end();
