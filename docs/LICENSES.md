# 函式庫與授權清單

## 隨網站部署（瀏覽器實際載入）

| 名稱 | 版本 | 授權 | 位置 | 用途 |
|---|---|---|---|---|
| JSZip | 3.10.1 | MIT 或 GPLv3 雙授權（本專案依 MIT 使用） | `vendor/jszip/jszip.min.js`，授權全文 `vendor/jszip/LICENSE.markdown` | 產生 ZIP 素材包 |
| └ pako（JSZip 內含） | 1.x | MIT（含 zlib 授權部分） | 打包在 jszip.min.js 內 | 壓縮 |
| └ lie、immediate、setimmediate、readable-stream 等（JSZip 內含） | — | MIT | 打包在 jszip.min.js 內 | Promise／串流相容層 |

除此之外，網站沒有使用任何第三方程式碼、CDN、追蹤或分析服務。

## 字型、圖片、音樂

- **字型**：使用裝置內建的中文字型（例如 macOS／iOS 的 PingFang、Windows 的微軟正黑體、Android 的 Noto Sans CJK）。專案未附帶任何字型檔，因此成品字型會依製作的裝置略有不同。
- **圖示**：`assets/icon.svg` 為本專案自繪。
- **音樂**：專案不附帶任何音樂。短影音的背景音樂由使用者自行選擇檔案，請確認你有使用權。
- 所有版面、紋理、等角地台、濾鏡皆為程式繪製。

## 只在開發／測試時使用（不會部署到網站）

| 名稱 | 版本 | 授權 | 用途 |
|---|---|---|---|
| @playwright/test | 1.66.0 | Apache-2.0 | 自動化驗收測試 |
| jszip（npm 套件） | 3.10.1 | MIT / GPLv3 | `npm run vendor` 複製到 `vendor/` |

## 選配 AI 代理（`proxy/`，部署在 Cloudflare，不在 GitHub Pages）

| 名稱 | 版本 | 授權 | 用途 |
|---|---|---|---|
| @anthropic-ai/sdk | 1.20.0 | MIT | 呼叫 Claude |
| wrangler | 4.173.1 | MIT 或 Apache-2.0 | 部署 Cloudflare Workers（開發工具） |

## 本專案自身授權

目前 `package.json` 標示為 `UNLICENSED`（尚未選擇開源授權）。若 repo 是公開的，別人可以看到程式碼，但沒有授權就不能合法重用。若想開放，可在 repo 新增 `LICENSE` 檔（例如 MIT）。
