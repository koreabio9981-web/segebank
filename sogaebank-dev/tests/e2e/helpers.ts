import { expect, type Page } from '@playwright/test';

/** 휴대폰 폭에서 가로로 넘치지 않는지 */
export async function expectNoOverflow(page: Page) {
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(o.sw, `가로 넘침 ${o.sw} > ${o.cw}`).toBeLessThanOrEqual(o.cw);
}

/** 테스트마다 겹치지 않는 휴대폰 번호·아이디 */
export const uniq = () => `${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 1e3)}`;
export const phoneOf = () => `010${String(Date.now()).slice(-4)}${String(Math.floor(Math.random() * 1e4)).padStart(4, '0')}`;

/** 가짜 본인인증 (인증번호 123456) */
export async function verifyPhone(page: Page, p: { name: string; birth: string; phone: string }) {
  await page.getByLabel('이름').fill(p.name);
  await page.getByLabel('생년월일 8자리').fill(p.birth);
  await page.locator('label', { hasText: 'SKT' }).click();
  await page.getByLabel('휴대폰 번호').fill(p.phone);
  await page.getByRole('button', { name: '인증번호 받기' }).click();
  await page.getByLabel('인증번호', { exact: true }).fill('123456');
  await page.getByRole('button', { name: '확인', exact: true }).click();
}
