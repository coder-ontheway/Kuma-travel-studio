// 模擬 GitHub Pages：網站放在子路徑（/kuma-travel-studio/）下也能正常運作
import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

test('GitHub Pages 子路徑部署', async ({ page }) => {
  const root = resolve('..');
  const name = resolve('.').split('/').pop();
  const srv = spawn('node', [resolve('tools/serve.mjs'), '8790'], { env: { ...process.env, ROOT: root } });
  await new Promise((r) => setTimeout(r, 800));
  try {
    await page.goto(`http://localhost:8790/${name}/`);
    await expect(page.locator('.module-card')).toHaveCount(8);
    await page.goto(`http://localhost:8790/${name}/#/editor/magazine`);
    await expect(page.locator('.page-item')).toHaveCount(8);
    expect(await page.evaluate(() => typeof window.JSZip)).toBe('function');
  } finally {
    srv.kill();
  }
});
