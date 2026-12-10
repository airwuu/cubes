import { test, expect } from '@playwright/test';
const base = process.env.JOURNAL_TEST_URL || 'http://localhost:4321';
test('search and theme preference survive navigation', async ({ page }) => {
  await page.goto(`${base}/blog/?reader=projected`);
  await page.locator('#post-search').fill('no-matching-post-xyz');
  await expect(page.locator('.search-status')).toContainText('No posts found');
  await expect(page.locator('.post-list li:visible')).toHaveCount(0);
  await page.locator('.clear-search').click();
  await expect(page.locator('.post-list li').first()).toBeVisible();
  await page.locator('.theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
test('article focus retains reading position and can be exited', async ({ page }) => {
  await page.goto(`${base}/blog/?reader=projected`);
  await page.locator('.post-list li a').first().click();
  await page.locator('.reader-scroll').evaluate(el => { el.scrollTop = 200; });
  const position = await page.locator('.reader-scroll').evaluate(el => el.scrollTop);
  await page.locator('.focus-toggle').click();
  await expect(page.locator('.focus-toggle')).toHaveText('Exit focus');
  expect(await page.locator('.reader-scroll').evaluate(el => el.scrollTop)).toBeCloseTo(position, 0);
  await page.locator('.focus-toggle').click();
  await expect(page.locator('.focus-toggle')).toHaveText('Focus');
});
