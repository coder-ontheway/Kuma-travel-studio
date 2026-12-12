# GitHub Pages 部署方式

本網站是純靜態網站（HTML／CSS／JavaScript），不需要建置步驟、不需要後端。

## 方法一：從分支部署（最簡單，推薦）

1. 確認 repo 是 **Public**（GitHub 免費方案的 Pages 只支援公開 repo）。
2. 進入 repo 的 **Settings → Pages**。
3. **Source** 選 **Deploy from a branch**。
4. **Branch** 選 `main`，資料夾選 `/ (root)`，按 **Save**。
5. 約 1–2 分鐘後，網址會是：`https://<你的帳號>.github.io/<repo 名稱>/`
   - 例如：`https://coder-ontheway.github.io/kuma-travel-studio/`

專案根目錄已有 `.nojekyll`，GitHub 不會用 Jekyll 處理檔案。

## 更新網站

直接把修改推到 `main` 分支，GitHub Pages 會自動重新部署。

## 部署注意事項

- 所有路徑都是相對路徑，放在子路徑（`/repo 名稱/`）下也能正常運作（已有自動化測試驗證）。
- 第三方程式庫（JSZip）已放在 `vendor/`，不依賴任何 CDN。
- 網站沒有任何後端。GitHub Pages 不能執行伺服器程式，所以 **AI 代理必須另外部署**（見 [AI_SETUP.md](AI_SETUP.md)）；不部署也完全不影響基本功能。
- `tests/`、`proxy/`、`tools/` 資料夾也會被 Pages 公開，但它們不含任何金鑰，網站也不會載入它們。

## 自訂網域（選填）

Settings → Pages → Custom domain 填入你的網域，並在 DNS 設定 CNAME 指向 `<你的帳號>.github.io`。
若之後使用 AI 代理，記得把代理的 `ALLOWED_ORIGIN` 改成新網域。
