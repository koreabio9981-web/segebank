import { expect, test } from '@playwright/test';
import { createHmac } from 'node:crypto';

// TOTP 계산 (테스트용, RFC 6238)
function totp(secret: string, t = Date.now()) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0,
    v = 0;
  const key: number[] = [];
  for (const ch of secret) {
    v = (v << 5) | A.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      key.push((v >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const c = Buffer.alloc(8);
  c.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const h = createHmac('sha1', Buffer.from(key)).update(c).digest();
  const o = h[h.length - 1]! & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}

test('관리자: 2단계 인증 전 403 → 설정·인증 후 감사 기록 조회 / 일반 회원 403', async ({ request, playwright, baseURL }) => {
  const admin = `admin0${test.info().project.name === 'pc' ? 1 : 2}`;
  // 이미 2단계 설정된 계정이면(다시 실행) 건너뜀: 로컬 DB 를 초기화하면 다시 실행됨
  const login = await request.post('/api/auth/login', { data: { loginId: admin, password: 'Admin2026ok' } });
  expect(login.status()).toBe(200);
  const body = await login.json();
  expect(body.data.mfaRequired).toBe(true);
  expect((await request.get('/api/admin/audit-logs')).status()).toBe(403);
  test.skip(!body.data.mfaSetupRequired, '이 관리자 계정은 이미 2단계 설정됨 (docker compose down -v 후 다시 실행)');

  const setup = await (await request.post('/api/auth/mfa/setup')).json();
  expect((await request.post('/api/auth/mfa/verify', { data: { code: totp(setup.data.secret) } })).status()).toBe(200);
  const logs = await request.get('/api/admin/audit-logs?limit=5');
  expect(logs.status()).toBe(200);
  expect((await logs.json()).data.items.map((i: { action: string }) => i.action)).toContain('auth.mfa_ok');

  const member = await playwright.request.newContext({ baseURL });
  await member.post('/api/auth/login', { data: { loginId: 'lee01', password: 'Sogae2026ok' } });
  expect((await member.get('/api/admin/audit-logs')).status()).toBe(403);
  await member.dispose();
});
