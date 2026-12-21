import { expect, test } from '@playwright/test';
import { expectNoOverflow } from './helpers';

test('몰: 홈 → 카테고리 → 상품 상세 (PV 표시)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('추천 상품')).toBeVisible();
  await expectNoOverflow(page);

  // 건강 카테고리는 코웨이 상품(seed-coway)이 앞에 오므로 낮은 가격순으로 봄
  await page.goto('/category/건강?sort=price_asc');
  await expectNoOverflow(page);
  await page
    .getByRole('link', { name: /발 마사지기 프리미엄/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/p\/\d+/);
  await expect(page.getByRole('heading', { name: '발 마사지기 프리미엄' })).toBeVisible();
  await expect(page.getByText('990,000원').first()).toBeVisible();
  await expect(page.getByText('PV 630,000').first()).toBeVisible(); // floor(990,000 × 7 ÷ 11)
  await expectNoOverflow(page);
});

test('몰: 중개 상품은 PV 없음 + 통신판매중개 고지', async ({ page }) => {
  await page.goto('/p/205');
  await expect(page.getByText(/통신판매중개자로서 거래 당사자가 아니며/).first()).toBeVisible();
  await expect(page.getByText(/PV \d/)).toHaveCount(0);
});

test('몰: 숨김 상품은 404, 검색은 결과·빈 결과', async ({ page }) => {
  const res = await page.goto('/p/204');
  expect(res?.status()).toBe(404);
  await page.goto('/search?q=' + encodeURIComponent('김치'));
  await expect(page.getByText(/배추김치/).first()).toBeVisible();
  await page.goto('/search?q=' + encodeURIComponent('없는상품zz'));
  await expectNoOverflow(page);
});

test('몰: 머리글 로그인 상태 (로그아웃 → 로그인 → 마이페이지 → 로그아웃), 휴대폰은 메뉴 서랍', async ({ page }) => {
  await page.goto('/p/201');
  const menuBtn = page.getByRole('button', { name: '메뉴 열기' });
  const mobile = await menuBtn.isVisible();
  // PC 는 머리글, 휴대폰은 서랍에서 확인
  const area = async () => {
    if (!mobile) return page.getByRole('navigation', { name: '회원 메뉴' });
    await menuBtn.click();
    return page.getByRole('dialog', { name: '메뉴' });
  };

  let a = await area();
  await expect(a.getByRole('link', { name: '로그인' })).toHaveAttribute('href', '/login?next=%2Fp%2F201');
  await expect(a.getByRole('link', { name: '회원가입' })).toBeVisible();
  await expect(a.getByRole('button', { name: '로그아웃' })).toHaveCount(0);
  await expectNoOverflow(page);

  expect((await page.request.post('/api/auth/login', { data: { loginId: 'kim01', password: 'Sogae2026ok' } })).status()).toBe(200);
  await page.goto('/');
  a = await area();
  await expect(a.getByText('김민수').first()).toBeVisible();
  await expect(a.getByRole('button', { name: '로그아웃' })).toBeVisible();
  await expectNoOverflow(page);
  await a.getByRole('link', { name: '마이페이지' }).click();
  await expect(page).toHaveURL(/\/mypage$/);
  await expect(page.getByText('kim01')).toBeVisible();
  await expect(page.getByRole('button', { name: '비밀번호 바꾸기' })).toBeVisible();
  await expectNoOverflow(page);

  await page.locator('main').getByRole('button', { name: '로그아웃' }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fmypage$/);
});
