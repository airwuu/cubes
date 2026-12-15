import { test, expect } from '@playwright/test';
import { rm } from 'node:fs/promises';
const base = process.env.JOURNAL_TEST_URL || 'http://localhost:4321';
test('saving draft changes updates blog visibility in both directions', async ({ request }) => {
  const slug = `publishing-test-${Date.now()}`;
  let revision: string | undefined;
  try {
    for (const draft of [false, true, false]) {
      const response = await request.post(`${base}/__editor/api`, {
        headers: { Origin: base },
        data: { slug, revision, meta: { title: slug, description: 'Publishing regression test', date: '2026-01-01', tags: [], draft }, body: 'Test post.' },
      });
      expect(response.ok()).toBeTruthy();
      revision = (await response.json()).revision;
      await expect.poll(async () => (await (await request.get(`${base}/blog/`)).text()).includes(`/blog/${slug}/`)).toBe(!draft);
    }
  } finally {
    await rm(`src/content/blog/${slug}`, { recursive: true, force: true });
  }
});
