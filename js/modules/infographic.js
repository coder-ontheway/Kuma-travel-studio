// 模組 3：旅行視覺資訊圖
// 原則：所有數字、價格、時間、交通資訊都只來自使用者輸入，程式不自行產生任何事實。

import { paperTexture, parseRows, roundRectPath, circleBadge, hexA } from '../core/canvas.js';
import { state, imageAssets, placeList } from '../core/state.js';
import { photo, label, font, FONTS, val, textOr, headline, field, area, drawText, fill, line } from './kit.js';

function header(ctx, env, y0) {
  const { W, u, pal } = env;
  const m = 60 * u;
  let y = y0;
  if (!env.showText) return y + 20 * u;
  const tag = val(env, 'tag');
  if (tag) {
    ctx.font = font(env, 24 * u, 700, 'sans');
    const tw = ctx.measureText(tag).width + 36 * u;
    ctx.fillStyle = pal.accent;
    roundRectPath(ctx, m, y, tw, 46 * u, 23 * u);
    ctx.fill();
    label(ctx, tag, m + 18 * u, y + 31 * u, { font: font(env, 24 * u, 700, 'sans'), color: '#fff' });
    y += 66 * u;
  }
  y += headline(ctx, env, textOr(env, 'title', '資訊圖標題').text, m, y, W - m * 2, 150 * u, { color: pal.ink, size: 78 * u, maxLines: 2 }) + 10 * u;
  const sub = val(env, 'subtitle');
  if (sub) y += drawText(ctx, sub, m, y, W - m * 2, { font: font(env, 28 * u, 500, 'sans'), size: 28 * u, color: pal.muted, maxLines: 2 });
  return y + 30 * u;
}

function footer(ctx, env) {
  if (!env.showCaption) return;
  const { W, H, u, pal } = env;
  const src = val(env, 'source');
  label(ctx, src ? `資料來源：${src}` : '', 60 * u, H - 36 * u, { font: font(env, 20 * u, 500, 'sans'), color: pal.muted });
  label(ctx, val(env, 'brand') || 'KUMA TRAVEL', W - 60 * u, H - 36 * u, { font: `600 ${20 * u}px ${FONTS.display}`, color: pal.muted, align: 'right' });
}

function emptyHint(ctx, env, y, msg) {
  if (!env.preview) return;
  const { W, u, pal } = env;
  drawText(ctx, msg, 60 * u, y, W - 120 * u, { font: font(env, 28 * u, 500, 'sans'), size: 28 * u, color: hexA(pal.muted, 0.8), lineHeight: 1.6 });
}

const base = (extra) => [field('tag', '標籤', ''), field('title', '標題', ''), field('subtitle', '副標', ''), ...extra, field('source', '資料來源（建議填寫）', ''), field('brand', '品牌署名', 'KUMA TRAVEL')];

// 重點卡：景點介紹／溫泉特色／交通資訊
const points = {
  id: 'points',
  name: '重點卡（景點／溫泉／交通）',
  slots: 1,
  fields: base([area('rows', '重點（每行：標題｜說明）', '')]),
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.bg);
    const ph = env.landscape ? H : H * 0.3;
    const pw = env.landscape ? W * 0.4 : W;
    photo(ctx, env, 0, 0, 0, pw, ph);
    const ox = env.landscape ? pw : 0;
    const subEnv = { ...env, W: W - ox };
    ctx.save();
    ctx.translate(ox, 0);
    let y = header(ctx, subEnv, env.landscape ? 60 * u : ph + 40 * u);
    const rows = parseRows(val(env, 'rows'), 2).slice(0, 6);
    if (!rows.length) emptyHint(ctx, subEnv, y, '每行輸入一個重點，格式：標題｜說明\n例如：泉質｜（填入你查到的資料）');
    const cols = env.landscape || rows.length > 3 ? 2 : 1;
    const m = 60 * u;
    const gap = 22 * u;
    const cw = (subEnv.W - m * 2 - gap * (cols - 1)) / cols;
    const avail = H - y - 90 * u;
    const ch = Math.min(220 * u, (avail - gap * (Math.ceil(rows.length / cols) - 1)) / Math.max(1, Math.ceil(rows.length / cols)));
    rows.forEach((r, i) => {
      const cx = m + (i % cols) * (cw + gap);
      const cy = y + Math.floor(i / cols) * (ch + gap);
      ctx.fillStyle = pal.paper;
      roundRectPath(ctx, cx, cy, cw, ch, 18 * u);
      ctx.fill();
      circleBadge(ctx, cx + 46 * u, cy + 46 * u, 26 * u, pal.accent, String(i + 1), '#fff', `700 ${26 * u}px ${FONTS.sans}`);
      label(ctx, r[0], cx + 88 * u, cy + 56 * u, { font: font(env, 32 * u, 700), color: pal.ink });
      drawText(ctx, r[1], cx + 30 * u, cy + 90 * u, cw - 60 * u, { font: font(env, 25 * u, 400, 'sans'), size: 25 * u, color: pal.muted, lineHeight: 1.5, maxLines: Math.max(1, Math.floor((ch - 100 * u) / (25 * u * 1.5))) });
    });
    ctx.restore();
    footer(ctx, env);
  },
};

// 排行清單：美食推薦／景點清單
const list = {
  id: 'list',
  name: '清單排行（美食／景點）',
  slots: 4,
  fields: base([area('rows', '清單（每行：名稱｜說明）', () => placeList().slice(0, 4).join('\n'))]),
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.paper);
    let y = header(ctx, env, 60 * u);
    const rows = parseRows(val(env, 'rows'), 2).slice(0, 6);
    if (!rows.length) emptyHint(ctx, env, y, '每行輸入一個項目，格式：名稱｜說明');
    const m = 60 * u;
    const n = Math.max(rows.length, 1);
    const rh = Math.min(env.landscape ? 150 * u : 230 * u, (H - y - 90 * u) / n);
    rows.forEach((r, i) => {
      const ry = y + i * rh;
      const th = rh - 20 * u;
      if (i < 4) photo(ctx, env, i, m, ry, th * 1.2, th, { radius: 14 * u });
      const tx = m + (i < 4 ? th * 1.2 + 30 * u : 0);
      label(ctx, String(i + 1).padStart(2, '0'), tx, ry + 50 * u, { font: `700 ${44 * u}px ${FONTS.display}`, color: pal.accent });
      label(ctx, r[0], tx + 80 * u, ry + 46 * u, { font: font(env, 34 * u, 700), color: pal.ink });
      drawText(ctx, r[1], tx + 80 * u, ry + 64 * u, W - tx - 80 * u - m, { font: font(env, 25 * u, 400, 'sans'), size: 25 * u, color: pal.muted, lineHeight: 1.45, maxLines: Math.max(1, Math.floor((th - 70 * u) / (25 * u * 1.45))) });
      if (i < rows.length - 1) line(ctx, tx, ry + rh - 10 * u, W - m, ry + rh - 10 * u, hexA(pal.ink, 0.12), 2 * u);
    });
    footer(ctx, env);
  },
};

// 比較表：住宿比較
const compare = {
  id: 'compare',
  name: '比較表（住宿比較）',
  slots: 3,
  fields: base([field('cols', '欄位名稱（以｜分隔）', '名稱｜價格｜特色'), area('rows', '資料（每行一筆，以｜分隔）', '')]),
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.bg);
    let y = header(ctx, env, 60 * u);
    const m = 60 * u;
    const heads = (val(env, 'cols') || '名稱｜說明').split(/[|｜]/).map((s) => s.trim()).filter(Boolean).slice(0, 4);
    const rows = parseRows(val(env, 'rows'), heads.length).slice(0, 3);
    const n = Math.max(rows.length, env.preview ? 3 : 1);
    const gap = 20 * u;
    const cw = (W - m * 2 - gap * (n - 1)) / n;
    const ph = Math.min(cw * 0.8, (H - y) * 0.34);
    for (let i = 0; i < n; i++) {
      const x = m + i * (cw + gap);
      ctx.fillStyle = pal.paper;
      roundRectPath(ctx, x, y, cw, H - y - 90 * u, 18 * u);
      ctx.fill();
      photo(ctx, env, i, x, y, cw, ph, { radius: 18 * u });
      const r = rows[i] || (env.preview ? heads.map((h) => `（${h}）`) : []);
      let ty = y + ph + 30 * u;
      r.forEach((cell, k) => {
        if (k === 0) {
          ty += drawText(ctx, cell, x + 24 * u, ty, cw - 48 * u, { font: font(env, 32 * u, 700), size: 32 * u, color: pal.ink, maxLines: 2 }) + 16 * u;
          return;
        }
        label(ctx, heads[k] || '', x + 24 * u, ty + 20 * u, { font: font(env, 20 * u, 700, 'sans'), color: pal.accent, spacing: 2 });
        ty += 30 * u;
        ty += drawText(ctx, cell || '—', x + 24 * u, ty, cw - 48 * u, { font: font(env, 26 * u, 500, 'sans'), size: 26 * u, color: pal.ink, maxLines: 3 }) + 14 * u;
      });
    }
    footer(ctx, env);
  },
};

// 路線圖
const route = {
  id: 'route',
  name: '旅行路線',
  slots: 1,
  fields: base([area('rows', '路線（每行：地點｜說明或交通方式）', () => placeList().join('\n'))]),
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.paper);
    const ph = env.landscape ? 0 : H * 0.22;
    if (ph) photo(ctx, env, 0, 0, 0, W, ph);
    let y = header(ctx, env, ph + 40 * u);
    const rows = parseRows(val(env, 'rows'), 2).slice(0, 8);
    if (!rows.length) emptyHint(ctx, env, y, '每行輸入一站，格式：地點｜說明（例如交通方式、停留時間）');
    const m = 80 * u;
    const avail = H - y - 100 * u;
    const step = avail / Math.max(rows.length, 1);
    const pts = rows.map((r, i) => [i % 2 === 0 ? m + 60 * u : W - m - 60 * u, y + step * i + step / 2]);
    const lm = 200 * u;
    if (env.landscape) pts.forEach((p, i) => ((p[0] = rows.length === 1 ? W / 2 : lm + ((W - lm * 2) / (rows.length - 1)) * i), (p[1] = y + avail / 2 + (i % 2 ? 80 : -80) * u)));
    ctx.save();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 6 * u;
    ctx.setLineDash([16 * u, 12 * u]);
    ctx.beginPath();
    pts.forEach(([x, py], i) => (i ? ctx.lineTo(x, py) : ctx.moveTo(x, py)));
    ctx.stroke();
    ctx.restore();
    rows.forEach((r, i) => {
      const [x, py] = pts[i];
      circleBadge(ctx, x, py, 30 * u, pal.accent, String(i + 1), '#fff', `700 ${28 * u}px ${FONTS.sans}`);
      const right = env.landscape ? false : i % 2 === 0;
      const tw = env.landscape ? Math.min(300 * u, (W - m * 2) / Math.max(rows.length, 1)) : W - m * 2 - 200 * u;
      const tx = env.landscape ? x - tw / 2 : right ? x + 50 * u : x - 50 * u - tw;
      const ty = env.landscape ? py + (i % 2 ? 46 : -150) * u : py - 30 * u;
      const align = env.landscape ? 'center' : right ? 'left' : 'right';
      drawText(ctx, r[0], tx, ty, tw, { font: font(env, 32 * u, 700), size: 32 * u, color: pal.ink, align, maxLines: 1 });
      drawText(ctx, r[1], tx, ty + 44 * u, tw, { font: font(env, 24 * u, 400, 'sans'), size: 24 * u, color: pal.muted, align, maxLines: 2 });
    });
    footer(ctx, env);
  },
};

// 費用長條圖：數字完全由使用者輸入，總計由程式加總
const cost = {
  id: 'cost',
  name: '旅行費用',
  slots: 0,
  fields: base([field('currency', '幣別', 'NT$'), area('rows', '費用（每行：項目｜金額）', ''), field('people', '人數（可留空）', '')]),
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.bg);
    let y = header(ctx, env, 70 * u);
    const m = 60 * u;
    const rows = parseRows(val(env, 'rows'), 2)
      .map((r) => [r[0], parseFloat(String(r[1]).replace(/[^\d.]/g, ''))])
      .filter((r) => r[0] && !isNaN(r[1]))
      .slice(0, 10);
    const cur = val(env, 'currency');
    const fmt = (n) => `${cur} ${n.toLocaleString('zh-TW', { maximumFractionDigits: 2 })}`;
    if (!rows.length) {
      emptyHint(ctx, env, y, '每行輸入一項費用，格式：項目｜金額\n例如：住宿｜12000（請填入你實際的花費）');
      footer(ctx, env);
      return;
    }
    const total = rows.reduce((s, r) => s + r[1], 0);
    const max = Math.max(...rows.map((r) => r[1]), 1);
    const totalH = 170 * u;
    const avail = H - y - totalH - 100 * u;
    const bh = Math.min(90 * u, avail / rows.length);
    const lw = 220 * u;
    const colors = [pal.accent, pal.accent2, hexA(pal.accent, 0.7), hexA(pal.accent2, 0.7)];
    rows.forEach((r, i) => {
      const ry = y + i * bh;
      label(ctx, r[0], m, ry + bh * 0.55, { font: font(env, Math.min(30 * u, bh * 0.4), 700, 'sans'), color: pal.ink, baseline: 'middle' });
      const bw = ((W - m * 2 - lw - 240 * u) * r[1]) / max;
      ctx.fillStyle = colors[i % colors.length];
      roundRectPath(ctx, m + lw, ry + bh * 0.2, Math.max(bw, 6 * u), bh * 0.6, bh * 0.15);
      ctx.fill();
      label(ctx, fmt(r[1]), m + lw + bw + 16 * u, ry + bh * 0.55, { font: font(env, Math.min(28 * u, bh * 0.38), 600, 'sans'), color: pal.ink, baseline: 'middle' });
    });
    y += rows.length * bh + 30 * u;
    ctx.fillStyle = pal.ink;
    roundRectPath(ctx, m, y, W - m * 2, totalH - 20 * u, 22 * u);
    ctx.fill();
    label(ctx, '合計', m + 40 * u, y + 90 * u, { font: font(env, 34 * u, 700, 'sans'), color: pal.paper });
    label(ctx, fmt(total), W - m - 40 * u, y + 95 * u, { font: `800 ${64 * u}px ${FONTS.sans}`, color: pal.paper, align: 'right' });
    const ppl = parseInt(val(env, 'people'), 10);
    if (ppl > 0) label(ctx, `每人約 ${fmt(Math.round(total / ppl))}（${ppl} 人）`, W - m - 40 * u, y + 135 * u, { font: font(env, 22 * u, 500, 'sans'), color: hexA(pal.paper, 0.75), align: 'right' });
    footer(ctx, env);
  },
};

export const infographic = {
  id: 'infographic',
  name: '旅行視覺資訊圖',
  en: 'Infographics',
  desc: '景點介紹、溫泉特色、交通、住宿比較、美食推薦、路線與費用圖卡。資料只用你提供的內容。',
  icon: '📊',
  templates: [points, list, compare, route, cost],
  build(newPage) {
    const ids = imageAssets().map((a) => a.id);
    const places = placeList();
    return [
      newPage('infographic', 'points', { tag: '景點介紹', title: places[0] || state.info.title || '' }, ids.slice(0, 1)),
      newPage('infographic', 'list', { tag: '美食推薦', title: '' }, ids.slice(1, 5)),
      newPage('infographic', 'route', { tag: '旅行路線', title: state.info.title || '' }, ids.slice(0, 1)),
      newPage('infographic', 'compare', { tag: '住宿比較', title: '' }, ids.slice(2, 5)),
      newPage('infographic', 'cost', { tag: '旅行費用', title: '這趟花了多少？' }, []),
    ];
  },
  addable: ['points', 'list', 'compare', 'route', 'cost'],
};

export { fill };
