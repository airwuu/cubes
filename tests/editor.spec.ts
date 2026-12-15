import { test, expect } from '@playwright/test';
const base = process.env.JOURNAL_TEST_URL || 'http://localhost:4321';
test('editor previews unsaved Markdown and existing posts without a cover', async ({ page }) => {
  await page.goto(`${base}/__editor/`);
  await page.locator('.cm-content').fill('## A heading\n\n**Live Markdown**');
  await expect(page.locator('#preview-body strong')).toHaveText('Live Markdown');
  await expect(page.locator('#preview-cover')).toBeEmpty();
  await expect(page.locator('#posts option').nth(1)).toBeAttached();
  await page.locator('#posts').selectOption({ index: 1 });
  await expect(page.locator('#preview-body')).not.toContainText('Live Markdown');
  await expect(page.locator('#preview-body')).not.toContainText('Start writing');
  await expect(page.locator('#preview-status')).toBeEmpty();
});
