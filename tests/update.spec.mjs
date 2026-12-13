// 自動更新：伺服器上有新版本時，網站會更新快取並只重新載入一次
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const local = JSON.parse(readFileSync('version.json', 'utf8'));

test('版本相同時不重新載入', async ({ page }) => {
  let loads = 0;
  page.on('load', () => loads++);
  await page.goto('/');
  await expect(page.locator('#app-version')).toHaveText(`版本 ${local.version}`);
  await page.waitForTimeout(1500);
  expect(loads).toBe(1);
});

test('有新版本時：重新下載程式檔、重新載入一次、不會無限循環', async ({ page }) => {
  const refetched = [];
  await page.route('**/version.json*', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 'newversion01', files: local.files }) }));
  page.on('request', (r) => {
    if (r.url().includes('/js/video/engine.js')) refetched.push(r.headers()['cache-control'] || r.headers()['pragma'] || 'normal');
  });
  let loads = 0;
  page.on('load', () => loads++);
  await page.goto('/');
  await expect.poll(() => loads, { timeout: 10_000 }).toBe(2);
  await page.waitForTimeout(2000);
  expect(loads).toBe(2); // 只重新載入一次
  expect(await page.evaluate(() => sessionStorage.getItem('kuma.updatedTo'))).toBe('newversion01');
  expect(refetched.length).toBeGreaterThanOrEqual(1);
  await expect(page.locator('.module-card')).toHaveCount(8);
});
