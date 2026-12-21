// 가입·계정 (ACC-01~08, ACC-18): 실제 DB 로 가입 단계 전체를 확인합니다
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { GET as termsCurrent } from '../app/api/terms/current/route';
import { GET as checkId } from '../app/api/signup/check-id/route';
import { POST as consents } from '../app/api/signup/consents/route';
import { GET as status } from '../app/api/signup/status/route';
import { POST as account } from '../app/api/signup/account/route';
import { POST as complete } from '../app/api/signup/complete/route';
import { POST as consumer } from '../app/api/signup/consumer/route';
import { GET as referral } from '../app/api/referrals/[code]/route';
import { POST as phoneSend } from '../app/api/auth/phone/send/route';
import { POST as phoneVerify } from '../app/api/auth/phone/verify/route';
import { POST as phoneLogin } from '../app/api/auth/login/phone/route';
import { POST as login } from '../app/api/auth/login/route';
import { GET as me } from '../app/api/me/route';
import { GET as refLink } from '../app/(account)/r/[code]/route';
import { sha256 } from '@/lib/crypto';
import { maskLoginId } from '@/modules/member/rules';
import { cookieOf, json, owner, req } from './helpers';

let db: pg.Pool;
beforeAll(async () => {
  db = owner();
  await db.query(readFileSync(new URL('../../../scripts/seed-terms.sql', import.meta.url), 'utf8'));
});
afterAll(async () => {
  await db.end();
});

let seq = 0;
const uniq = () => `${Date.now().toString(36).slice(-5)}${seq++}`;
const phoneNo = () => `010${String(Math.floor(Math.random() * 1e4)).padStart(4, '0')}${String(seq++ % 1e4).padStart(4, '0')}`;
const join = (...cs: (string | null | undefined)[]) => cs.filter(Boolean).join('; ');

/** 추천인 만들기: 일반 회원 + members 행 (경로 = 자기 번호) */
async function makeReferrer(name = '김민수', tenantId = 1) {
  const loginId = `ref${uniq()}`;
  const { rows } = await db.query(
    `INSERT INTO users (tenant_id, login_id, password_hash, name, roles) VALUES ($1, $2, 'x', $3, '{member}') RETURNING id`,
    [tenantId, loginId, name],
  );
  const id = Number(rows[0].id);
  await db.query(`INSERT INTO members (user_id, tenant_id, referrer_path) VALUES ($1, $2, $3::text::ltree)`, [id, tenantId, String(id)]);
  return { id, loginId };
}

async function agreementsAll(opt: { marketing?: boolean } = {}) {
  const d = (await json(await termsCurrent(req('/api/terms/current')))).data;
  return d.signup.map((t: any) => ({ termsId: t.terms.id, agreed: t.kind === 'MARKETING' ? !!opt.marketing : true }));
}

type Person = { name: string; birth: string; phone: string };
const person = (p: Partial<Person> = {}): Person => ({ name: `홍길${uniq()}`, birth: '19900101', phone: phoneNo(), ...p });

/** ① 약관 → ② 본인인증 까지 진행하고 임시 세션 쿠키를 돌려줌 */
async function throughVerify(p: Person, ref?: string | null) {
  const res = await consents(req('/api/signup/consents', { body: { agreements: await agreementsAll({ marketing: true }) }, cookie: ref }));
  expect(res.status).toBe(200);
  const draft = cookieOf(res)!;
  expect(draft).toMatch(/^sgb_signup=/);
  const s = await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'signup', ...p }, cookie: draft }));
  expect(s.status).toBe(200);
  const v = await phoneVerify(req('/api/auth/phone/verify', { body: { code: '123456' }, cookie: draft }));
  return { draft, verify: v };
}

describe('추천 링크 (ACC-03)', () => {
  it('추천인 이름은 가려서만 보여 줌, 없는 코드는 404', async () => {
    const r = await makeReferrer('김민수');
    const ok = await json(await referral(req(`/api/referrals/${r.loginId}`)));
    expect(ok.data).toEqual({ code: r.loginId, name: '김*수' });
    const bad = await referral(req('/api/referrals/nobody0000'));
    expect(bad.status).toBe(404);
    expect((await json(bad)).error.code).toBe('REFERRER_NOT_FOUND');
  });

  it('/r/{코드} → 쿠키(7일) + /signup, 없는 코드는 안내 주소로', async () => {
    const r = await makeReferrer();
    const res = await refLink(req(`/r/${r.loginId}`));
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/signup');
    const set = res.headers.get('set-cookie')!;
    expect(set).toContain(`sgb_ref=${r.loginId}`);
    expect(set).toContain('Max-Age=604800');
    expect(set).toContain('HttpOnly');

    const bad = await refLink(req('/r/nobody0000'));
    expect(bad.headers.get('location')).toBe('/signup?ref=invalid');
    expect(bad.headers.get('set-cookie')).toBeNull();

    // 처음 저장된 추천인 유지
    const other = await makeReferrer();
    const again = await refLink(req(`/r/${other.loginId}`, { cookie: cookieOf(res) }));
    expect(again.headers.get('set-cookie')).toBeNull();
  });
});

describe('일반 회원가입 (ACC-04~08)', () => {
  it('추천 링크로 들어와 4단계 가입 → 회원·추천 경로·동의 저장, 자동 로그인', async () => {
    const r = await makeReferrer('이영희');
    // 추천인의 추천 경로를 2단계로 만들어 경로 이어 붙이기 확인
    const top = await makeReferrer('박상위');
    await db.query(`UPDATE members SET referrer_id = $1, referrer_path = $2::ltree WHERE user_id = $3`, [
      top.id,
      `${top.id}.${r.id}`,
      r.id,
    ]);
    const ref = cookieOf(await refLink(req(`/r/${r.loginId}`)));

    const p = person();
    const { draft, verify } = await throughVerify(p, ref);
    expect(verify.status).toBe(200);
    const vd = (await json(verify)).data;
    expect(vd).toEqual({ name: p.name, birth: '1990-01-01', next: '/signup/account' });
    expect(JSON.stringify(vd)).not.toContain(p.phone);

    const st = (await json(await status(req('/api/signup/status', { cookie: draft })))).data;
    expect(st).toMatchObject({
      active: true,
      flow: 'GENERAL',
      next: '/signup/account',
      referrer: { code: r.loginId, name: '이*희', locked: true },
    });

    const loginId = `new${uniq()}`;
    expect((await json(await checkId(req(`/api/signup/check-id?id=${loginId}`)))).data.available).toBe(true);
    const a = await account(
      req('/api/signup/account', { body: { loginId, password: 'Abcd1234!', email: 'a@example.com' }, cookie: draft }),
    );
    expect(a.status).toBe(200);

    const done = await complete(req('/api/signup/complete', { body: {}, cookie: join(draft, ref) }));
    expect(done.status).toBe(201);
    const body = (await json(done)).data;
    expect(body.referrer).toEqual({ code: r.loginId, name: '이*희' });
    const setCookie = done.headers.get('set-cookie')!;
    expect(setCookie).toContain('sgb_signup=;');
    const session = cookieOf(done)!;
    expect(session).toMatch(/^sgb_sid=/);
    expect((await json(await me(req('/api/me', { cookie: session })))).data).toMatchObject({
      id: body.user.id,
      memberType: 'GENERAL',
      roles: ['member'],
    });

    const u = (await db.query('SELECT * FROM users WHERE id = $1', [body.user.id])).rows[0];
    expect(u).toMatchObject({
      login_id: loginId,
      member_type: 'GENERAL',
      name: p.name,
      phone: p.phone,
      email: 'a@example.com',
      roles: ['member'],
    });
    expect(u.password_hash).toMatch(/^\$argon2id\$/);
    expect(u.ci).toHaveLength(88);
    const m = (await db.query('SELECT referrer_id, referrer_path::text AS path FROM members WHERE user_id = $1', [body.user.id])).rows[0];
    expect(Number(m.referrer_id)).toBe(r.id);
    expect(m.path).toBe(`${top.id}.${r.id}.${body.user.id}`);
    const cs = (
      await db.query(
        `SELECT t.kind, c.agreed FROM consents c JOIN terms_versions t ON t.id = c.terms_id WHERE c.user_id = $1 ORDER BY t.kind`,
        [body.user.id],
      )
    ).rows;
    expect(cs).toEqual([
      { kind: 'MARKETING', agreed: true },
      { kind: 'PRIVACY_COLLECT', agreed: true },
      { kind: 'SERVICE', agreed: true },
    ]);
    const logs = (await db.query(`SELECT action, after FROM audit_logs WHERE target_id = $1 AND action = 'member.signup'`, [body.user.id]))
      .rows;
    expect(logs).toHaveLength(1);
    expect(JSON.stringify(logs[0].after)).not.toContain(p.phone);
    const token = draft.split('=')[1]!;
    expect((await db.query('SELECT count(*)::int AS n FROM signup_drafts WHERE id_hash = $1', [sha256(token)])).rows[0].n).toBe(0);

    // 새 아이디·비밀번호로 로그인
    expect((await login(req('/api/auth/login', { body: { loginId, password: 'Abcd1234!' } }))).status).toBe(200);
    // 아이디 이제 사용 중
    expect((await json(await checkId(req(`/api/signup/check-id?id=${loginId}`)))).data.available).toBe(false);
  });

  it('추천인 없이 가입하면 경로 = 내 번호, 직접 입력한 추천인도 가능', async () => {
    const { draft } = await throughVerify(person());
    const loginId = `solo${uniq()}`;
    await account(req('/api/signup/account', { body: { loginId, password: 'Solo12345' }, cookie: draft }));
    const r = await makeReferrer('최지우');
    const done = await complete(req('/api/signup/complete', { body: { referrerCode: r.loginId }, cookie: draft }));
    expect(done.status).toBe(201);
    const id = (await json(done)).data.user.id;
    const m = (await db.query('SELECT referrer_id, referrer_path::text AS path FROM members WHERE user_id = $1', [id])).rows[0];
    expect(m).toEqual({ referrer_id: String(r.id), path: `${r.id}.${id}` });

    const { draft: d2 } = await throughVerify(person());
    await account(req('/api/signup/account', { body: { loginId: `solo${uniq()}`, password: 'Solo12345' }, cookie: d2 }));
    const done2 = await complete(req('/api/signup/complete', { body: {}, cookie: d2 }));
    const id2 = (await json(done2)).data.user.id;
    const m2 = (await db.query('SELECT referrer_id, referrer_path::text AS path FROM members WHERE user_id = $1', [id2])).rows[0];
    expect(m2).toEqual({ referrer_id: null, path: String(id2) });
  });

  it('단계 건너뛰기는 서버가 거부', async () => {
    // 임시 세션 없이
    expect(
      (await json(await account(req('/api/signup/account', { body: { loginId: 'skip0001', password: 'Abcd1234' } })))).error.code,
    ).toBe('SIGNUP_EXPIRED');
    // 약관 없이 본인인증
    const noDraft = await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'signup', ...person() } }));
    expect((await json(noDraft)).error.code).toBe('SIGNUP_EXPIRED');
    // 약관만 하고 아이디로 건너뛰기
    const c = await consents(req('/api/signup/consents', { body: { agreements: await agreementsAll() } }));
    const draft = cookieOf(c)!;
    const skip = await account(req('/api/signup/account', { body: { loginId: 'skip0002', password: 'Abcd1234' }, cookie: draft }));
    expect(skip.status).toBe(409);
    expect((await json(skip)).error.code).toBe('SIGNUP_STEP');
    // 인증번호 받기 전 확인
    expect((await json(await phoneVerify(req('/api/auth/phone/verify', { body: { code: '123456' }, cookie: draft })))).error.code).toBe(
      'SIGNUP_STEP',
    );
    // 아이디 없이 완료
    const p = person();
    await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'signup', ...p }, cookie: draft }));
    await phoneVerify(req('/api/auth/phone/verify', { body: { code: '123456' }, cookie: draft }));
    const early = await complete(req('/api/signup/complete', { body: {}, cookie: draft }));
    expect((await json(early)).error.code).toBe('SIGNUP_STEP');
    // 30분 지나면 만료
    await db.query(`UPDATE signup_drafts SET expires_at = now() - interval '1 second'`);
    expect(
      (await json(await account(req('/api/signup/account', { body: { loginId: 'skip0003', password: 'Abcd1234' }, cookie: draft })))).error
        .code,
    ).toBe('SIGNUP_EXPIRED');
  });

  it('필수 약관 미동의 · 예전 약관 버전은 거부', async () => {
    const ag = await agreementsAll();
    ag[0].agreed = false;
    expect((await json(await consents(req('/api/signup/consents', { body: { agreements: ag } })))).error.code).toBe('TERMS_REQUIRED');
    const old = (await agreementsAll()).map((a: any) => ({ ...a, termsId: a.termsId + 100000 }));
    expect((await json(await consents(req('/api/signup/consents', { body: { agreements: old } })))).error.code).toBe('TERMS_CHANGED');
  });

  it('같은 사람(같은 CI)은 다시 가입할 수 없음 — 가린 아이디 안내', async () => {
    const p = person();
    const { draft } = await throughVerify(p);
    const loginId = `dup${uniq()}`;
    await account(req('/api/signup/account', { body: { loginId, password: 'Dupe12345' }, cookie: draft }));
    expect((await complete(req('/api/signup/complete', { body: {}, cookie: draft }))).status).toBe(201);

    await db.query(`UPDATE identity_attempts SET created_at = created_at - interval '1 minute'`);
    const again = await consents(req('/api/signup/consents', { body: { agreements: await agreementsAll() } }));
    const d2 = cookieOf(again)!;
    await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'signup', ...p }, cookie: d2 }));
    const v = await phoneVerify(req('/api/auth/phone/verify', { body: { code: '123456' }, cookie: d2 }));
    expect(v.status).toBe(409);
    const e = (await json(v)).error;
    expect(e.code).toBe('ALREADY_MEMBER');
    expect(e.message).toContain(maskLoginId(loginId));
    expect(e.message).not.toContain(loginId);
    expect(e.message).not.toContain(p.phone);
    // 그 뒤 단계도 막힘
    expect(
      (await json(await account(req('/api/signup/account', { body: { loginId: `x${uniq()}`, password: 'Abcd12345' }, cookie: d2 })))).error
        .code,
    ).toBe('SIGNUP_STEP');
  });

  it('만 19세 미만은 가입 불가', async () => {
    const { draft, verify } = await throughVerify(person({ birth: '20150505' }));
    expect(verify.status).toBe(403);
    expect((await json(verify)).error.code).toBe('UNDERAGE');
    expect(
      (await json(await account(req('/api/signup/account', { body: { loginId: `kid${uniq()}`, password: 'Abcd12345' }, cookie: draft }))))
        .error.code,
    ).toBe('SIGNUP_STEP');
  });

  it('약한 비밀번호 · 사용 중 아이디 · 예약어 · 형식 오류 거부', async () => {
    const taken = await makeReferrer();
    const { draft } = await throughVerify(person());
    const tries: [string, string, string][] = [
      ['goodid' + seq++, 'short1', 'WEAK_PASSWORD'],
      ['goodid' + seq++, 'onlyletters', 'WEAK_PASSWORD'],
      ['pwhas' + seq, `pwhas${seq}99x`, 'WEAK_PASSWORD'],
      [taken.loginId, 'Abcd12345', 'ID_TAKEN'],
      ['admin', 'Abcd12345', 'INVALID_ID'],
      ['ab', 'Abcd12345', 'INVALID_ID'],
      ['bad_id!', 'Abcd12345', 'INVALID_ID'],
    ];
    for (const [loginId, password, code] of tries) {
      const r = await account(req('/api/signup/account', { body: { loginId, password }, cookie: draft }));
      expect([loginId, (await json(r)).error.code]).toEqual([loginId, code]);
    }
    const chk = (await json(await checkId(req(`/api/signup/check-id?id=${taken.loginId}`)))).data;
    expect(chk).toEqual({ available: false, message: '이미 사용 중인 아이디입니다' });
    expect((await json(await checkId(req('/api/signup/check-id?id=root')))).data.available).toBe(false);
  });

  it('추천 링크로 들어왔으면 추천인을 바꿀 수 없음', async () => {
    const r = await makeReferrer();
    const other = await makeReferrer();
    const ref = cookieOf(await refLink(req(`/r/${r.loginId}`)));
    const { draft } = await throughVerify(person(), ref);
    await account(req('/api/signup/account', { body: { loginId: `lk${uniq()}`, password: 'Lock12345' }, cookie: draft }));
    const swap = await complete(req('/api/signup/complete', { body: { referrerCode: other.loginId }, cookie: draft }));
    expect(swap.status).toBe(409);
    expect((await json(swap)).error.code).toBe('REFERRER_LOCKED');
    // 쿠키를 지워도 임시 세션에 고정된 추천인으로 가입됨
    const done = await complete(req('/api/signup/complete', { body: {}, cookie: draft }));
    expect(done.status).toBe(201);
    const id = (await json(done)).data.user.id;
    expect((await db.query('SELECT referrer_id FROM members WHERE user_id = $1', [id])).rows[0].referrer_id).toBe(String(r.id));
  });

  it('인증번호 요청 횟수 제한: 30초 안 재요청 거부, 틀린 번호 기록', async () => {
    const c = await consents(req('/api/signup/consents', { body: { agreements: await agreementsAll() } }));
    const draft = cookieOf(c)!;
    const p = person();
    expect((await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'signup', ...p }, cookie: draft }))).status).toBe(200);
    const again = await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'signup', ...p }, cookie: draft }));
    expect(again.status).toBe(429);
    expect((await json(again)).error.code).toBe('TOO_SOON');
    const wrong = await phoneVerify(req('/api/auth/phone/verify', { body: { code: '000000' }, cookie: draft }));
    expect((await json(wrong)).error.code).toBe('IDENTITY_CODE_MISMATCH');
    const n = (await db.query(`SELECT kind, count(*)::int AS n FROM identity_attempts GROUP BY kind`)).rows;
    expect(n.find((x) => x.kind === 'VERIFY_FAIL')?.n).toBeGreaterThanOrEqual(1);
    // 1시간 5번 넘으면 거부
    await db.query(`UPDATE identity_attempts SET created_at = created_at - interval '1 minute'`);
    const hash = sha256(`idv|1|${p.phone}`);
    await db.query(
      `INSERT INTO identity_attempts (tenant_id, phone_hash, kind, created_at)
                    SELECT 1, $1, 'SEND', now() - interval '5 minutes' FROM generate_series(1, 5)`,
      [hash],
    );
    const many = await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'signup', ...p }, cookie: draft }));
    expect((await json(many)).error.code).toBe('TOO_MANY_REQUESTS');
  });
});

describe('간편 소비자 가입 (ACC-18) · 휴대폰 로그인', () => {
  it('추천 링크 + 약관 2종 + 본인인증 → CONSUMER(아이디 없음), 휴대폰으로 로그인', async () => {
    const r = await makeReferrer('정소희');
    const ref = cookieOf(await refLink(req(`/r/${r.loginId}`)))!;
    const p = person();
    const s = await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'consumer', ...p }, cookie: ref }));
    expect(s.status).toBe(200);
    expect((await json(s)).data.phoneMasked).toBe(`${p.phone.slice(0, 3)}-****-${p.phone.slice(-4)}`);
    const draft = cookieOf(s)!;
    expect((await phoneVerify(req('/api/auth/phone/verify', { body: { code: '123456' }, cookie: draft }))).status).toBe(200);

    const ag = await agreementsAll();
    const missing = ag.map((a: any, i: number) => (i === 1 ? { ...a, agreed: false } : a));
    expect((await json(await consumer(req('/api/signup/consumer', { body: { agreements: missing }, cookie: draft })))).error.code).toBe(
      'TERMS_REQUIRED',
    );

    const done = await consumer(req('/api/signup/consumer', { body: { agreements: ag }, cookie: draft }));
    expect(done.status).toBe(201);
    const body = (await json(done)).data;
    expect(body.referrer).toEqual({ code: r.loginId, name: '정*희' });
    const session = cookieOf(done)!;
    expect((await json(await me(req('/api/me', { cookie: session })))).data.memberType).toBe('CONSUMER');
    const u = (await db.query('SELECT login_id, password_hash, member_type FROM users WHERE id = $1', [body.user.id])).rows[0];
    expect(u).toEqual({ login_id: null, password_hash: null, member_type: 'CONSUMER' });
    const m = (
      await db.query('SELECT referrer_id, referrer_path::text AS path, distributor_no FROM members WHERE user_id = $1', [body.user.id])
    ).rows[0];
    expect(m).toEqual({ referrer_id: String(r.id), path: `${r.id}.${body.user.id}`, distributor_no: null });

    // 휴대폰 인증 로그인
    await db.query(`UPDATE identity_attempts SET created_at = created_at - interval '1 minute'`);
    const ls = await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'login', ...p } }));
    expect(ls.status).toBe(200);
    const ld = cookieOf(ls)!;
    expect((await phoneLogin(req('/api/auth/login/phone', { method: 'POST', cookie: ld }))).status).toBe(409); // 인증 전
    await phoneVerify(req('/api/auth/phone/verify', { body: { code: '123456' }, cookie: ld }));
    const lr = await phoneLogin(req('/api/auth/login/phone', { method: 'POST', cookie: ld }));
    expect(lr.status).toBe(200);
    expect((await json(await me(req('/api/me', { cookie: cookieOf(lr) })))).data.id).toBe(body.user.id);
  });

  it('간편 가입은 추천 링크 없이는 불가, 이미 가입한 사람도 불가', async () => {
    const no = await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'consumer', ...person() } }));
    expect((await json(no)).error.code).toBe('REFERRER_REQUIRED');

    // 일반 회원으로 가입한 사람이 간편 가입 시도
    const p = person();
    const { draft } = await throughVerify(p);
    await account(req('/api/signup/account', { body: { loginId: `gen${uniq()}`, password: 'Gene12345' }, cookie: draft }));
    await complete(req('/api/signup/complete', { body: {}, cookie: draft }));
    const r = await makeReferrer();
    const ref = cookieOf(await refLink(req(`/r/${r.loginId}`)))!;
    await db.query(`UPDATE identity_attempts SET created_at = created_at - interval '1 minute'`);
    const s = await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'consumer', ...p }, cookie: ref }));
    const v = await phoneVerify(req('/api/auth/phone/verify', { body: { code: '123456' }, cookie: cookieOf(s) }));
    expect((await json(v)).error.code).toBe('ALREADY_MEMBER');
  });

  it('가입되지 않은 사람의 휴대폰 로그인은 NO_MEMBER', async () => {
    const s = await phoneSend(req('/api/auth/phone/send', { body: { purpose: 'login', ...person() } }));
    const d = cookieOf(s)!;
    await phoneVerify(req('/api/auth/phone/verify', { body: { code: '123456' }, cookie: d }));
    const r = await phoneLogin(req('/api/auth/login/phone', { method: 'POST', cookie: d }));
    expect(r.status).toBe(404);
    expect((await json(r)).error.code).toBe('NO_MEMBER');
  });
});

describe('사이트 분리', () => {
  it('다른 사이트의 추천인은 보이지 않음', async () => {
    await db.query(
      `INSERT INTO terms_versions (tenant_id, kind, version, body, effective_from) VALUES (2, 'SERVICE', '1.0', 'x', now() - interval '1 day') ON CONFLICT DO NOTHING`,
    );
    const r = await makeReferrer('남궁민수', 2);
    expect((await referral(req(`/api/referrals/${r.loginId}`))).status).toBe(404);
    expect((await json(await referral(req(`/api/referrals/${r.loginId}`, { host: 'other.test' })))).data.name).toBe('남**수');
  });
});
