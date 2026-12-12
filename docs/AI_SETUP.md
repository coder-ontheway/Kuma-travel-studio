# AI API 選配設定與成本

> **網站本身完全不需要 AI。** 只有在你想要「AI 文案改寫」或「AI 生圖（藝術明信片、AI 微縮場景）」時才需要這份文件。

## 為什麼需要「代理伺服器」

- GitHub Pages 只能放靜態檔案，**不能執行後端程式**，也不能安全保存 API Key。
- 任何寫在網頁前端的 API Key 都會被任何訪客看到並盜用，所以本專案**絕不**在前端保存供應商金鑰。
- 解法：另外部署一個很小的「AI 代理」（本專案提供 Cloudflare Workers 範例 `proxy/`）。金鑰只以 Secret 存在代理裡，網站只知道代理的網址。

```
瀏覽器（GitHub Pages） ──HTTPS──▶ 你的 AI 代理（Cloudflare Worker，持有金鑰） ──▶ Claude / OpenAI
```

網站的「AI 設定」頁只保存三樣東西到瀏覽器 localStorage：代理網址、顯示名稱、選填的存取密碼。按「清除 AI 設定」即可刪除。

## 部署步驟（Cloudflare Workers，約 10 分鐘）

需要：Node.js 18+、一個免費 Cloudflare 帳號、Anthropic API Key（文字）、OpenAI API Key（圖片，選填）。

```bash
cd proxy
npm install
npx wrangler login                      # 開瀏覽器登入 Cloudflare

# 1. 設定金鑰（會提示你貼上，不會寫進任何檔案）
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put OPENAI_API_KEY   # 需要 AI 圖片時才設
npx wrangler secret put ACCESS_CODE      # 強烈建議：自訂一組存取密碼，防止他人盜用你的代理

# 2. 編輯 wrangler.toml 的 ALLOWED_ORIGIN
#    改成你的 GitHub Pages 網址，例如 https://你的帳號.github.io（不含路徑）

# 3. 部署
npx wrangler deploy
# 完成後會顯示網址，例如 https://kuma-ai-proxy.你的子網域.workers.dev
```

接著打開網站 → 右上角「AI 設定」→ 貼上代理網址、填存取密碼 → 按「測試連線」。成功後，編輯器中的 AI 功能才會出現可用按鈕；未設定時一律顯示「未設定」，不會假裝可用。

本機試跑代理：`cd proxy && npx wrangler dev`（網址 `http://localhost:8787`，代理已允許 localhost 來源）。

## 可設定的變數

| 名稱 | 種類 | 說明 |
|---|---|---|
| `ANTHROPIC_API_KEY` | Secret | Claude 文字模型金鑰。未設定時 `/v1/text` 回傳 501 |
| `OPENAI_API_KEY` | Secret | OpenAI 圖片模型金鑰。未設定時 `/v1/image` 回傳 501 |
| `ACCESS_CODE` | Secret（選填） | 存取密碼，網站以 `X-Kuma-Access` 標頭送出 |
| `ALLOWED_ORIGIN` | 變數 | 允許的網站來源，多個以逗號分隔 |
| `CLAUDE_MODEL` | 變數 | 預設 `claude-opus-5-5`；想省錢可改 `claude-haiku-5-5` |
| `OPENAI_IMAGE_MODEL` | 變數 | 預設 `gpt-image-1` |

## 成本估算（2026 年 12 月，以官方價目為準）

| 項目 | 單價 | 每次約略成本 |
|---|---|---|
| Claude Opus 5.5 文案（約 1.5K 輸入 + 1K 輸出 tokens） | US$4 / 百萬輸入、US$20 / 百萬輸出 | 約 US$0.03 |
| Claude Haiku 5.5 文案（同上） | US$0.10 / 百萬輸入、US$0.50 / 百萬輸出 | 約 US$0.001 |
| OpenAI 圖片 1024×1024 | 依品質（low / medium / high）不同 | 約 US$0.01–0.20 |
| Cloudflare Workers 免費方案 | 每日 10 萬次請求 | US$0 |

舉例：每週做 3 篇貼文、每篇 AI 文案 3 次＋AI 圖 4 張（medium），每月約 US$1–3。
圖片價格變動較快，請以 OpenAI 與 Anthropic 官方價目頁為準。建議在供應商後台設定每月用量上限。

## 隱私

- 只有你按下 AI 按鈕並在確認視窗同意後，才會傳送資料。確認視窗會列出要傳送的內容（例如：旅行標題、景點、故事文字；AI 生圖時是那一張照片的縮小版）。
- 沒有按 AI 按鈕的素材永遠不會離開瀏覽器。
- 送到代理後，資料會轉給 Anthropic / OpenAI 處理，適用其資料政策。代理本身不保存任何內容。

## 更換 AI 供應商

網站與代理之間是固定的小介面，換供應商只要改代理，不用改網站：

| 端點 | 請求 | 回應 |
|---|---|---|
| `GET /v1/health` | — | `{ ok, provider, capabilities: { text, image, video } }` |
| `POST /v1/text` | `{ task, prompt, system }` | `{ text, provider }` |
| `POST /v1/image` | `{ prompt, style, size, image? }`（image 為 base64） | `{ image, mime, provider }` |

- 改寫 `proxy/worker.js` 裡的 `textProvider()` / `imageProvider()` 就能接 Gemini、本機模型或其他服務。
- 也可以用任何後端（Vercel、自架 Node、Python）實作同樣三個端點。
- 前端對應程式在 `js/ai/adapter.js`（`NoneProvider`、`HttpProxyProvider`）。若要新增其他前端連線方式，新增一個實作 `health() / text() / image()` 的 Provider 類別即可。

## 尚未支援

- AI 影片生成：介面保留 `capabilities.video`，但網站與代理都沒有實作，網站不會顯示可用。
