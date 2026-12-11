// 아이디 찾기 · 비밀번호 재설정 · 로그인 후 돌아가기 · 로그인 상태 유지 (ACC-2): 실제 DB 로 확인합니다
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { hash } from '@node-rs/argon2';
import { POST as phoneSend } from '../app/api/auth/phone/send/route';
import { POST as phoneVerify } from '../app/api/auth/phone/verify/route';
import { POST as phoneLogin } from '../app/api/auth/login/phone/route';
import { POST as findId } from '../app/api/auth/find-id/route';
import { POST as resetStart } from '../app/api/auth/password/reset/start/route';
import { POST as reset } from '../app/api/auth/password/reset/route';
import { POST as login } from '../app/api/auth/login/route';
import { GET as me } from '../app/api/me/route';
import { sha256 } from '@/lib/crypto';
import { fakeCiDi } from '@/integrations/fake/identity';
import { maskFoundId, safeReturnUrl } from '@/modules/member/rules';
import { RESET_FAIL_PER_HOUR } from '@/modules/auth/recovery';
import { cookieOf, json, makeUser, owner, req } from './helpers';

let db: pg.Pool;
beforeAll(() => {
  db = owner();
});
afterAll(async () => {
  await db.end();
});

let seq = 0;
const uniq = () => `${Date.now().toString(36).slice(-5)}${seq++}`;
const phoneNo = () => `010${String(Math.floor(Math.random() * 1e4)).padStart(4, '0')}${String(seq++ % 1e4).padStart(4, '0')}`;
type Person = { name: string; birth: string; phone: string };
const person = (): Person => ({ name: `홍길${uniq()}`, birth: '19900101', phone: phoneNo() });
const phoneHash = (phone: string, tenantId = 1) => sha256(`idv|${tenantId}|${phone}`);

/** 본인인증 정보(CI)가 있는 회원 (표 주인 계정으로 직접 넣음) */
async function member(p: Person, opt: { loginId?: string | null; password?: string; roles?: string[]; status?: string } = {}) {
  const loginId = opt.loginId === undefined ? `rc${uniq()}` : opt.loginId;
  const password = opt.password ?? 'Before123ok';
  const { ci, di } = fakeCiDi(p.name, p.phone);
  const { rows } = await db.query(
    `INSERT INTO users (tenant_id, login_id, password_hash, member_type, name, phone, birth, ci, di, roles, status)
     VALUES (1, $1, $2, $3, $4, $5, '1990-01-01', $6, $7, $8, $9) RETURNING id, created_at`,
    [
      loginId,
      loginId ? await hash(password) : null,
      loginId ? 'GENERAL' : 'CONSUMER',
      p.name,
      p.phone,
      ci,
      di,
      opt.roles ?? ['member'],
      opt.status ?? 'ACTIVE',
    ],
  );
  return { id: Number(rows[0].id), loginId, password, createdAt: rows[0].created_at as Date };
}

/** 찾기용 본인인증(purpose=recovery)을 마치고 임시 세션 쿠키를 돌려줌. 같은 번호를 여러 번 쓰도록 30초 간격 기록은 지움 */
async function verifyRecovery(p: Person) {
  await db.query(`DELETE FROM identity_attempts WHERE phone_hash = $1 AND kind = 'SEND'`, [phoneHash(p.phone)]);
  const s = await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'recovery', ...p } }));
  expect(s.status).toBe(200);
  const draft = cookieOf(s)!;
  expect(draft).toMatch(/^sgb_signup=/);
  const v = await phoneVerify(req('/api/auth/phone/verify', { body: { code: '123456' }, cookie: draft }));
  expect(v.status).toBe(200);
  return draft;
}

const doLogin = (loginId: string, password: string, remember?: boolean) =>
  login(req('/api/auth/login', { body: { loginId, password, ...(remember === undefined ? {} : { remember }) } }));

async function getToken(p: Person, loginId: string) {
  const draft = await verifyRecovery(p);
  const r = await resetStart(req('/api/auth/password/reset/start', { body: { loginId }, cookie: draft }));
  expect(r.status).toBe(200);
  return (await json(r)).data.resetToken as string;
}

describe('아이디 찾기 (ACC-02)', () => {
  it('본인인증 → 가린 아이디 + 가입일, 인증 결과는 한 번만 씀', async () => {
    const p = person();
    const u = await member(p, { loginId: `kim${uniq()}` });
    const draft = await verifyRecovery(p);
    const res = await findId(req('/api/auth/find-id', { body: {}, cookie: draft }));
    expect(res.status).toBe(200);
    const d = (await json(res)).data;
    const kst = new Date(new Date(u.createdAt).getTime() + 9 * 3600_000).toISOString().slice(0, 10);
    expect(d).toEqual({ memberType: 'GENERAL', loginId: maskFoundId(u.loginId!), joinedAt: kst });
    expect(d.loginId).not.toBe(u.loginId);
    expect(d.loginId.startsWith(u.loginId!.slice(0, 2))).toBe(true);
    expect(JSON.stringify(d)).not.toContain(p.phone);
    // 같은 인증 결과로 다시 찾을 수 없음
    const again = await findId(req('/api/auth/find-id', { body: {}, cookie: draft }));
    expect((await json(again)).error.code).toBe('IDENTITY_REQUIRED');
  });

  it('가입 정보가 없으면 "가입 정보를 찾을 수 없습니다", 인증 없이 부르면 거부', async () => {
    const draft = await verifyRecovery(person());
    const res = await findId(req('/api/auth/find-id', { body: {}, cookie: draft }));
    expect(res.status).toBe(404);
    expect((await json(res)).error).toEqual({ code: 'NOT_FOUND', message: '가입 정보를 찾을 수 없습니다' });
    const none = await findId(req('/api/auth/find-id', { body: {} }));
    expect(none.status).toBe(409);
    expect((await json(none)).error.code).toBe('IDENTITY_REQUIRED');
  });

  it('간편 가입 회원은 아이디 대신 휴대폰 로그인 안내', async () => {
    const p = person();
    await member(p, { loginId: null });
    const draft = await verifyRecovery(p);
    const d = (await json(await findId(req('/api/auth/find-id', { body: {}, cookie: draft })))).data;
    expect(d).toMatchObject({ memberType: 'CONSUMER', loginId: null });
  });

  it('찾기용 본인인증으로 휴대폰 로그인은 안 됨', async () => {
    const p = person();
    await member(p);
    const draft = await verifyRecovery(p);
    const r = await phoneLogin(req('/api/auth/login/phone', { body: {}, cookie: draft }));
    expect(r.status).toBe(409);
    expect(r.headers.get('set-cookie') ?? '').not.toContain('sgb_sid=');
  });

  it('아이디 가림 규칙: kim001 → ki***1', () => {
    expect(maskFoundId('kim001')).toBe('ki***1');
    expect(maskFoundId('kim01')).toBe('ki**1');
    expect(maskFoundId('abcd')).toBe('ab*d');
    expect(maskFoundId('kim')).toBe('k*m');
  });
});

describe('비밀번호 재설정 (ACC-02)', () => {
  it('아이디가 없든 휴대폰이 다르든 같은 응답 (계정 존재 여부 노출 없음)', async () => {
    const owner1 = person();
    const u = await member(owner1);
    const stranger = person();

    const d1 = await verifyRecovery(stranger);
    const noId = await resetStart(req('/api/auth/password/reset/start', { body: { loginId: `nobody${uniq()}` }, cookie: d1 }));
    const d2 = await verifyRecovery(stranger);
    const wrongPhone = await resetStart(req('/api/auth/password/reset/start', { body: { loginId: u.loginId }, cookie: d2 }));
    // 간편 가입(비밀번호 없음)·정지 계정도 같은 응답
    const susp = person();
    const s = await member(susp, { status: 'SUSPENDED' });
    const d3 = await verifyRecovery(susp);
    const suspended = await resetStart(req('/api/auth/password/reset/start', { body: { loginId: s.loginId }, cookie: d3 }));

    expect(noId.status).toBe(400);
    expect(wrongPhone.status).toBe(noId.status);
    expect(suspended.status).toBe(noId.status);
    const [a, b, c] = [await noId.text(), await wrongPhone.text(), await suspended.text()];
    expect(b).toBe(a);
    expect(c).toBe(a);
    expect(JSON.parse(a).error.code).toBe('RESET_MISMATCH');
    expect(await db.query('SELECT 1 FROM password_resets WHERE user_id = ANY($1)', [[u.id, s.id]])).toMatchObject({ rowCount: 0 });

    // 인증 결과는 한 번만 씀: 같은 인증으로 다른 아이디를 다시 시도할 수 없음
    const retry = await resetStart(req('/api/auth/password/reset/start', { body: { loginId: u.loginId }, cookie: d2 }));
    expect((await json(retry)).error.code).toBe('IDENTITY_REQUIRED');
  });

  it('인증 없이 시작하면 거부', async () => {
    const r = await resetStart(req('/api/auth/password/reset/start', { body: { loginId: 'kim01' } }));
    expect(r.status).toBe(409);
    expect((await json(r)).error.code).toBe('IDENTITY_REQUIRED');
  });

  it('일치하면 토큰(15분, DB 에는 sha256 만) → 새 비밀번호 → 모든 세션 폐기·잠금 해제·감사 기록', async () => {
    const p = person();
    const u = await member(p);
    // 기존 세션 2개 + 잠긴 상태 만들기
    const s1 = cookieOf(await doLogin(u.loginId!, u.password));
    const s2 = cookieOf(await doLogin(u.loginId!, u.password, true));
    expect((await me(req('/api/me', { cookie: s1 }))).status).toBe(200);
    await db.query(`UPDATE users SET status = 'LOCKED', failed_logins = 5 WHERE id = $1`, [u.id]);

    const draft = await verifyRecovery(p);
    const st = await resetStart(req('/api/auth/password/reset/start', { body: { loginId: u.loginId!.toUpperCase() }, cookie: draft }));
    expect(st.status).toBe(200);
    expect(st.headers.get('set-cookie')).toContain('sgb_signup=;');
    const { resetToken, expiresAt } = (await json(st)).data;
    expect(resetToken.length).toBeGreaterThanOrEqual(40);
    const minutes = (new Date(expiresAt).getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15.1);
    const rows = (await db.query('SELECT id_hash FROM password_resets WHERE user_id = $1', [u.id])).rows;
    expect(rows).toEqual([{ id_hash: sha256(resetToken) }]);
    expect(JSON.stringify(rows)).not.toContain(resetToken);

    // 규칙에 맞지 않는 비밀번호 → 거부, 토큰은 그대로 유효
    const weak = await reset(req('/api/auth/password/reset', { body: { token: resetToken, password: 'short1' } }));
    expect((await json(weak)).error.code).toBe('WEAK_PASSWORD');
    const hasId = await reset(req('/api/auth/password/reset', { body: { token: resetToken, password: `${u.loginId}9x` } }));
    expect((await json(hasId)).error.code).toBe('WEAK_PASSWORD');

    const ok = await reset(req('/api/auth/password/reset', { body: { token: resetToken, password: 'After456ok' } }));
    expect(ok.status).toBe(200);
    expect((await json(ok)).data).toEqual({ reset: true, allSessionsLoggedOut: true });

    // 기존 세션 모두 폐기
    expect((await me(req('/api/me', { cookie: s1 }))).status).toBe(401);
    expect((await me(req('/api/me', { cookie: s2 }))).status).toBe(401);
    const live = await db.query('SELECT count(*)::int AS n FROM sessions WHERE user_id = $1 AND revoked_at IS NULL', [u.id]);
    expect(live.rows[0].n).toBe(0);
    // 잠금 해제·실패 횟수 0, 새 비밀번호로만 로그인
    const urow = (await db.query('SELECT status, failed_logins FROM users WHERE id = $1', [u.id])).rows[0];
    expect(urow).toEqual({ status: 'ACTIVE', failed_logins: 0 });
    expect((await doLogin(u.loginId!, u.password)).status).toBe(401);
    expect((await doLogin(u.loginId!, 'After456ok')).status).toBe(200);
    // 감사 기록 (비밀값 없음)
    const logs = (
      await db.query(
        `SELECT action, before, after FROM audit_logs WHERE target_id = $1 AND action LIKE 'auth.password_reset%' ORDER BY id`,
        [u.id],
      )
    ).rows;
    expect(logs.map((l) => l.action)).toEqual(['auth.password_reset_requested', 'auth.password_reset']);
    expect(logs[1].before).toEqual({ status: 'LOCKED' });
    expect(JSON.stringify(logs)).not.toContain(resetToken);
    expect(JSON.stringify(logs)).not.toContain('After456ok');

    // 같은 토큰 다시 쓰기 → 거부
    const reuse = await reset(req('/api/auth/password/reset', { body: { token: resetToken, password: 'Again789ok' } }));
    expect(reuse.status).toBe(400);
    expect((await json(reuse)).error.code).toBe('RESET_TOKEN_INVALID');
    expect((await doLogin(u.loginId!, 'Again789ok')).status).toBe(401);
  });

  it('만료된 토큰(15분 지남)·새 토큰이 나온 뒤의 예전 토큰은 거부', async () => {
    const p = person();
    const u = await member(p);
    const t1 = await getToken(p, u.loginId!);
    await db.query(`UPDATE password_resets SET expires_at = now() - interval '1 second' WHERE id_hash = $1`, [sha256(t1)]);
    const expired = await reset(req('/api/auth/password/reset', { body: { token: t1, password: 'After456ok' } }));
    expect((await json(expired)).error.code).toBe('RESET_TOKEN_INVALID');

    const t2 = await getToken(p, u.loginId!);
    const t3 = await getToken(p, u.loginId!);
    const old = await reset(req('/api/auth/password/reset', { body: { token: t2, password: 'After456ok' } }));
    expect((await json(old)).error.code).toBe('RESET_TOKEN_INVALID');
    expect((await reset(req('/api/auth/password/reset', { body: { token: t3, password: 'After456ok' } }))).status).toBe(200);
    // 아무 문자열이나 넣어도 거부
    const junk = await reset(req('/api/auth/password/reset', { body: { token: 'x'.repeat(43), password: 'After456ok' } }));
    expect((await json(junk)).error.code).toBe('RESET_TOKEN_INVALID');
  });

  it('다른 사이트에서 받은 토큰은 쓸 수 없음', async () => {
    const p = person();
    const u = await member(p);
    const t = await getToken(p, u.loginId!);
    const r = await reset(req('/api/auth/password/reset', { body: { token: t, password: 'After456ok' }, host: 'other.test' }));
    expect((await json(r)).error.code).toBe('RESET_TOKEN_INVALID');
  });

  it(`같은 번호로 1시간에 ${RESET_FAIL_PER_HOUR}번 틀리면 잠시 막힘 (기록은 트랜잭션 취소로 사라지지 않음)`, async () => {
    const p = person();
    const u = await member(p);
    const d = await verifyRecovery(p);
    const bad = await resetStart(req('/api/auth/password/reset/start', { body: { loginId: `nobody${uniq()}` }, cookie: d }));
    expect(bad.status).toBe(400);
    const n = await db.query(`SELECT count(*)::int AS n FROM identity_attempts WHERE phone_hash = $1 AND kind = 'RESET_FAIL'`, [
      phoneHash(p.phone),
    ]);
    expect(n.rows[0].n).toBe(1);
    await db.query(
      `INSERT INTO identity_attempts (tenant_id, phone_hash, kind) SELECT 1, $1, 'RESET_FAIL' FROM generate_series(1, $2::int)`,
      [phoneHash(p.phone), RESET_FAIL_PER_HOUR - 1],
    );
    const d2 = await verifyRecovery(p);
    const blocked = await resetStart(req('/api/auth/password/reset/start', { body: { loginId: u.loginId }, cookie: d2 }));
    expect(blocked.status).toBe(429);
    expect((await json(blocked)).error.code).toBe('TOO_MANY_REQUESTS');
  });
});

describe('로그인 후 돌아가기 ?next= (열린 리다이렉트 방지)', () => {
  it('같은 사이트 상대 경로만 허용', () => {
    expect(safeReturnUrl('/p/12?opt=1#review')).toBe('/p/12?opt=1#review');
    expect(safeReturnUrl('/cart')).toBe('/cart');
    // 몰 헤더가 붙이는 값: 한글 경로는 이미 퍼센트 인코딩됨 → 한 번 더 풀거나 바꾸지 않고 그대로
    expect(safeReturnUrl('/category/%EA%B1%B4%EA%B0%95?sort=new')).toBe('/category/%EA%B1%B4%EA%B0%95?sort=new');
    expect(safeReturnUrl('/search?q=%EA%B0%80%20b')).toBe('/search?q=%EA%B0%80%20b');
    for (const bad of [
      '//evil.com',
      '//evil.com/p',
      '/\\evil.com',
      '\\\\evil.com',
      '\\/evil.com',
      'https://evil.com',
      'http:/evil.com',
      'javascript:alert(1)',
      'evil.com',
      '/\t/evil.com',
      '/\n/evil.com',
      '/ /evil.com',
      '',
      null,
      undefined,
    ])
      expect(safeReturnUrl(bad), String(bad)).toBe('/');
    expect(safeReturnUrl('//evil.com', '/mypage')).toBe('/mypage');
  });
});

describe('로그인 상태 유지', () => {
  it('회원: 체크하면 14일 영구 쿠키, 안 하면 브라우저 세션 쿠키. 미사용 30분 규칙은 그대로', async () => {
    const u = await makeUser(db);
    const on = await doLogin(u.loginId, u.password, true);
    expect(on.status).toBe(200);
    expect((await json(on)).data.remembered).toBe(true);
    const set = on.headers.get('set-cookie')!;
    expect(set).toMatch(/^sgb_sid=/);
    expect(set).toContain('Max-Age=1209600');
    expect(set).toContain('HttpOnly');

    const off = await doLogin(u.loginId, u.password);
    expect(off.headers.get('set-cookie')).not.toContain('Max-Age');
    expect((await json(off)).data.remembered).toBe(false);

    const idle = await db.query('SELECT DISTINCT idle_minutes FROM sessions WHERE user_id = $1', [u.id]);
    expect(idle.rows).toEqual([{ idle_minutes: 30 }]);
    // 상태 유지 세션도 30분 동안 쓰지 않으면 서버가 폐기
    const cookie = cookieOf(on);
    await db.query(`UPDATE sessions SET last_seen_at = now() - interval '31 minutes' WHERE user_id = $1`, [u.id]);
    expect((await me(req('/api/me', { cookie }))).status).toBe(401);
  });

  it('관리자: 체크해도 적용하지 않음 (브라우저 세션 쿠키, 미사용 15분)', async () => {
    const a = await makeUser(db, { roles: ['member', 'admin'] });
    const r = await doLogin(a.loginId, a.password, true);
    expect(r.status).toBe(200);
    expect((await json(r)).data.remembered).toBe(false);
    expect(r.headers.get('set-cookie')).not.toContain('Max-Age');
    const idle = await db.query('SELECT idle_minutes FROM sessions WHERE user_id = $1', [a.id]);
    expect(idle.rows).toEqual([{ idle_minutes: 15 }]);
  });
});
