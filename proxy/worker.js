// KUMA AI 旅行創作工廠｜選配 AI 代理（Cloudflare Workers 範例）
// ------------------------------------------------------------------
// 網站前端不保存任何 API Key。金鑰只以 Secret 存在這個代理裡。
// 介面（與網站的 AI Provider Adapter 對應）：
//   GET  /v1/health
//   POST /v1/text   { task, prompt, system }        -> { text, provider }
//   POST /v1/image  { prompt, style, size, image? } -> { image(base64), mime, provider }
// 要換供應商：改寫下方 textProvider / imageProvider 即可，網站不需修改。

import Anthropic from '@anthropic-ai/sdk';

const MAX_BODY = 6 * 1024 * 1024;

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
    const okOrigin = allowed.length === 0 || allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const cors = {
      'Access-Control-Allow-Origin': okOrigin ? origin || '*' : 'null',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Kuma-Access',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!okOrigin) return json({ error: '此網站未被允許使用這個 AI 代理' }, 403);
    if (env.ACCESS_CODE && req.headers.get('X-Kuma-Access') !== env.ACCESS_CODE) return json({ error: '存取密碼錯誤或未填寫' }, 401);

    const url = new URL(req.url);
    try {
      if (url.pathname === '/v1/health') {
        return json({ ok: true, provider: `Claude（${env.CLAUDE_MODEL || 'claude-opus-5-5'}）${env.OPENAI_API_KEY ? ' + OpenAI 圖片' : ''}`, capabilities: { text: !!env.ANTHROPIC_API_KEY, image: !!env.OPENAI_API_KEY, video: false } });
      }
      if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
      const len = +req.headers.get('Content-Length') || 0;
      if (len > MAX_BODY) return json({ error: '請求內容太大' }, 413);
      const body = await req.json();
      if (url.pathname === '/v1/text') return json(await textProvider(env, body));
      if (url.pathname === '/v1/image') return json(await imageProvider(env, body));
      return json({ error: 'Not found' }, 404);
    } catch (e) {
      return json({ error: e.publicMessage || 'AI 服務暫時無法使用，請稍後再試。' }, e.status || 502);
    }
  },
};

function fail(msg, status = 502) {
  const e = new Error(msg);
  e.publicMessage = msg;
  e.status = status;
  return e;
}

// ---------- 文字：Claude（Anthropic 官方 SDK） ----------
async function textProvider(env, { prompt, system }) {
  if (!env.ANTHROPIC_API_KEY) throw fail('代理尚未設定 ANTHROPIC_API_KEY', 501);
  if (!prompt || String(prompt).length > 20000) throw fail('內容為空或太長', 400);
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const model = env.CLAUDE_MODEL || 'claude-opus-5-5';
  let res;
  try {
    res = await client.beta.messages.create({
      model,
      max_tokens: 4000,
      // 遇到安全拒絕時由伺服器自動改用備援模型
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: String(system || '').slice(0, 4000),
      messages: [{ role: 'user', content: String(prompt) }],
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw fail('AI 使用量已達上限，請稍後再試', 429);
    if (e instanceof Anthropic.AuthenticationError) throw fail('代理的 Claude 金鑰無效', 502);
    if (e instanceof Anthropic.APIError) throw fail(`Claude 回應錯誤（${e.status}）`, 502);
    throw e;
  }
  if (res.stop_reason === 'refusal') throw fail('AI 拒絕產生這段內容，請修改後再試', 422);
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  return { text, provider: `Claude ${res.model}` };
}

// ---------- 圖片：OpenAI Images API（可替換成其他供應商） ----------
const STYLE_PROMPTS = {
  anime: 'Japanese hand-drawn animated film style, soft painted backgrounds, warm light',
  picturebook: "children's picture book illustration, gentle pastel colors, soft texture",
  watercolor: 'loose watercolor painting on textured paper',
  oil: 'impasto oil painting with visible brush strokes',
  retro: 'vintage 1960s Japanese travel poster, limited flat color palette, screen print texture',
  miniature: 'tilt-shift miniature diorama, handcrafted model look',
  'miniature-3d': 'isometric 3D miniature diorama of the travel destination on a floating terrain block, detailed tiny buildings and trees, soft studio lighting',
  cinema: 'cinematic movie poster still, teal and orange color grade, dramatic lighting',
};

async function imageProvider(env, { prompt, style, image }) {
  if (!env.OPENAI_API_KEY) throw fail('代理尚未設定 OPENAI_API_KEY', 501);
  const model = env.OPENAI_IMAGE_MODEL || 'gpt-image-1';
  // 文字一律由網站用字型排版，因此要求 AI 不要在圖片中畫任何文字
  const full = [STYLE_PROMPTS[style] || '', String(prompt || '').slice(0, 1000), 'Do not include any text, letters or logos in the image. Keep real landmarks recognizable.'].filter(Boolean).join('. ');
  let res;
  if (image && String(image).startsWith('data:image/')) {
    const [meta, b64] = String(image).split(',');
    const mime = meta.slice(5, meta.indexOf(';'));
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const form = new FormData();
    form.append('model', model);
    form.append('prompt', full);
    form.append('size', '1024x1024');
    form.append('image', new Blob([bin], { type: mime }), 'photo.jpg');
    res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` }, body: form });
  } else {
    res = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, prompt: full, size: '1024x1024' }) });
  }
  if (!res.ok) throw fail(`圖片服務回應錯誤（${res.status}）`, 502);
  const j = await res.json();
  const b64 = j.data?.[0]?.b64_json;
  if (!b64) throw fail('圖片服務沒有回傳圖片', 502);
  return { image: b64, mime: 'image/png', provider: `OpenAI ${model}` };
}
