import { expect, test } from '@playwright/test';
import { expectNoOverflow, phoneOf, uniq, verifyPhone } from './helpers';

test('추천 링크 가입 4단계 → 로그인 상태 → 로그아웃 → 다시 로그인', async ({ page }) => {
  const id = `e2e${uniq()}`;
  await page.goto('/r/kim01');
  await page.getByRole('link', { name: /일반 회원가입/ }).click();

  await page.getByText('전체 동의').click(); // ① 약관
  await page.getByRole('button', { name: '다음' }).click();
  await page.waitForURL('**/signup/verify');
  await expectNoOverflow(page);

  await verifyPhone(page, { name: `테스트${uniq()}`, birth: '19900101', phone: phoneOf() }); // ② 본인인증
  await expect(page.getByText('본인 확인이 끝났습니다')).toBeVisible();
  await page.getByRole('button', { name: '다음' }).click();
  await page.waitForURL('**/signup/account');

  await page.getByLabel('아이디 *').fill(id); // ③ 아이디·비밀번호
  await expect(page.getByText('사용할 수 있는 아이디입니다')).toBeVisible();
  await page.getByLabel('비밀번호 *').fill('Sogae2026ok');
  await page.getByLabel('비밀번호 확인 *').fill('Sogae2026ok');
  await page.getByRole('button', { name: '다음' }).click();
  await page.waitForURL('**/signup/referrer');

  await expect(page.getByText('자동 입력 · 변경 불가')).toBeVisible(); // ④ 추천인 (링크로 들어와 변경 불가)
  await page.getByRole('button', { name: '가입 완료' }).click();
  await page.waitForURL('**/signup/done');

  const me = await page.evaluate(() => fetch('/api/me').then((r) => r.json()));
  expect(me.data).toMatchObject({ roles: ['member'], memberType: 'GENERAL' });

  await page.evaluate(() => fetch('/api/auth/logout', { method: 'POST' }));
  await page.goto('/login');
  await page.getByLabel('아이디').fill(id);
  await page.getByLabel('비밀번호').fill('Sogae2026ok');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await page.waitForURL((u) => u.pathname === '/');
  expect(await page.evaluate(() => fetch('/api/me').then((r) => r.status))).toBe(200);
});

test('단계를 건너뛰면 처음 단계로 돌려보냄', async ({ page }) => {
  await page.goto('/signup/account');
  await page.waitForURL('**/signup/terms**');
  await expect(page.getByText('전체 동의')).toBeVisible();
});

test('로그인 실패 문구는 아이디 존재 여부를 드러내지 않음', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('아이디').fill('kim01');
  await page.getByLabel('비밀번호').fill('wrong-pass1');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  const a = await page.getByText(/아이디 또는 비밀번호가 맞지 않습니다/).textContent();
  await page.getByLabel('아이디').fill('nobody-zz9');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByText(/아이디 또는 비밀번호가 맞지 않습니다/)).toHaveText(a!);
});
