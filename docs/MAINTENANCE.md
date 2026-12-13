# 不使用 Claude 的長期維護方式

這個網站刻意做成「純檔案」：沒有建置步驟、沒有框架、沒有資料庫、沒有付費服務。Claude Pro 結束後，網站照常運作，你也可以自己修改。

## 網站會不會停止運作？

不會。只要 GitHub Pages 還在，網站就能用。它不呼叫任何外部服務（除非你自己設定了 AI 代理）。唯一需要長期留意的是瀏覽器更新，這類標準 API（Canvas、MediaRecorder、File API）非常穩定。

## 常見修改

| 想做的事 | 改哪裡 |
|---|---|
| 改文字、說明 | `js/views/*.js`（首頁 `home.js`、說明 `help.js`） |
| 改顏色、介面樣式 | `css/app.css`；成品配色在 `js/core/state.js` 的 `PALETTES` |
| 改文案模板 | `js/copy/generator.js` |
| 新增／修改版型 | `js/modules/` 裡對應模組，每個版型是一個 `{ id, name, slots, fields, render() }` 物件 |
| 新增模組 | 在 `js/modules/` 新增檔案，並在 `js/modules/index.js` 的 `MODULES` 登記 |
| 改輸出尺寸 | `js/core/state.js` 的 `RATIOS` |
| 換 AI 供應商 | 見 [AI_SETUP.md](AI_SETUP.md)「更換 AI 供應商」 |

修改後：

```bash
node tools/serve.mjs          # 打開 http://localhost:8080 檢查
npm run stamp                 # 更新版本號，讓使用者的瀏覽器自動抓到新版（沒有 Node 可略過，最多晚 10 分鐘更新）
git add -A && git commit -m "說明你改了什麼"
git push                      # GitHub Pages 約 1 分鐘後自動更新
```

也可以直接在 GitHub 網頁上按鉛筆圖示編輯檔案並 Commit，不需要電腦安裝任何東西。

## 跑測試（建議改完執行）

```bash
npm install
npx playwright install chromium    # 第一次需要
npm test
```

詳見 [LOCAL_TEST.md](LOCAL_TEST.md)。

## 更新 JSZip

```bash
npm install jszip@最新版本 --save-dev
npm run vendor     # 複製到 vendor/jszip/
npm test
```

## 出問題時

- 打開瀏覽器開發者工具（F12）的 Console 看錯誤訊息。
- 用 `git log` 找出改壞之前的版本，`git revert <commit>` 還原。
- 也可以用任何 AI 助手（不限 Claude）閱讀這個專案；檔案都是一般 JavaScript，有中文註解。

## 版本與快取

GitHub Pages 會讓瀏覽器快取程式檔約 10 分鐘。網站開啟時會比對 `version.json`，發現新版本就自動更新快取並重新載入一次（已有素材時只提示，不打斷）。
`npm run stamp` 會重新產生 `version.json` 和 `js/version.js`；`npm test` 會先檢查版本號是否已更新。頁尾會顯示目前版本號，方便確認手機是否已是新版。
