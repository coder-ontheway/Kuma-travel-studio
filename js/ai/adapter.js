// AI Provider Adapter
// -------------------------------------------------------------
// 網站本身不綁定任何一家 AI 供應商，也不在前端存放任何 API Key。
// 想使用 AI 時，自行部署一個「AI 代理伺服器」（範例見 /proxy），
// 再把代理網址填到「AI 設定」。代理伺服器負責保管金鑰並轉呼叫
// Claude、OpenAI、Gemini 或其他服務；要換供應商只要改代理設定。
//
// 代理伺服器需提供以下 HTTP 介面（JSON）：
//   GET  {endpoint}/v1/health  -> { ok, provider, capabilities: { text, image, video } }
//   POST {endpoint}/v1/text    <- { task, prompt, system }      -> { text, provider }
//   POST {endpoint}/v1/image   <- { prompt, style, size, image } -> { image (base64 PNG/JPG), mime, provider }
//
// 新增其他連線方式時，只要在 PROVIDERS 加一個實作相同方法的物件即可。

const KEY = 'kuma.ai.config';

class NoneProvider {
  id = 'none';
  name = '未設定（只使用免 AI 功能）';
  capabilities = { text: false, image: false, video: false };
  async health() {
    return { ok: false, reason: '尚未設定 AI 服務' };
  }
  async generateText() {
    throw new AIError('尚未設定 AI 服務。所有基本創作功能仍可正常使用。', 'NOT_CONFIGURED');
  }
  async generateImage() {
    throw new AIError('尚未設定 AI 服務。所有基本創作功能仍可正常使用。', 'NOT_CONFIGURED');
  }
  async generateVideo() {
    throw new AIError('AI 影片生成尚未實作。', 'NOT_IMPLEMENTED');
  }
}

class HttpProxyProvider {
  id = 'proxy';
  name = '自架 AI 代理伺服器';
  constructor(cfg) {
    this.endpoint = String(cfg.endpoint || '').replace(/\/+$/, '');
    this.capabilities = cfg.capabilities || { text: true, image: true, video: false };
    this.label = cfg.label || '';
    this.accessCode = cfg.accessCode || '';
  }
  async #call(path, body, timeoutMs = 120000) {
    if (!/^https:\/\//i.test(this.endpoint) && !/^http:\/\/(localhost|127\.0\.0\.1)/i.test(this.endpoint)) {
      throw new AIError('代理網址必須是 https://（本機測試可用 http://localhost）', 'BAD_ENDPOINT');
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(this.endpoint + path, {
        method: body ? 'POST' : 'GET',
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(this.accessCode ? { 'X-Kuma-Access': this.accessCode } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl.signal,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new AIError(json.error || `AI 服務回應錯誤（HTTP ${res.status}）`, 'HTTP');
      return json;
    } catch (e) {
      if (e instanceof AIError) throw e;
      if (e.name === 'AbortError') throw new AIError('AI 服務逾時，請稍後再試。', 'TIMEOUT');
      throw new AIError('無法連線到 AI 代理伺服器，請檢查網址或網路。', 'NETWORK');
    } finally {
      clearTimeout(t);
    }
  }
  async health() {
    const j = await this.#call('/v1/health', null, 15000);
    if (j.capabilities) this.capabilities = { ...this.capabilities, ...j.capabilities };
    return { ok: !!j.ok, provider: j.provider, capabilities: this.capabilities };
  }
  async generateText({ prompt, system, task = 'copy' }) {
    if (!this.capabilities.text) throw new AIError('目前的 AI 代理沒有開啟文字生成。', 'UNSUPPORTED');
    const j = await this.#call('/v1/text', { task, prompt, system });
    if (!j.text) throw new AIError('AI 沒有回傳文字。', 'EMPTY');
    return { text: j.text, provider: j.provider || this.label || 'AI' };
  }
  async generateImage({ prompt, style, size, image }) {
    if (!this.capabilities.image) throw new AIError('目前的 AI 代理沒有開啟圖片生成。', 'UNSUPPORTED');
    const j = await this.#call('/v1/image', { prompt, style, size, image }, 240000);
    if (!j.image) throw new AIError('AI 沒有回傳圖片。', 'EMPTY');
    const bin = atob(j.image);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return { blob: new Blob([arr], { type: j.mime || 'image/png' }), provider: j.provider || this.label || 'AI' };
  }
  async generateVideo() {
    throw new AIError('AI 影片生成尚未實作（保留擴充介面）。', 'NOT_IMPLEMENTED');
  }
}

export class AIError extends Error {
  constructor(msg, code) {
    super(msg);
    this.code = code;
  }
}

const PROVIDERS = { none: NoneProvider, proxy: HttpProxyProvider };

export function loadConfig() {
  try {
    return { provider: 'none', ...(JSON.parse(localStorage.getItem(KEY)) || {}) };
  } catch {
    return { provider: 'none' };
  }
}

export function saveConfig(cfg) {
  // 只儲存代理網址、顯示名稱與（選填）代理存取密碼；絕不儲存 AI 供應商的 API Key
  const clean = { provider: cfg.provider, endpoint: cfg.endpoint || '', label: cfg.label || '', accessCode: cfg.accessCode || '', capabilities: cfg.capabilities };
  try {
    localStorage.setItem(KEY, JSON.stringify(clean));
  } catch {
    /* 私密瀏覽模式可能無法寫入，僅本次有效 */
  }
  current = null;
}

export function clearConfig() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  current = null;
}

let current = null;
export function getProvider() {
  if (current) return current;
  const cfg = loadConfig();
  const P = PROVIDERS[cfg.provider] || NoneProvider;
  current = cfg.provider === 'proxy' && !cfg.endpoint ? new NoneProvider() : new P(cfg);
  return current;
}

export function aiReady(kind = 'text') {
  const p = getProvider();
  return p.id !== 'none' && !!p.capabilities[kind];
}
