import { test, expect } from '@playwright/test';
const base = process.env.JOURNAL_TEST_URL || 'http://localhost:4321';
test('editor previews unsaved Markdown and existing posts without a cover', async ({ page }) => {
  await page.goto(`${base}/__editor/`);
  await page.locator('.cm-content').fill('## A heading\n\n**Live Markdown**');
  await expect(page.locator('#preview-body strong')).toHaveText('Live Markdown');
  await expect(page.locator('#preview-cover .cover-placeholder')).toContainText('No cover image');
  await expect(page.locator('#posts option').nth(1)).toBeAttached();
  page.once('dialog', dialog => dialog.accept());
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

test('Mermaid diagrams render, report syntax errors, and recover', async ({ page }) => {
  await page.goto(`${base}/__editor/`);
  await page.getByRole('button', { name: 'Diagram', exact: true }).click();
  await expect(page.locator('#preview-body .mermaid-output svg')).toBeVisible({ timeout: 30000 });
  const firstId = await page.locator('#preview-body svg').getAttribute('id');
  await page.locator('#editor-theme').click();
  await expect(page.locator('#preview-body svg')).not.toHaveAttribute('id', firstId!);
  await page.locator('.cm-content').fill('```mermaid\nnot a diagram\n```');
  await expect(page.locator('.mermaid-error')).toContainText('Could not render diagram');
  await page.locator('.cm-content').fill('```mermaid\nsequenceDiagram\nAlice->>Bob: Hello\n```\n\n```js\nconst x = 1;\n```');
  await expect(page.locator('#preview-body .mermaid-output svg')).toBeVisible();
  await expect(page.locator('.mermaid-error')).toHaveCount(0);
  await expect(page.locator('#preview-body .expressive-code')).toBeVisible();
});

test('callouts preview while empty and after adding content', async ({ page }) => {
  await page.goto(`${base}/__editor/`);
  await page.getByRole('button', { name: 'Callout', exact: true }).click();
  await expect(page.locator('#preview-body details[data-callout="note"]')).toBeVisible();
  await expect(page.locator('#preview-status')).toBeEmpty();
  await page.locator('.cm-content').fill(':::tip[Remember]\n**Save** your work.\n:::');
  await expect(page.locator('#preview-body summary')).toContainText('Remember');
  await expect(page.locator('#preview-body details strong')).toHaveText('Save');
  await expect(page.locator('#preview-status')).toBeEmpty();
});

test('restoring a post keeps its document selected when the post list loads later', async ({ page }) => {
  await page.goto(`${base}/__editor/`);
  await expect(page.locator('#posts option').nth(1)).toBeAttached();
  await page.locator('#posts').selectOption({ index: 1 });
  const slug = await page.locator('#posts').inputValue();
  await page.locator('.cm-content').fill('Recovered document text');
  await page.waitForTimeout(800);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/__editor/api', async route => {
    if (route.request().method() === 'GET') await gate;
    await route.continue();
  });
  await page.reload();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.locator('#posts')).toHaveValue(slug);
  release();
  await expect(page.locator('#posts option')).not.toHaveCount(2);
  await expect(page.locator('#posts')).toHaveValue(slug);
  await expect(page.locator('[name="slug"]')).toHaveValue(slug);
  await expect(page.locator('[name="slug"]')).toHaveAttribute('readonly', '');
  await expect(page.locator('.cm-content')).toContainText('Recovered document text');
  await page.locator('#write-title').fill('Updated title');
  await expect(page.locator('[name="slug"]')).toHaveValue(slug);
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('#posts').selectOption('');
  await expect(page.locator('#posts')).toHaveValue(slug);
});
