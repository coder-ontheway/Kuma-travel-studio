// 模組 4：電影分鏡式旅行故事
import { paperTexture, roundRectPath, hexA } from '../core/canvas.js';
import { state, imageAssets, tripDateText, placeList } from '../core/state.js';
import { photo, label, font, FONTS, val, textOr, headline, field, area, drawText, fill } from './kit.js';

const subsOf = (env) => val(env, 'subs').split(/\r?\n/);

function subtitle(ctx, env, text, x, y, w, size) {
  if (!text || !env.showCaption || val(env, 'subOn') === 'no') return;
  ctx.save();
  ctx.font = font(env, size, 600, 'sans');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.22;
  ctx.strokeStyle = 'rgba(0,0,0,.85)';
  const lines = text.length > 0 ? [text] : [];
  for (const ln of lines) {
    ctx.strokeText(ln, x + w / 2, y, w * 0.94);
    ctx.fillStyle = '#fff';
    ctx.fillText(ln, x + w / 2, y, w * 0.94);
  }
  ctx.restore();
}

function gridTemplate(id, name, n, colsP, colsL) {
  return {
    id,
    name,
    slots: n,
    fields: [
      field('title', '片名／標題', () => state.info.title || ''),
      area('subs', `每格字幕（每行一格，共 ${n} 行）`, ''),
      field('subOn', '字幕', 'yes', { type: 'select', options: [['yes', '顯示'], ['no', '隱藏']] }),
      field('numbers', '格號', 'yes', { type: 'select', options: [['yes', '顯示'], ['no', '隱藏']] }),
    ],
    render(ctx, env) {
      const { W, H, u, pal } = env;
      fill(ctx, '#0d0d0d', 0, 0, W, H);
      const top = env.showText && val(env, 'title') ? 120 * u : 40 * u;
      if (top > 40 * u) {
        label(ctx, val(env, 'title'), W / 2, 82 * u, { font: font(env, 46 * u, 800), color: '#f5f0e6', align: 'center', spacing: 6 });
      }
      const cols = env.landscape ? colsL : colsP;
      const rows = Math.ceil(n / cols);
      const m = 34 * u;
      const gap = 14 * u;
      const cw = (W - m * 2 - gap * (cols - 1)) / cols;
      const ch = (H - top - m - gap * (rows - 1)) / rows;
      const subs = subsOf(env);
      for (let i = 0; i < n; i++) {
        const x = m + (i % cols) * (cw + gap);
        const y = top + Math.floor(i / cols) * (ch + gap);
        photo(ctx, env, i, x, y, cw, ch);
        if (val(env, 'numbers') !== 'no') {
          label(ctx, String(i + 1).padStart(2, '0'), x + 16 * u, y + 40 * u, { font: `700 ${26 * u}px ${FONTS.mono}`, color: '#fff', shadow: 'rgba(0,0,0,.8)' });
        }
        subtitle(ctx, env, subs[i], x, y + ch - 18 * u, cw, Math.min(34 * u, cw / 14));
      }
      // 底片齒孔裝飾
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      for (let yy = 10 * u; yy < H; yy += 36 * u) {
        ctx.fillRect(8 * u, yy, 14 * u, 18 * u);
        ctx.fillRect(W - 22 * u, yy, 14 * u, 18 * u);
      }
    },
  };
}

const poster = {
  id: 'poster',
  name: '電影海報',
  slots: 1,
  fields: [
    field('kicker', '上方小字', '一部真實旅行紀錄'),
    field('title', '片名', () => state.info.title || placeList()[0] || ''),
    field('tagline', '宣傳標語', ''),
    area('credits', '演職員表（自由填寫）', ''),
    field('release', '上映日期', () => tripDateText()),
  ],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    photo(ctx, env, 0, 0, 0, W, H);
    const g = ctx.createLinearGradient(0, H * 0.35, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.92)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(0, 0, W, 160 * u);
    if (!env.showText) return;
    label(ctx, val(env, 'kicker'), W / 2, 90 * u, { font: font(env, 28 * u, 500, 'sans'), color: 'rgba(255,255,255,.85)', align: 'center', spacing: 8 });
    const m = 70 * u;
    const t = textOr(env, 'title', '片名');
    const y = H - 560 * u;
    headline(ctx, env, t.text, m, y, W - m * 2, 260 * u, { color: '#fff', size: 150 * u, align: 'center', maxLines: 2, weight: 900 });
    drawText(ctx, val(env, 'tagline'), m, H - 290 * u, W - m * 2, { font: font(env, 34 * u, 600), size: 34 * u, color: pal.accent === '#d4af37' ? pal.accent : '#f3d9a4', align: 'center', maxLines: 2 });
    if (env.showCaption) {
      drawText(ctx, val(env, 'credits'), m, H - 190 * u, W - m * 2, { font: `500 ${20 * u}px ${FONTS.sans}`, size: 20 * u, color: 'rgba(255,255,255,.6)', align: 'center', lineHeight: 1.4, maxLines: 3 });
      label(ctx, val(env, 'release'), W / 2, H - 60 * u, { font: `700 ${30 * u}px ${FONTS.sans}`, color: '#fff', align: 'center', spacing: 6 });
    }
  },
};

const trailer = {
  id: 'trailer',
  name: '預告片鏡頭',
  slots: 1,
  fields: [field('chapter', '章節小字', 'CHAPTER 1'), field('line', '字幕', ''), field('subOn', '字幕', 'yes', { type: 'select', options: [['yes', '顯示'], ['no', '隱藏']] })],
  render(ctx, env) {
    const { W, H, u } = env;
    fill(ctx, '#000', 0, 0, W, H);
    const fh = Math.min(H, W / 2.39);
    const fy = (H - fh) / 2;
    photo(ctx, env, 0, 0, fy, W, fh);
    // 電影調色：青橙
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const g = ctx.createLinearGradient(0, fy, 0, fy + fh);
    g.addColorStop(0, 'rgba(0,90,110,.5)');
    g.addColorStop(1, 'rgba(255,140,60,.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, fy, W, fh);
    ctx.restore();
    if (!env.showText) return;
    label(ctx, val(env, 'chapter'), W / 2, fy - 40 * u, { font: `600 ${28 * u}px ${FONTS.display}`, color: 'rgba(255,255,255,.75)', align: 'center', spacing: 10 });
    const t = textOr(env, 'line', '字幕');
    if (val(env, 'subOn') !== 'no' && env.showCaption) drawText(ctx, t.text, 60 * u, fy + fh + 40 * u, W - 120 * u, { font: font(env, 40 * u, 600), size: 40 * u, color: t.hint ? 'rgba(255,255,255,.35)' : '#fff', align: 'center', maxLines: 2 });
  },
};

function bubble(ctx, env, text, x, y, w, tailX, tailY) {
  const { u } = env;
  ctx.save();
  ctx.font = font(env, 28 * u, 700, 'rounded');
  const lines = Math.min(3, Math.ceil(ctx.measureText(text).width / (w - 40 * u)) || 1);
  const h = lines * 28 * u * 1.4 + 34 * u;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 4 * u;
  roundRectPath(ctx, x, y, w, h, 30 * u);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + w * 0.3, y + h - 2 * u);
  ctx.lineTo(tailX, tailY);
  ctx.lineTo(x + w * 0.45, y + h - 2 * u);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  drawText(ctx, text, x + 20 * u, y + 17 * u, w - 40 * u, { font: font(env, 28 * u, 700, 'rounded'), size: 28 * u, color: '#111', lineHeight: 1.4, align: 'center', maxLines: 3 });
}

const comic = {
  id: 'comic',
  name: '漫畫式故事',
  slots: 4,
  fields: [field('title', '標題', () => state.info.title || ''), area('subs', '對白（每行一格，共 4 行）', '')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, '#fffdf7');
    const m = 36 * u;
    const top = env.showText && val(env, 'title') ? 120 * u : m;
    if (top > m) headline(ctx, env, val(env, 'title'), m, 30 * u, W - m * 2, 80 * u, { color: '#111', size: 64 * u, maxLines: 1, align: 'center', family: 'rounded' });
    const gh = H - top - m;
    const gw = W - m * 2;
    const g = 18 * u;
    // 斜切漫畫格
    const panels = [
      [[0, 0], [0.58, 0], [0.52, 0.48], [0, 0.48]],
      [[0.58 + 0.02, 0], [1, 0], [1, 0.48], [0.52 + 0.02, 0.48]],
      [[0, 0.48 + 0.02], [0.42, 0.48 + 0.02], [0.48, 1], [0, 1]],
      [[0.42 + 0.02, 0.48 + 0.02], [1, 0.48 + 0.02], [1, 1], [0.48 + 0.02, 1]],
    ];
    const subs = subsOf(env);
    panels.forEach((pts, i) => {
      const P = pts.map(([a, b]) => [m + a * gw, top + b * gh]);
      const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
      const bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
      ctx.save();
      ctx.beginPath();
      P.forEach((p, k) => (k ? ctx.lineTo(...p) : ctx.moveTo(...p)));
      ctx.closePath();
      ctx.clip();
      photo(ctx, env, i, bx, by, bw, bh);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      P.forEach((p, k) => (k ? ctx.lineTo(...p) : ctx.moveTo(...p)));
      ctx.closePath();
      ctx.lineWidth = 8 * u;
      ctx.strokeStyle = '#111';
      ctx.stroke();
      ctx.restore();
      if (env.showText && subs[i]) bubble(ctx, env, subs[i], bx + 30 * u, by + 30 * u, Math.min(bw * 0.7, 420 * u), bx + bw * 0.45, by + bh * 0.45);
    });
    void g;
    void pal;
  },
};

const serial = {
  id: 'serial',
  name: '連續劇情圖文',
  slots: 1,
  fields: [field('ep', '集數', '第 1 集'), field('title', '本集標題', ''), area('narration', '旁白', ''), field('series', '系列名稱', () => state.info.title || '')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    fill(ctx, pal.ink, 0, 0, W, H);
    const m = 50 * u;
    const ph = env.landscape ? H - m * 2 : H * 0.62;
    const pw = env.landscape ? W * 0.58 : W - m * 2;
    photo(ctx, env, 0, m, m, pw, ph, { radius: 10 * u });
    if (!env.showText) return;
    const x = env.landscape ? m * 2 + pw : m;
    const w = env.landscape ? W - pw - m * 3 : W - m * 2;
    let y = env.landscape ? m + 20 * u : ph + m + 50 * u;
    label(ctx, val(env, 'series'), x, y, { font: font(env, 24 * u, 600, 'sans'), color: hexA(pal.paper, 0.6), spacing: 4 });
    y += 30 * u;
    ctx.font = font(env, 30 * u, 800, 'sans');
    const ep = val(env, 'ep');
    const ew = ctx.measureText(ep).width + 30 * u;
    ctx.fillStyle = pal.accent;
    roundRectPath(ctx, x, y, ew, 50 * u, 8 * u);
    ctx.fill();
    label(ctx, ep, x + 15 * u, y + 36 * u, { font: font(env, 30 * u, 800, 'sans'), color: '#fff' });
    y += 76 * u;
    y += headline(ctx, env, textOr(env, 'title', '本集標題').text, x, y, w, 140 * u, { color: pal.bg === '#0f0f10' ? '#fff' : pal.paper, size: 68 * u, maxLines: 2 }) + 16 * u;
    const t = textOr(env, 'narration', '輸入這一集的旁白');
    drawText(ctx, t.text, x, y, w, { font: font(env, 30 * u, 400), size: 30 * u, color: hexA(pal.paper, t.hint ? 0.35 : 0.85), lineHeight: 1.7, maxLines: Math.max(2, Math.floor((H - y - m) / (30 * u * 1.7))) });
  },
};

export const storyboard = {
  id: 'storyboard',
  name: '電影分鏡式旅行故事',
  en: 'Cinematic Story',
  desc: '四格、六格、九格分鏡、電影海報、預告片鏡頭、漫畫與連續劇情圖文。',
  icon: '🎬',
  templates: [gridTemplate('grid4', '四格分鏡', 4, 2, 2), gridTemplate('grid6', '六格分鏡', 6, 2, 3), gridTemplate('grid9', '九格分鏡', 9, 3, 3), poster, trailer, comic, serial],
  build(newPage) {
    const ids = imageAssets().map((a) => a.id);
    const caps = state.assets.filter((a) => a.kind === 'image' && !a.error).map((a) => a.caption || '');
    const pages = [
      newPage('storyboard', 'poster', {}, ids.slice(0, 1)),
      newPage('storyboard', ids.length >= 9 ? 'grid9' : ids.length >= 6 ? 'grid6' : 'grid4', { subs: caps.slice(0, 9).join('\n') }, ids.slice(0, 9)),
    ];
    ids.slice(0, 3).forEach((id, i) => pages.push(newPage('storyboard', 'serial', { ep: `第 ${i + 1} 集`, narration: caps[i] || '' }, [id])));
    return pages;
  },
  addable: ['grid4', 'grid6', 'grid9', 'poster', 'trailer', 'comic', 'serial'],
};
