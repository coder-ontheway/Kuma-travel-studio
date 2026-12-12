// AI 設定（選配）＋隱私與成本說明
import { h, toast, modal } from '../core/ui.js';
import { loadConfig, saveConfig, clearConfig, getProvider } from '../ai/adapter.js';

export function settingsView(main) {
  const cfg = loadConfig();
  const endpoint = h('input', { class: 'input', type: 'url', placeholder: 'https://your-ai-proxy.example.workers.dev', value: cfg.endpoint || '', id: 'ai-endpoint' });
  const label = h('input', { class: 'input', placeholder: '例：Claude 代理（顯示用）', value: cfg.label || '' });
  const access = h('input', { class: 'input', type: 'password', autocomplete: 'off', placeholder: '代理有設定 ACCESS_CODE 時才需要', value: cfg.accessCode || '' });
  const values = () => ({ provider: 'proxy', endpoint: endpoint.value.trim(), label: label.value.trim(), accessCode: access.value.trim() });
  const statusEl = h('p', { class: 'muted', id: 'ai-status' }, cfg.provider === 'proxy' && cfg.endpoint ? `目前使用：${cfg.endpoint}` : '目前狀態：未設定 AI（所有基本功能照常可用）');

  const test = async () => {
    saveConfig(values());
    statusEl.textContent = '測試連線中…';
    try {
      const r = await getProvider().health();
      saveConfig({ ...values(), label: label.value.trim() || r.provider, capabilities: r.capabilities });
      statusEl.textContent = `✔ 連線成功：${r.provider || '代理伺服器'}｜文字：${r.capabilities.text ? '可用' : '關閉'}｜圖片：${r.capabilities.image ? '可用' : '關閉'}｜影片：${r.capabilities.video ? '可用' : '未實作'}`;
      toast('AI 代理連線成功', 'ok');
    } catch (e) {
      statusEl.textContent = `✕ ${e.message}（設定已儲存，但目前無法使用）`;
      toast(e.message, 'error');
    }
  };

  main.append(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'OPTIONAL'), h('h1', {}, 'AI 設定（選配）'), h('p', {}, '不設定 AI 也能使用全部的基本創作功能。AI 只用於：AI 文案、AI 圖片生成／風格轉換。AI 影片生成目前尚未實作。')),
    h(
      'div',
      { class: 'settings-layout' },
      h(
        'div',
        { class: 'card' },
        h('h3', {}, '連接你自己的 AI 代理伺服器'),
        h('p', {}, '為了安全，網站不會在瀏覽器裡保存任何 API Key。請先部署專案內 proxy/ 資料夾的代理程式（例如 Cloudflare Workers 免費方案），把金鑰放在代理伺服器，再把代理網址填在下方。換 AI 供應商只要改代理設定，網站不用改。'),
        h('label', { class: 'field' }, h('span', {}, '代理網址'), endpoint),
        h('label', { class: 'field' }, h('span', {}, '名稱（選填）'), label),
        h('label', { class: 'field' }, h('span', {}, '代理存取密碼（選填）'), access),
        h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', onclick: test }, '儲存並測試連線'), h('button', { class: 'btn btn-ghost', onclick: () => (clearConfig(), (endpoint.value = ''), (statusEl.textContent = '已移除 AI 設定，網站回到免 AI 模式'), toast('已移除 AI 設定', 'ok')) }, '移除 AI 設定')),
        statusEl,
        h('p', { class: 'note' }, '只有代理網址與（選填的）代理存取密碼會存在這台裝置的瀏覽器（localStorage）；AI 供應商的 API Key 永遠只放在代理伺服器。'),
      ),
      h(
        'div',
        { class: 'card' },
        h('h3', {}, '隱私說明'),
        h('ul', { class: 'list' }, h('li', {}, '照片、影片只在你的瀏覽器處理，不會上傳。'), h('li', {}, '只有在你按下「AI 生成」並確認後，才會把畫面上列出的內容送到你設定的 AI 服務。'), h('li', {}, '網站沒有帳號、沒有資料庫、沒有雲端相簿，也不保存作品。')),
        h('h3', {}, '預估外部 AI 成本（以供應商官網為準）'),
        h(
          'table',
          { class: 'table' },
          h('thead', {}, h('tr', {}, h('th', {}, '用途'), h('th', {}, '每次大約'))),
          h(
            'tbody',
            {},
            h('tr', {}, h('td', {}, 'AI 文案（Claude Opus 5.5，約 1.5K 輸入＋1K 輸出 tokens）'), h('td', {}, '約 US$0.03')),
            h('tr', {}, h('td', {}, 'AI 文案（Claude Haiku 5.5，同上）'), h('td', {}, '約 US$0.001')),
            h('tr', {}, h('td', {}, 'AI 圖片 1024×1024（OpenAI 圖片模型，依品質）'), h('td', {}, '約 US$0.01–0.20')),
            h('tr', {}, h('td', {}, '代理伺服器（Cloudflare Workers 免費方案：每日 10 萬次請求）'), h('td', {}, 'US$0')),
          ),
        ),
        h('p', { class: 'muted small' }, '價格會變動，請在部署前查看各供應商官網的最新價格。'),
      ),
    ),
  );
}

// 傳送到外部 AI 前的明確確認
export function aiConsent({ items }) {
  const cfg = loadConfig();
  let host = '';
  try {
    host = new URL(cfg.endpoint).host;
  } catch {}
  return new Promise((resolve) => {
    let done = false;
    modal({
      title: '確認傳送到外部 AI 服務',
      body: h('div', {}, h('p', {}, `以下內容會傳送到你設定的 AI 代理伺服器（${host || '未知'}），再由它轉送給 AI 供應商：`), h('ul', { class: 'list' }, items.map((i) => h('li', {}, i))), h('p', { class: 'muted' }, '不會傳送其他照片或資料。AI 生成的內容可能有錯，發布前請自行確認。')),
      actions: [
        { label: '取消', onClick: () => ((done = true), resolve(false)) },
        { label: '同意並傳送', primary: true, onClick: () => ((done = true), resolve(true)) },
      ],
      onClose: () => !done && resolve(false),
    });
  });
}
