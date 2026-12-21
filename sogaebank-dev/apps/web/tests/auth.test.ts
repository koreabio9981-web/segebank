import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { POST as login } from '../app/api/auth/login/route';
import { POST as logout } from '../app/api/auth/logout/route';
import { POST as mfaSetup } from '../app/api/auth/mfa/setup/route';
import { POST as mfaVerify } from '../app/api/auth/mfa/verify/route';
import { GET as me } from '../app/api/me/route';
import { POST as changePw } from '../app/api/me/password/route';
import { GET as auditLogs } from '../app/api/admin/audit-logs/route';
import { totpAt } from '@/lib/totp';
import { cookieOf, json, makeUser, owner, req } from './helpers';

let db: pg.Pool;
beforeAll(() => {
  db = owner();
});
afterAll(async () => {
  await db.end();
});

const doLogin = (loginId: string, password: string, host?: string) => login(req('/api/auth/login', { body: { loginId, password }, host }));

describe('로그인 (AUTH-1)', () => {
  it('성공 → 쿠키 → 내 정보 → 로그아웃하면 다시 못 씀', async () => {
    const u = await makeUser(db);
    const res = await doLogin(u.loginId, u.password);
    expect(res.status).toBe(200);
    const set = res.headers.get('set-cookie')!;
    expect(set).toContain('HttpOnly');
    const cookie = cookieOf(res);
    expect((await json(await me(req('/api/me', { cookie })))).data).toMatchObject({ id: u.id, roles: ['member'] });
    expect((await logout(req('/api/auth/logout', { method: 'POST', cookie }))).status).toBe(200);
    expect((await me(req('/api/me', { cookie }))).status).toBe(401);
  });

  it('없는 아이디와 틀린 비밀번호는 같은 오류', async () => {
    const u = await makeUser(db);
    const a = await json(await doLogin('nobody-here', 'x'));
    const b = await json(await doLogin(u.loginId, 'wrong'));
    expect(a.error.code).toBe('INVALID_CREDENTIALS');
    expect(b.error.code).toBe('INVALID_CREDENTIALS');
    expect(a.error.message).toBe(b.error.message); // 아이디 존재 여부가 드러나지 않음
  });

  it('5번 틀리면 잠김 → 맞는 비밀번호도 거부', async () => {
    const u = await makeUser(db);
    for (let i = 1; i <= 4; i++) expect((await doLogin(u.loginId, 'wrong')).status).toBe(401);
    const fifth = await doLogin(u.loginId, 'wrong');
    expect(fifth.status).toBe(423);
    expect((await doLogin(u.loginId, u.password)).status).toBe(423);
    const { rows } = await db.query('SELECT status FROM users WHERE id = $1', [u.id]);
    expect(rows[0].status).toBe('LOCKED');
    const logs = await db.query(`SELECT action FROM audit_logs WHERE target_id = $1 ORDER BY id`, [u.id]);
    expect(logs.rows.map((r) => r.action)).toEqual([...Array(4).fill('auth.login_failed'), 'auth.locked']);
  });

  it('성공하면 실패 횟수 0으로', async () => {
    const u = await makeUser(db);
    await doLogin(u.loginId, 'wrong');
    await doLogin(u.loginId, u.password);
    expect((await db.query('SELECT failed_logins FROM users WHERE id = $1', [u.id])).rows[0].failed_logins).toBe(0);
  });

  it('미사용 30분 지나면 자동 로그아웃', async () => {
    const u = await makeUser(db);
    const cookie = cookieOf(await doLogin(u.loginId, u.password));
    await db.query(`UPDATE sessions SET last_seen_at = now() - interval '31 minutes' WHERE user_id = $1`, [u.id]);
    expect((await me(req('/api/me', { cookie }))).status).toBe(401);
  });

  it('잘못된 입력 → INVALID_INPUT / 등록 안 된 주소 → UNKNOWN_SITE', async () => {
    expect((await json(await login(req('/api/auth/login', { body: { loginId: '' } })))).error.code).toBe('INVALID_INPUT');
    const r = await doLogin('a', 'b', 'evil.example');
    expect(r.status).toBe(404);
    expect((await json(r)).error.code).toBe('UNKNOWN_SITE');
  });
});

describe('사이트 분리 (TEN-1 · RLS)', () => {
  it('다른 사이트 회원은 같은 아이디라도 로그인 안 됨, 세션도 다른 사이트에서 안 통함', async () => {
    const other = await makeUser(db, { tenantId: 2, loginId: 'same-id-x' });
    expect((await doLogin('same-id-x', other.password)).status).toBe(401); // localhost = 사이트 1
    const res = await doLogin('same-id-x', other.password, 'other.test'); // 사이트 2
    expect(res.status).toBe(200);
    const cookie = cookieOf(res);
    expect((await me(req('/api/me', { cookie, host: 'other.test' }))).status).toBe(200);
    expect((await me(req('/api/me', { cookie }))).status).toBe(401); // 사이트 1에서는 모름
  });
});

describe('관리자 2단계 인증 (AUTH-2)', () => {
  it('설정 전·인증 전에는 관리자 API 거부 → 인증 후 허용', async () => {
    const a = await makeUser(db, { roles: ['member', 'admin'] });
    const res = await doLogin(a.loginId, a.password);
    expect((await json(res)).data).toMatchObject({ mfaRequired: true, mfaSetupRequired: true });
    const cookie = cookieOf(res);

    const denied = await auditLogs(req('/api/admin/audit-logs', { cookie }));
    expect(denied.status).toBe(403);
    expect((await json(denied)).error.code).toBe('MFA_REQUIRED');

    const setup = (await json(await mfaSetup(req('/api/auth/mfa/setup', { method: 'POST', cookie })))).data;
    expect(setup.otpauthUri).toMatch(/^otpauth:\/\/totp\//);
    expect((await mfaSetup(req('/api/auth/mfa/setup', { method: 'POST', cookie }))).status).toBe(409); // 다시 설정 불가

    expect((await mfaVerify(req('/api/auth/mfa/verify', { body: { code: '000000' }, cookie }))).status).toBe(400);
    const okRes = await mfaVerify(req('/api/auth/mfa/verify', { body: { code: totpAt(setup.secret, Date.now()) }, cookie }));
    expect(okRes.status).toBe(200);

    const logs = await json(await auditLogs(req('/api/admin/audit-logs?limit=5', { cookie })));
    expect(logs.data.items.map((i: any) => i.action)).toContain('auth.mfa_ok');

    const { rows } = await db.query('SELECT mfa_secret_enc FROM users WHERE id = $1', [a.id]);
    expect(rows[0].mfa_secret_enc.toString('utf8')).not.toContain(setup.secret); // 암호화 저장
  });

  it('관리자 미사용 15분 지나면 자동 로그아웃', async () => {
    const a = await makeUser(db, { roles: ['admin'] });
    const cookie = cookieOf(await doLogin(a.loginId, a.password));
    await db.query(`UPDATE sessions SET last_seen_at = now() - interval '16 minutes' WHERE user_id = $1`, [a.id]);
    expect((await me(req('/api/me', { cookie }))).status).toBe(401);
  });

  it('일반 회원은 관리자 API 403', async () => {
    const u = await makeUser(db);
    const cookie = cookieOf(await doLogin(u.loginId, u.password));
    const r = await auditLogs(req('/api/admin/audit-logs', { cookie }));
    expect(r.status).toBe(403);
    expect((await json(r)).error.code).toBe('FORBIDDEN');
  });
});

describe('비밀번호 변경', () => {
  it('다른 기기는 로그아웃, 지금 기기는 유지, 새 비밀번호로만 로그인', async () => {
    const u = await makeUser(db);
    const a = cookieOf(await doLogin(u.loginId, u.password));
    const b = cookieOf(await doLogin(u.loginId, u.password));
    const weak = await changePw(req('/api/me/password', { body: { current: u.password, next: 'abc' }, cookie: a }));
    expect((await json(weak)).error.code).toBe('WEAK_PASSWORD');
    const wrong = await changePw(req('/api/me/password', { body: { current: 'nope', next: 'NewPass2026' }, cookie: a }));
    expect((await json(wrong)).error.code).toBe('WRONG_PASSWORD');

    expect((await changePw(req('/api/me/password', { body: { current: u.password, next: 'NewPass2026' }, cookie: a }))).status).toBe(200);
    expect((await me(req('/api/me', { cookie: a }))).status).toBe(200);
    expect((await me(req('/api/me', { cookie: b }))).status).toBe(401);
    expect((await doLogin(u.loginId, u.password)).status).toBe(401);
    expect((await doLogin(u.loginId, 'NewPass2026')).status).toBe(200);
  });
});
