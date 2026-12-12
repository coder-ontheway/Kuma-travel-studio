import { defineConfig, devices } from '@playwright/test';

// 本機測試：npm test（會自動啟動靜態伺服器）
// 若已安裝 Chrome，可用環境變數 CHROME_PATH 指定執行檔；否則先執行 npx playwright install chromium
const launchOptions = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};

export default defineConfig({
  testDir: 'tests',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { baseURL: 'http://localhost:8766', acceptDownloads: true, launchOptions, locale: 'zh-TW' },
  webServer: { command: 'node tools/serve.mjs 8766', url: 'http://localhost:8766', reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 960 } }, testIgnore: /mobile/ },
    { name: 'mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' }, testMatch: /mobile/ },
  ],
});
