# 本機測試方式

## 只想在電腦上打開網站

需要 [Node.js](https://nodejs.org/)（18 以上）。不需要 `npm install`。

```bash
node tools/serve.mjs          # 預設 http://localhost:8080
node tools/serve.mjs 3000     # 指定連接埠
```

> 不能直接雙擊 `index.html` 開啟：瀏覽器基於安全限制，`file://` 不能載入 JavaScript 模組。
> 也可以使用任何靜態伺服器，例如 `python3 -m http.server 8080`。

### 用手機測試

1. 電腦與手機連同一個 Wi-Fi。
2. 電腦執行 `node tools/serve.mjs`，查詢電腦的區網 IP（例如 192.168.1.20）。
3. 手機開 `http://192.168.1.20:8080`。
   - 部分功能（例如分享到相簿、剪貼簿）在非 HTTPS 下可能受限；部署到 GitHub Pages 後就是 HTTPS。

## 自動化驗收測試

測試使用 [Playwright](https://playwright.dev/)（只在開發時需要，網站本身不需要）。

```bash
npm install                        # 安裝固定版本的測試工具
npx playwright install chromium    # 第一次需要下載測試用瀏覽器
npm test                           # 執行全部測試（約 1–2 分鐘）
```

若電腦已有 Chrome，也可以不下載瀏覽器：

```bash
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm test
```

測試內容：

| 檔案 | 內容 |
|---|---|
| `tests/acceptance.spec.mjs` | 20 項桌面驗收：開站、上傳、影片、排序／替換／刪除、雜誌、微縮、資訊圖、分鏡、收藏卡、明信片、互動內容、中文字、文案、解析度、ZIP 完整性、記憶體不足、AI 未設定／模擬代理、短影音、清除、無外部請求 |
| `tests/stress.spec.mjs` | 60 張 4000×3000 照片（約 285 MB）上傳、製作、打包 |
| `tests/mobile.spec.mjs` | iPhone 13 尺寸與觸控模擬（Chromium），檢查版面與下載 |
| `tests/pages.spec.mjs` | 模擬 GitHub Pages 子路徑部署 |

測試會自動封鎖所有外部網路，證明網站不依賴任何 AI、CDN 或資料庫。

## 手動測試清單（實機）

自動化測試無法取代實機，建議在 iPhone Safari 上手動確認：

- [ ] HEIC 照片可直接讀取（Safari 支援，Chrome 會顯示轉換提示）
- [ ] 「分享／存相簿」可把圖片存到照片 App
- [ ] ZIP 下載後可在「檔案」App 解壓縮
- [ ] 短影音錄製可完成並輸出 MP4
