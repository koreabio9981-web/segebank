// 아이디 찾기 · 비밀번호 재설정 · 로그인 후 돌아가기(?next=) · 로그인 상태 유지 (ACC-2)
// 가짜 본인인증(인증번호 123456). 같은 번호는 인증번호를 30초 간격으로만 받을 수 있어 중간에 기다립니다.
import { expect, test, type Page } from '@playwright/test';
import { expectNoOverflow, phoneOf, uniq, verifyPhone } from './helpers';

/** API 로 일반 회원 가입(약관 → 본인인증 → 아이디 → 완료) 후 로그아웃 */
async function signupByApi(page: Page, p: { name: string; birth: string; phone: string }, loginId: string, password: string) {
  await page.goto('/login');
  const status = await page.evaluate(
    async ({ p, loginId, password }) => {
      const post = (url: string, body: unknown) =>
        fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const terms = (await (await fetch('/api/terms/current')).json()).data;
      const agreements = terms.signup.map((t: any) => ({ termsId: t.terms.id, agreed: true }));
      await post('/api/signup/consents', { agreements });
      await post('/api/auth/phone/send', { purpose: 'signup', ...p });
      await post('/api/auth/phone/verify', { code: '123456' });
      await post('/api/signup/account', { loginId, password });
      const done = await post('/api/signup/complete', {});
      await post('/api/auth/logout', {});
      return done.ok ? 200 : await done.text();
    },
    { p, loginId, password },
  );
  expect(status).toBe(200);
}

test('아이디 찾기 → 비밀번호 재설정 → 새 비밀번호로 로그인', async ({ page }) => {
  test.setTimeout(150_000);
  const p = { name: `찾기${uniq()}`, birth: '19900101', phone: phoneOf() };
  const loginId = `rc${uniq()}`;
  await signupByApi(page, p, loginId, 'Before2026ok');
  await page.waitForTimeout(31_000); // 같은 번호 인증번호 30초 간격

  await page.goto('/find-account');
  await expect(page.getByRole('tab', { name: '아이디 찾기' })).toHaveAttribute('aria-selected', 'true');
  await expectNoOverflow(page);
  await verifyPhone(page, p);
  await expect(page.getByText('가입한 아이디')).toBeVisible();
  const shown = await page.locator('[role=status] b').first().textContent();
  expect(shown).toBe(`${loginId.slice(0, 2)}${'*'.repeat(loginId.length - 3)}${loginId.slice(-1)}`);
  await expectNoOverflow(page);

  // 비밀번호 재설정: 다른 휴대폰이면 같은 안내 문구(계정 존재 여부를 알 수 없음)
  await page.getByRole('tab', { name: '비밀번호 재설정' }).click();
  await page.getByLabel('아이디', { exact: true }).fill(loginId);
  await page.getByRole('button', { name: '다음' }).click();
  await verifyPhone(page, { ...p, phone: phoneOf() });
  await expect(page.getByText('입력한 아이디와 본인인증 정보가 일치하지 않습니다', { exact: false })).toBeVisible();

  await page.waitForTimeout(31_000);
  await verifyPhone(page, p);
  await page.getByLabel('새 비밀번호', { exact: true }).fill('After2026ok');
  await page.getByLabel('새 비밀번호 확인').fill('After2026ok');
  await expectNoOverflow(page);
  await page.getByRole('button', { name: '비밀번호 바꾸기' }).click();
  await expect(page.getByText('비밀번호를 바꿨습니다')).toBeVisible();

  await page.getByRole('link', { name: '로그인하기' }).click();
  await page.waitForURL('**/login');
  await page.getByLabel('아이디').fill(loginId);
  await page.getByLabel('비밀번호').fill('After2026ok');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await page.waitForURL((u) => u.pathname === '/');
  expect(await page.evaluate(() => fetch('/api/me').then((r) => r.status))).toBe(200);
});

test('없는 계정이면 "가입 정보를 찾을 수 없습니다"', async ({ page }) => {
  await page.goto('/find-account');
  await verifyPhone(page, { name: `없음${uniq()}`, birth: '19900101', phone: phoneOf() });
  await expect(page.getByText('가입 정보를 찾을 수 없습니다')).toBeVisible();
});

test('로그인 ?next= 로 돌아가고, 상태 유지를 켜면 영구 쿠키', async ({ page, context }) => {
  await page.goto(`/login?next=${encodeURIComponent('/cart')}`);
  await expectNoOverflow(page);
  await page.getByLabel('아이디').fill('kim01');
  await page.getByLabel('비밀번호').fill('Sogae2026ok');
  await page.getByText('로그인 상태 유지').click();
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await page.waitForURL((u) => u.pathname === '/cart');
  const sid = (await context.cookies()).find((c) => c.name === 'sgb_sid');
  // 상태 유지 14일
  expect(sid?.expires ?? -1).toBeGreaterThan(Date.now() / 1000 + 13 * 86400);
  expect(sid?.expires ?? -1).toBeLessThan(Date.now() / 1000 + 15 * 86400);
});

test('?next=//evil.com 은 무시하고 사이트 안으로', async ({ page }) => {
  await page.goto(`/login?next=${encodeURIComponent('//evil.com')}`);
  await page.getByLabel('아이디').fill('lee01');
  await page.getByLabel('비밀번호').fill('Sogae2026ok');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await page.waitForURL((u) => u.pathname === '/');
  expect(new URL(page.url()).host).not.toContain('evil.com');
});
