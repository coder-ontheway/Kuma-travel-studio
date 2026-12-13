// 模組 2：3D 立體微縮旅行世界（非 AI 版面設計工具）
// 說明：這裡用「等角投影（isometric）圖層合成」畫出立體地台，照片以正立相框立在上面（不變形），
// 並加上地形側面、樹木、雲、雪、溫泉蒸氣與地點標示。這是 2.5D 版面設計，
// 不是 3D 建模，也不是 AI 生成；畫面角落會自動標註，避免誤導。

import { mulberry32, paperTexture, hexA, roundRectPath } from '../core/canvas.js';
import { state, imageAssets, placeList, assetById } from '../core/state.js';
import { photo, label, font, FONTS, val, textOr, headline, field, area, drawText } from './kit.js';

const THEMES = {
  grass: { name: '綠地山林', top: '#7fb069', side1: '#5b8c3e', side2: '#4a7533', soil1: '#a47148', soil2: '#7d5436' },
  snow: { name: '北國雪景', top: '#f4f7fb', side1: '#dfe7f0', side2: '#c5d1de', soil1: '#8e8a8f', soil2: '#6d6870' },
  sand: { name: '海岸沙灘', top: '#e8d3a2', side1: '#d6bc84', side2: '#c4a66b', soil1: '#5fa8c8', soil2: '#3f86a8' },
  stone: { name: '古街石板', top: '#b9b1a3', side1: '#9a9184', side2: '#857c70', soil1: '#6e6258', soil2: '#584e45' },
};
const EFFECTS = { none: '無', snow: '飄雪', steam: '溫泉蒸氣', sakura: '櫻花瓣', clouds: '雲朵' };

function face(ctx, pts, fillStyle) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

const T30 = Math.tan(Math.PI / 6);
const CW = 1.45; // 相框寬度（以地台半寬為單位）：特寫構圖，相框是畫面主角
const PLINTH_H = 0.22; // 地台厚度

// 依照片比例決定相框比例（限制在 3:4 ～ 3:2 之間，避免太細長）
function cardAspect(env, i) {
  const im = env.img(i);
  const a = im && im.width && im.height ? im.width / im.height : 4 / 3;
  return Math.min(1.5, Math.max(0.75, a));
}

// 等角地台（純地形，不再把照片扭曲貼到頂面）
function plinth(ctx, cx, cy, c, theme, rnd, { shadow = true } = {}) {
  const s = c * T30;
  const height = c * PLINTH_H;
  const R = [cx + c, cy];
  const B = [cx, cy + s];
  const L = [cx - c, cy];
  const Tp = [cx, cy - s];
  if (shadow) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.1)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s + height + c * 0.03, c * 0.85, s * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const grassH = c * 0.05;
  const g = ctx.createLinearGradient(0, cy, 0, cy + s + height);
  g.addColorStop(0, theme.soil1);
  g.addColorStop(1, theme.soil2);
  face(ctx, [R, B, [B[0], B[1] + height], [R[0], R[1] + height]], g);
  face(ctx, [L, B, [B[0], B[1] + height], [L[0], L[1] + height]], theme.soil2);
  face(ctx, [R, B, [B[0], B[1] + grassH], [R[0], R[1] + grassH]], theme.side1);
  face(ctx, [L, B, [B[0], B[1] + grassH], [L[0], L[1] + grassH]], theme.side2);
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const t = rnd();
    const d = grassH + c * 0.03 + rnd() * Math.max(0, height - grassH - c * 0.06);
    const left = rnd() > 0.5;
    const ax = left ? L[0] + (B[0] - L[0]) * t : B[0] + (R[0] - B[0]) * t;
    const ay = left ? L[1] + (B[1] - L[1]) * t + d : B[1] + (R[1] - B[1]) * t + d;
    ctx.fillStyle = `rgba(0,0,0,${0.07 + rnd() * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(ax, ay, c * (0.02 + rnd() * 0.025), c * (0.01 + rnd() * 0.01), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  face(ctx, [Tp, R, B, L], theme.top);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  for (let i = 0; i < 40; i++) {
    const a = rnd(), b = rnd();
    const x = Tp[0] + (R[0] - Tp[0]) * a + (L[0] - Tp[0]) * b;
    const y = Tp[1] + (R[1] - Tp[1]) * a + (L[1] - Tp[1]) * b;
    ctx.beginPath();
    ctx.ellipse(x, y, c * 0.012, c * 0.006, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.5)';
  ctx.lineWidth = c * 0.012;
  ctx.beginPath();
  ctx.moveTo(L[0], L[1]);
  ctx.lineTo(Tp[0], Tp[1]);
  ctx.lineTo(R[0], R[1]);
  ctx.stroke();
  ctx.restore();
  return { Tp, R, B, L, s, height };
}

// 一組微縮場景（特寫）：大張正立相框立在地台上，照片不變形、不被任何文字蓋住
// cardTop / cw：相框左上角的 y 與相框寬度
function diorama(ctx, env, cx, cardTop, cw, imgIndex, theme, rnd, opts = {}) {
  const a = cardAspect(env, imgIndex);
  const ch = cw / a;
  const c = cw / CW;
  const baseY = cardTop + ch;
  const cy = baseY - c * T30 * 0.28;
  const snowy = theme === THEMES.snow;
  const treeN = opts.trees ?? 4;
  const phase = opts.phase || 'all'; // 'base'：只畫地台；'card'：只畫相框；同一列先畫完地台再畫相框，避免互相遮住
  let p = { s: c * T30 };
  if (phase !== 'card') {
    p = plinth(ctx, cx, cy, c, theme, rnd, opts);
    // 後方樹木（相框兩側）
    const back = [[-0.86, -0.04], [0.85, -0.06], [-0.62, -0.2], [0.63, -0.22]];
    back.slice(0, Math.min(4, treeN)).forEach(([dx, dy]) => tree(ctx, cx + dx * c, cy + dy * c, c * (0.06 + rnd() * 0.025), snowy, rnd));
  }
  if (phase === 'base') return { cardTop, cardX: cx - cw / 2, cardW: cw, cardH: ch, baseY, c, ...p };
  const pad = cw * 0.03;
  const x = cx - cw / 2;
  // 相框在地台上的影子
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x + cw, baseY);
  ctx.lineTo(x + cw + c * 0.12, baseY - c * 0.07);
  ctx.lineTo(x + c * 0.12, baseY - c * 0.07);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.28)';
  ctx.shadowBlur = cw * 0.04;
  ctx.shadowOffsetY = cw * 0.015;
  ctx.fillStyle = '#fffdf8';
  roundRectPath(ctx, x, cardTop, cw, ch, cw * 0.018);
  ctx.fill();
  ctx.restore();
  photo(ctx, env, imgIndex, x + pad, cardTop + pad, cw - pad * 2, ch - pad * 2);
  // 前方樹木（地台前緣，不蓋到照片）
  const front = [[-0.5, 0.36], [0.52, 0.34], [-0.25, 0.46], [0.27, 0.45]];
  if (treeN > 4) front.slice(0, treeN - 4).forEach(([dx, dy]) => tree(ctx, cx + dx * c, cy + dy * c, c * (0.05 + rnd() * 0.02), snowy, rnd));
  return { cardTop, cardX: x, cardW: cw, cardH: ch, baseY, c, ...p };
}

function shade(g, ctx, cy, s, h, theme) {
  const g2 = ctx.createLinearGradient(0, cy, 0, cy + s + h);
  g2.addColorStop(0, theme.soil2);
  g2.addColorStop(1, hexA(theme.soil2, 0.95));
  return g2;
}

function tree(ctx, x, y, r, snowy, rnd) {
  ctx.save();
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(x - r * 0.12, y - r * 0.6, r * 0.24, r * 0.7);
  const greens = snowy ? ['#2f5d4a', '#3c6e58'] : ['#2e7d32', '#43a047', '#388e3c'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = greens[i % greens.length];
    ctx.beginPath();
    ctx.moveTo(x, y - r * (2.2 - i * 0.45) - r * 0.4);
    ctx.lineTo(x + r * (0.55 + i * 0.18), y - r * (0.9 - i * 0.35) - r * 0.4);
    ctx.lineTo(x - r * (0.55 + i * 0.18), y - r * (0.9 - i * 0.35) - r * 0.4);
    ctx.closePath();
    ctx.fill();
    if (snowy) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      ctx.moveTo(x, y - r * (2.2 - i * 0.45) - r * 0.4);
      ctx.lineTo(x + r * 0.25, y - r * (1.85 - i * 0.45) - r * 0.4);
      ctx.lineTo(x - r * 0.25, y - r * (1.85 - i * 0.45) - r * 0.4);
      ctx.fill();
    }
  }
  ctx.restore();
}

// 地點名牌：獨立放在相框「上方」（留空隙），不壓在照片上；一定水平好讀
const TAG_H = 64; // 名牌高度（以 u 為單位）
const TAG_GAP = 16;
function tagSpace(env) {
  return (TAG_H + TAG_GAP) * env.u;
}
function tag(ctx, env, cx, cardTop, text, color, maxW) {
  const { u } = env;
  if (!text) return;
  const hgt = TAG_H * u;
  const y = cardTop - TAG_GAP * u - hgt / 2;
  ctx.save();
  let size = 34 * u;
  ctx.font = font(env, size, 800, 'sans');
  let tw = ctx.measureText(text).width;
  const limit = maxW - 80 * u;
  if (tw > limit) {
    size = Math.max(20 * u, size * (limit / tw));
    ctx.font = font(env, size, 800, 'sans');
    tw = ctx.measureText(text).width;
  }
  const w = Math.min(maxW, tw + 84 * u);
  ctx.shadowColor = 'rgba(0,0,0,.22)';
  ctx.shadowBlur = 12 * u;
  ctx.shadowOffsetY = 3 * u;
  ctx.fillStyle = '#fff';
  roundRectPath(ctx, cx - w / 2, y - hgt / 2, w, hgt, hgt / 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx - w / 2 + 30 * u, y, 10 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx - w / 2 + 30 * u, y, 4 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx + 14 * u, y + 1 * u, w - 70 * u);
  ctx.restore();
}

function effects(ctx, env, kind, rnd) {
  const { W, H, u } = env;
  ctx.save();
  if (kind === 'snow') {
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.5 + rnd() * 0.5})`;
      ctx.beginPath();
      ctx.arc(rnd() * W, rnd() * H, (1.5 + rnd() * 4) * u, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'sakura') {
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(247,${170 + rnd() * 40},${190 + rnd() * 20},.9)`;
      ctx.save();
      ctx.translate(rnd() * W, rnd() * H);
      ctx.rotate(rnd() * Math.PI);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9 * u, 5 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'clouds') {
    for (let i = 0; i < 5; i++) cloud(ctx, rnd() * W, rnd() * H * 0.35 + 40 * u, (60 + rnd() * 60) * u);
  }
  ctx.restore();
}

function steam(ctx, x, y, size, u) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 7 * u;
  ctx.lineCap = 'round';
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    const bx = x + k * size * 0.12;
    ctx.moveTo(bx, y);
    ctx.bezierCurveTo(bx - size * 0.06, y - size * 0.12, bx + size * 0.06, y - size * 0.18, bx, y - size * 0.3);
    ctx.stroke();
  }
  ctx.restore();
}

function cloud(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
  ctx.arc(x + r * 0.5, y - r * 0.2, r * 0.6, 0, Math.PI * 2);
  ctx.arc(x + r * 1.05, y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function sky(ctx, env) {
  const { W, H } = env;
  const pal = env.pal;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  const dark = val(env, 'theme') === 'snow' ? ['#cfe0f1', '#f3f7fb'] : [hexA(pal.accent2, 0.35), pal.bg];
  g.addColorStop(0, dark[0]);
  g.addColorStop(1, dark[1]);
  paperTexture(ctx, W, H, pal.bg);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function notice(ctx, env) {
  // 誠實標示：非 3D 建模、非 AI 生成
  if (!env.showCaption) return;
  const { W, H, u } = env;
  label(ctx, '微縮風格圖層設計・非 AI 生成', W - 30 * u, H - 26 * u, { font: font(env, 18 * u, 500, 'sans'), color: 'rgba(0,0,0,.4)', align: 'right' });
}

function titleArea(ctx, env, y) {
  const { W, u, pal } = env;
  if (!env.showText) return;
  const t = textOr(env, 'title', '微縮旅行世界');
  headline(ctx, env, t.text, 60 * u, y, W - 120 * u, 100 * u, { color: pal.ink, size: 76 * u, maxLines: 1, align: 'center' });
  const sub = textOr(env, 'subtitle', '');
  if (sub.text) drawText(ctx, sub.text, 60 * u, y + 100 * u, W - 120 * u, { font: font(env, 30 * u, 500, 'sans'), size: 30 * u, color: pal.muted, align: 'center', maxLines: 1 });
}

const commonFields = () => [
  field('title', '標題', () => state.info.title || placeList()[0] || ''),
  field('subtitle', '副標', () => [state.info.country, state.info.city].filter(Boolean).join(' · ')),
  field('theme', '地形', 'grass', { type: 'select', options: Object.entries(THEMES).map(([id, t]) => [id, t.name]) }),
  field('effect', '環境效果', 'clouds', { type: 'select', options: Object.entries(EFFECTS) }),
];

// 標題區高度（顯示文字時）
function titleSpace(env) {
  const { u } = env;
  if (!env.showText) return 40 * u;
  return env.landscape ? 170 * u : 220 * u;
}

const single = {
  id: 'single',
  name: '單一景點微縮（特寫）',
  slots: 1,
  fields: [...commonFields(), field('pin', '地點名稱（顯示在照片上方）', () => placeList()[0] || ''), field('trees', '樹木數量（0-8）', '6', { type: 'number', min: 0, max: 8 })],
  render(ctx, env) {
    const { W, H, u } = env;
    const rnd = mulberry32(7);
    sky(ctx, env);
    const theme = THEMES[val(env, 'theme')] || THEMES.grass;
    const eff = val(env, 'effect');
    if (eff === 'clouds') effects(ctx, env, 'clouds', mulberry32(3));
    titleArea(ctx, env, env.landscape ? 30 * u : 60 * u);
    const hasPin = env.showText && val(env, 'pin');
    const top = titleSpace(env) + (hasPin ? tagSpace(env) : 0);
    const a = cardAspect(env, 0);
    // 特寫：相框盡量放大；地台只露出上半部，下緣可以超出畫面
    const availH = H - top - 30 * u;
    const cw = Math.min(W * (env.landscape ? 0.9 : 0.86), availH / (1 / a + 0.2));
    const ch = cw / a;
    const cardTop = top + Math.max(0, (availH - ch - cw * 0.2) / 2);
    const d = diorama(ctx, env, W / 2, cardTop, cw, 0, theme, rnd, { trees: Math.min(8, Math.max(0, +val(env, 'trees') || 0)), shadow: false });
    if (eff === 'steam') {
      steam(ctx, d.cardX - d.c * 0.05, d.baseY, d.c * 1.1, u);
      steam(ctx, d.cardX + d.cardW + d.c * 0.05, d.baseY, d.c, u);
    }
    if (hasPin) tag(ctx, env, W / 2, cardTop, val(env, 'pin'), env.pal.accent, W - 80 * u);
    if (eff === 'snow' || eff === 'sakura') effects(ctx, env, eff, mulberry32(11));
    notice(ctx, env);
  },
};

const multi = {
  id: 'multi',
  name: '多景點組合',
  slots: 4,
  fields: [...commonFields(), area('pins', '地點名稱（每行一個，對應照片 1-4，顯示在照片上方）', () => placeList().slice(0, 4).join('\n')), field('route', '顯示路線虛線', 'yes', { type: 'select', options: [['yes', '顯示'], ['no', '不顯示']] })],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    const rnd = mulberry32(21);
    sky(ctx, env);
    const theme = THEMES[val(env, 'theme')] || THEMES.grass;
    const eff = val(env, 'effect');
    if (eff === 'clouds') effects(ctx, env, 'clouds', mulberry32(5));
    titleArea(ctx, env, env.landscape ? 30 * u : 60 * u);
    const pins = val(env, 'pins').split(/\n/).map((s) => s.trim());
    const n = Math.max(1, env.page.slots.filter((s) => s.assetId).length || (env.preview ? 4 : 1));
    const showPins = env.showText;
    const tsp = showPins ? tagSpace(env) : 0;
    const top = titleSpace(env);
    const area0 = { x: 24 * u, y: top, w: W - 48 * u, h: H - top - 40 * u };
    const cols = env.landscape ? n : n === 1 ? 1 : 2;
    const rows = Math.ceil(n / cols);
    const cellW = area0.w / cols;
    const idx = Array.from({ length: n }, (_, i) => i);
    const rowItems = Array.from({ length: rows }, (_, r) => idx.slice(r * cols, r * cols + cols));
    // 特寫：相框寬度由版面推算；下一列的相框可以壓住上一列地台的下緣（越前面越近）
    const OVER = 0.1; // 每列底下保留的地台高度（相框寬度倍數）
    // 最後一列的地台下緣可以稍微超出畫面（特寫鏡頭）
    const sumK = rowItems.reduce((s, it) => s + 1 / Math.min(...it.map((i) => cardAspect(env, i))) + OVER, 0);
    const cw = Math.min(cellW * 0.9, (area0.h - rows * tsp) / sumK);
    const usedH = rows * tsp + cw * sumK;
    let y = area0.y + Math.max(0, (area0.h - usedH) / 2);
    const layout = [];
    rowItems.forEach((it, r) => {
      const rowCh = Math.max(...it.map((i) => cw / cardAspect(env, i)));
      const offset = ((cols - it.length) * cellW) / 2;
      it.forEach((i, k) => {
        const col = r % 2 ? it.length - 1 - k : k; // 第二列反向，路線成「之」字
        const ch = cw / cardAspect(env, i);
        layout[i] = { x: area0.x + offset + col * cellW + cellW / 2, cardTop: y + tsp + (rowCh - ch) };
      });
      y += tsp + rowCh + cw * OVER;
    });
    if (val(env, 'route') !== 'no' && n > 1) {
      ctx.save();
      ctx.strokeStyle = hexA(pal.accent, 0.8);
      ctx.lineWidth = 6 * u;
      ctx.lineCap = 'round';
      ctx.setLineDash([2 * u, 16 * u]);
      ctx.beginPath();
      layout.forEach(({ x, cardTop }, i) => {
        const yy = cardTop + cw / cardAspect(env, i) / 2;
        i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
      });
      ctx.stroke();
      ctx.restore();
    }
    const res = [];
    for (const it of rowItems) {
      for (const i of it) diorama(ctx, env, layout[i].x, layout[i].cardTop, cw, i, theme, rnd, { trees: 4, shadow: false, phase: 'base' });
      for (const i of it) {
        res[i] = diorama(ctx, env, layout[i].x, layout[i].cardTop, cw, i, theme, rnd, { trees: 4, shadow: false, phase: 'card' });
        if (eff === 'steam') steam(ctx, res[i].cardX + res[i].cardW + res[i].c * 0.02, res[i].baseY, res[i].c * 0.8, u);
        if (showPins) tag(ctx, env, layout[i].x, layout[i].cardTop, pins[i] || (env.preview ? `地點 ${i + 1}` : ''), pal.accent, cellW * 0.96);
      }
    }
    if (eff === 'snow' || eff === 'sakura') effects(ctx, env, eff, mulberry32(13));
    notice(ctx, env);
  },
};

// 移軸（tilt-shift）微縮照片：上下模糊＋提高飽和，讓照片看起來像模型
const tiltshift = {
  id: 'tiltshift',
  name: '移軸微縮照片卡',
  slots: 1,
  fields: [field('title', '標題', () => placeList()[0] || ''), field('subtitle', '副標', () => [state.info.country, state.info.city].filter(Boolean).join(' · ')), field('focus', '清晰帶位置（0-100）', '55', { type: 'number', min: 0, max: 100 }), field('band', '清晰帶寬度（10-60）', '26', { type: 'number', min: 10, max: 60 })],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.paper);
    const m = 50 * u;
    const ph = env.showText ? H - m * 2 - 190 * u : H - m * 2;
    const pw = W - m * 2;
    // 先畫到離屏畫布再處理
    const sharp = document.createElement('canvas');
    sharp.width = Math.round(pw);
    sharp.height = Math.round(ph);
    const sc = sharp.getContext('2d');
    photo(sc, env, 0, 0, 0, pw, ph);
    saturate(sc, pw, ph, 1.35);
    const small = document.createElement('canvas');
    small.width = Math.max(1, Math.round(pw / 14));
    small.height = Math.max(1, Math.round(ph / 14));
    small.getContext('2d').drawImage(sharp, 0, 0, small.width, small.height);
    ctx.save();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small, m, m, pw, ph); // 模糊底圖
    const focus = Math.min(100, Math.max(0, +val(env, 'focus') || 55)) / 100;
    const band = Math.min(60, Math.max(10, +val(env, 'band') || 26)) / 100;
    const mask = document.createElement('canvas');
    mask.width = sharp.width;
    mask.height = sharp.height;
    const mc = mask.getContext('2d');
    const g = mc.createLinearGradient(0, 0, 0, ph);
    const a = Math.max(0, focus - band / 2), b = Math.min(1, focus + band / 2);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(Math.max(0, a - 0.12), 'rgba(0,0,0,0)');
    g.addColorStop(a, 'rgba(0,0,0,1)');
    g.addColorStop(b, 'rgba(0,0,0,1)');
    g.addColorStop(Math.min(1, b + 0.12), 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mc.fillStyle = g;
    mc.fillRect(0, 0, pw, ph);
    mc.globalCompositeOperation = 'source-in';
    mc.drawImage(sharp, 0, 0);
    ctx.drawImage(mask, m, m);
    ctx.restore();
    sharp.width = small.width = mask.width = 0;
    if (env.showText) {
      headline(ctx, env, textOr(env, 'title', '標題').text, m, H - m - 170 * u, pw, 100 * u, { color: pal.ink, size: 70 * u, maxLines: 1 });
      drawText(ctx, val(env, 'subtitle'), m, H - m - 60 * u, pw, { font: font(env, 28 * u, 500, 'sans'), size: 28 * u, color: pal.muted, maxLines: 1 });
    }
    if (env.showCaption) label(ctx, '移軸攝影效果・非 3D 建模・非 AI 生成', W - m, H - m + 4 * u, { font: font(env, 18 * u, 500, 'sans'), color: pal.muted, align: 'right' });
  },
};

function saturate(c, w, h, amt) {
  const ctx = c;
  try {
    const d = ctx.getImageData(0, 0, Math.round(w), Math.round(h));
    const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      p[i] = l + (p[i] - l) * amt;
      p[i + 1] = l + (p[i + 1] - l) * amt;
      p[i + 2] = l + (p[i + 2] - l) * amt;
    }
    ctx.putImageData(d, 0, 0);
  } catch {
    /* 記憶體不足時略過飽和處理 */
  }
}

// AI 生成 3D 場景頁：只有透過 AI 生成的圖片才會標示「AI 生成」
const aiscene = {
  id: 'aiscene',
  name: 'AI 生成 3D 場景頁',
  slots: 1,
  fields: [field('title', '標題', () => placeList()[0] || ''), field('subtitle', '副標', () => [state.info.country, state.info.city].filter(Boolean).join(' · '))],
  render(ctx, env) {
    const { W, H, u } = env;
    photo(ctx, env, 0, 0, 0, W, H);
    const g = ctx.createLinearGradient(0, H * 0.6, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.65)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    if (env.showText) {
      headline(ctx, env, textOr(env, 'title', '標題').text, 60 * u, H - 250 * u, W - 120 * u, 130 * u, { color: '#fff', size: 86 * u, maxLines: 1 });
      drawText(ctx, val(env, 'subtitle'), 60 * u, H - 110 * u, W - 120 * u, { font: font(env, 30 * u, 500, 'sans'), size: 30 * u, color: 'rgba(255,255,255,.85)', maxLines: 1 });
    }
    const a = assetById(env.slot(0).assetId);
    label(ctx, a?.aiGenerated ? `AI 生成作品（${a.aiProvider || 'AI'}）` : '照片・非 AI 生成', W - 24 * u, H - 20 * u, { font: font(env, 18 * u, 600, 'sans'), color: 'rgba(255,255,255,.7)', align: 'right' });
  },
};

export const miniature = {
  id: 'miniature',
  name: '3D 立體微縮旅行世界',
  en: 'Miniature World',
  desc: '把照片做成立在等角投影地台上的相框，加上地形、樹木、雪景、溫泉蒸氣與地點標示（非 AI 圖層設計）。',
  icon: '🏝️',
  aiNote: '這是圖層合成的微縮「風格」設計，不是 3D 建模。需要 AI 全新生成 3D 場景時，請先在「AI 設定」接上你的 AI 服務。',
  templates: [single, multi, tiltshift, aiscene],
  build(newPage) {
    const ids = imageAssets().map((a) => a.id);
    const places = placeList();
    const pages = [newPage('miniature', 'multi', {}, ids.slice(0, 4))];
    ids.slice(0, 3).forEach((id, i) => pages.push(newPage('miniature', 'single', { title: places[i] || '', pin: places[i] || '' }, [id])));
    if (ids[0]) pages.push(newPage('miniature', 'tiltshift', {}, [ids[0]]));
    return pages;
  },
  addable: ['single', 'multi', 'tiltshift'],
};
