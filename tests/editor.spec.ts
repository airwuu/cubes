import { test, expect } from '@playwright/test';
const base = process.env.JOURNAL_TEST_URL || 'http://localhost:4321';
test('editor previews unsaved Markdown and existing posts without a cover', async ({ page }) => {
  await page.goto(`${base}/__editor/`);
  await page.locator('.cm-content').fill('## A heading\n\n**Live Markdown**');
  await expect(page.locator('#preview-body strong')).toHaveText('Live Markdown');
  await expect(page.locator('#preview-cover .cover-placeholder')).toContainText('No cover image');
  await expect(page.locator('#posts option').nth(1)).toBeAttached();
  await page.locator('#posts').selectOption({ index: 1 });
  await expect(page.locator('#preview-body')).not.toContainText('Live Markdown');
  await expect(page.locator('#preview-body')).not.toContainText('Start writing');
  await expect(page.locator('#preview-status')).toBeEmpty();
});

test('preview cover and prose share the article column at different pane widths', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto(`${base}/__editor/`);
  for (const fullPreview of [false, true]) {
    if (fullPreview) await page.locator('#preview-toggle').click();
    const article = await page.locator('.journal-article').boundingBox();
    const cover = await page.locator('#preview-cover').boundingBox();
    const prose = await page.locator('#preview-body').boundingBox();
    expect(article).not.toBeNull();
    expect(cover).not.toBeNull();
    expect(prose).not.toBeNull();
    expect(Math.abs(cover!.width - prose!.width)).toBeLessThan(1);
    expect(Math.abs(cover!.x - prose!.x)).toBeLessThan(1);
    expect(Math.abs(article!.width - prose!.width)).toBeLessThan(1);
  }
});
