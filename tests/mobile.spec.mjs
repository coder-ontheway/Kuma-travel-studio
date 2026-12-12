// 手機版（iPhone 13 尺寸、觸控模擬；以 Chromium 模擬，非實機 Safari）
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { makeImages } from './helpers.mjs';
import { imageSize } from './imgsize.mjs';

const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test('手機版：開啟、上傳、編輯、下載、無水平捲動', async ({ page }) => {
  await page.goto('/');
  expect(await noHScroll(page)).toBe(true);
  await page.goto('/#/upload');
  const files = await makeImages(page, 6, { w: 3024, h: 4032, prefix: 'phone' });
  await page.setInputFiles('#file-input', files);
  await expect(page.locator('.asset')).toHaveCount(6, { timeout: 60_000 });
  expect(await noHScroll(page)).toBe(true);
  await page.locator('.asset').nth(1).getByRole('button', { name: '往前移' }).tap();
  for (const m of ['magazine', 'infographic', 'storyboard', 'collectible', 'miniature']) {
    await page.goto(`/#/editor/${m}`);
    await expect(page.locator('.preview-canvas')).toBeVisible();
    await page.waitForTimeout(500);
    expect(await noHScroll(page), m).toBe(true);
  }
  await page.screenshot({ path: 'test-results/mobile-editor.png', fullPage: false });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '⬇ 本頁 JPG' }).tap()]);
  expect(imageSize(readFileSync(await dl.path()))).toEqual({ type: 'jpg', w: 1080, h: 1350 });
  await page.goto('/#/copy');
  expect(await noHScroll(page)).toBe(true);
  await page.goto('/#/export');
  expect(await noHScroll(page)).toBe(true);
  await page.screenshot({ path: 'test-results/mobile-export.png', fullPage: true });
});
