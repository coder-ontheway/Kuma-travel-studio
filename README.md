# KUMA AI 旅行創作工廠｜TRAVEL CONTENT CREATIVE STUDIO

把真實的旅行照片、影片與文字，轉換成可以直接發布到 Facebook 粉絲專頁的創意素材。

> 上傳旅行素材 → 選擇創作類型 → 編輯設計 → 產生 Facebook 貼文 → 下載完整成品 → 自行發布 Facebook

- **純瀏覽器運作**：沒有後端、沒有登入、沒有資料庫，素材不會上傳到任何伺服器。
- **不需要 AI 也能用**：所有基本創作功能都在瀏覽器完成，不需要 Claude、不需要任何付費 API。
- **AI 是選配**：透過可替換的 AI Provider Adapter 接上你自己的 AI 代理伺服器，API Key 永遠不會出現在網站前端。
- **一次性工具**：做完、下載、清除。不保存作品、不建立歷史紀錄。
- **只需 GitHub Pages**：所有第三方程式庫都已放在專案內，不依賴任何 CDN。

## 功能

| 模組 | 內容 | 狀態 |
|---|---|---|
| 1. 旅行電子雜誌 | 封面（3 種）、主題頁、景點專題、住宿／美食專題、交通行程、旅行心得、結尾頁 | ✅ 可用 |
| 2. 3D 立體微縮旅行世界 | 等角投影立體地台、地形、樹木、雪／溫泉蒸氣／櫻花／雲、地點標示、多景點路線、移軸照片卡 | ✅ 可用（非 AI 圖層設計；AI 生成場景需接 AI） |
| 3. 旅行視覺資訊圖 | 重點卡、清單排行、比較表、旅行路線、費用長條圖（自動加總） | ✅ 可用 |
| 4. 電影分鏡式旅行故事 | 四／六／九格分鏡、電影海報、預告片鏡頭、漫畫、連續劇情 | ✅ 可用（短影音輸出見模組 8） |
| 5. AI 旅行藝術明信片 | 7 種風格；無 AI 時以程式濾鏡製作並標示「非 AI 生成」 | ✅ 非 AI 版可用；AI 版需接 AI |
| 6. 旅行收藏卡 | 收藏卡、復古明信片、旅遊郵票、限定紀念卡、旅行護照卡，批次製作 | ✅ 可用 |
| 7. 旅行互動內容 | 猜地點、三選一、找細節、知識挑戰、二選一、冷知識、照片配對（題目圖＋答案圖） | ✅ 可用 |
| 8. 旅行短影音製作 | 照片／影片串接、字幕、轉場、片頭片尾、背景音樂、9:16／1:1／16:9 | ⚠️ 實驗功能（依瀏覽器輸出 MP4 或 WebM） |

另外：FB 文案創作中心（7 段文案、多版本、複製、TXT）、JPG／PNG 匯出、ZIP 完整素材包、清除本次素材。

## 快速開始

```bash
# 不需要安裝任何東西，只要有 Node.js（或任何靜態伺服器）
node tools/serve.mjs
# 打開 http://localhost:8080
```

也可以直接把整個資料夾放到 GitHub Pages，詳見 [docs/DEPLOY.md](docs/DEPLOY.md)。

## 文件

- [GitHub Pages 部署方式](docs/DEPLOY.md)
- [本機測試方式](docs/LOCAL_TEST.md)
- [AI API 選配設定與成本](docs/AI_SETUP.md)
- [函式庫與授權清單](docs/LICENSES.md)
- [功能完成度報告、測試結果、尚未實作清單](docs/REPORT.md)
- [不使用 Claude 的長期維護方式](docs/MAINTENANCE.md)

## 專案結構

```
index.html            入口（單頁應用，hash 路由）
css/app.css           介面樣式
js/app.js             主程式與路由
js/core/              狀態、素材處理、畫布排版、濾鏡、渲染、匯出、UI 工具
js/modules/           八大創作模組的版型（每個模組一個檔案）
js/views/             各頁面（首頁、上傳、創作、編輯器、文案、下載、設定、說明）
js/video/             短影音引擎與介面
js/copy/              FB 文案模板產生器
js/ai/adapter.js      AI Provider Adapter（可替換供應商）
vendor/jszip/         ZIP 程式庫（固定版本，隨專案部署）
proxy/                選配 AI 代理伺服器範例（Cloudflare Workers）
tests/                自動化驗收測試（Playwright）
tools/                本機伺服器、vendor 更新腳本
```
