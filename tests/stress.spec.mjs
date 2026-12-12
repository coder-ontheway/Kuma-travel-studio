// 大量照片處理：60 張 4000×3000 JPG
import { test, expect } from '@playwright/test';
import { statSync, readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { makeImages } from './helpers.mjs';

test('大量照片：60 張 4000×3000 上傳、製作、ZIP', async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto('/#/upload');
  const files = await makeImages(page, 60, { w: 4000, h: 3000, prefix: 'bignoise', noise: true });
  const totalMB = files.reduce((s, f) => s + statSync(f).size, 0) / 1e6;
  const t0 = Date.now();
  await page.setInputFiles('#file-input', files);
  await expect(page.locator('.asset')).toHaveCount(60, { timeout: 300_000 });
  await expect(page.locator('#upload-progress .progress-wrap')).toHaveCount(0, { timeout: 30_000 });
  const uploadSec = (Date.now() - t0) / 1000;
  const heap1 = await page.evaluate(() => performance.memory?.usedJSHeapSize / 1e6);
  const t1 = Date.now();
  await page.goto('/#/editor/collectible');
  await expect(page.locator('.page-item')).toHaveCount(12);
  await page.goto('/#/editor/magazine');
  await expect(page.locator('.page-item')).toHaveCount(8);
  await page.goto('/#/export');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 300_000 }), page.locator('#zip-btn').click()]);
  const buf = readFileSync(await dl.path());
  const zipSec = (Date.now() - t1) / 1000;
  const zip = await JSZip.loadAsync(buf);
  const imgs = Object.keys(zip.files).filter((n) => /\.jpg$/.test(n));
  expect(imgs.length).toBe(20);
  const heap2 = await page.evaluate(() => performance.memory?.usedJSHeapSize / 1e6);
  const cache = await page.evaluate(async () => 0);
  test.info().annotations.push({ type: 'stress', description: `60 張 4000×3000（共 ${totalMB.toFixed(0)} MB）上傳處理 ${uploadSec.toFixed(1)} 秒；製作＋ZIP（20 張）${zipSec.toFixed(1)} 秒、${(buf.length / 1e6).toFixed(1)} MB；JS heap ${heap1?.toFixed(0)}→${heap2?.toFixed(0)} MB` });
  void cache;
});
