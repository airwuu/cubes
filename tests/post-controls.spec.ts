import { test, expect } from '@playwright/test';
test.use({ launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {} });
const base = process.env.JOURNAL_TEST_URL || 'http://localhost:4321';
test('post controls collapse and search all published content', async ({ page, request }) => {
 const response = await request.get(`${base}/search.json`);
 expect(response.ok()).toBeTruthy();
 const posts = await response.json();
 expect(posts.length).toBeGreaterThan(0);
 await page.goto(`${base}${posts[0].url}?reader=projected`);
 const controls=page.locator('.glass-controls');
 await expect(controls).toBeVisible();
 await page.locator('.reader-scroll').evaluate(el=>{el.scrollTop=400;});
 await expect(controls).toHaveClass(/collapsed/);
 await page.getByRole('button',{name:'Expand reading controls'}).click();
 await expect(controls).not.toHaveClass(/collapsed/);
 await page.getByRole('button',{name:'Search all posts',exact:true}).click();
 await expect(page.getByRole('dialog')).toBeVisible();
 await page.locator('#global-search').fill('no-match-xyz-123456');
 await expect(page.locator('.global-search-status')).toHaveText('0 posts found');
 await page.locator('#global-search').fill(posts[0].title);
 await expect(page.locator('.global-search-results a').first()).toContainText(posts[0].title);
 await expect(page.locator('.global-search-results a').first().locator('strong mark').first()).toBeVisible();
 const themeBeforeSearch=await page.locator('html').getAttribute('data-theme');
 await page.locator('.glass-theme').click();
 await expect(page.locator('html')).toHaveAttribute('data-theme',themeBeforeSearch==='dark'?'light':'dark');
 await expect(page.getByRole('dialog')).toBeVisible();
 await page.locator('.glass-top').click();
 await expect.poll(()=>page.locator('.reader-scroll').evaluate(el=>el.scrollTop)).toBe(0);
 await expect(page.getByRole('dialog')).toBeVisible();
 await page.locator('.reader-scroll').dispatchEvent('click');
 await expect(page.getByRole('dialog')).toBeHidden();
 await page.getByRole('button',{name:'Search all posts',exact:true}).click();

 await page.keyboard.press('Escape');
 await expect(page.getByRole('dialog')).toBeHidden();
 await expect(page.getByRole('button',{name:'Search all posts',exact:true})).toBeFocused();
 const before=await page.locator('html').getAttribute('data-theme');
 await page.locator('.glass-theme').click();
 await expect(page.locator('html')).toHaveAttribute('data-theme',before==='dark'?'light':'dark');
});

test('blog and tag pages share floating controls with matching sidebar size', async ({ page }) => {
 await page.setViewportSize({width:390,height:844});
 for (const path of ['/blog/', '/tags/', '/tags/tech/']) {
  await page.goto(`${base}${path}?reader=projected`);
  await expect(page.locator('.glass-controls')).toBeVisible();
  await expect(page.locator('.sidebar-reopen')).toBeVisible();
  const sizes=await page.evaluate(()=>{
   const sidebar=document.querySelector('.sidebar-reopen')!;
   const controls=document.querySelector('.glass-controls')!;
   const icon=sidebar.querySelector('svg')!;
   return {sidebar:getComputedStyle(sidebar).height,controls:getComputedStyle(controls).height,icon:getComputedStyle(icon).height,rightIcon:getComputedStyle(controls.querySelector('svg')!).height,bar:getComputedStyle(document.querySelector('.reader-bar')!).position};
  });
  expect(sizes.sidebar).toBe(sizes.controls);
  expect(sizes.icon).toBe(sizes.rightIcon);
  expect(sizes.bar).toBe('absolute');
  await page.getByRole('button',{name:'Search all posts',exact:true}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.locator('.sidebar-reopen').click();
  await expect(page.locator('.journal-sidebar')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
 }
});
