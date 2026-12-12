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
const CW = 1.22; // 相框寬度（以地台半寬為單位），讓地台與樹木露出更多

// 依照片比例決定相框比例（限制在 3:4 ～ 3:2 之間，避免太細長）
function cardAspect(env, i) {
  const im = env.img(i);
  const a = im && im.width && im.height ? im.width / im.height : 4 / 3;
  return Math.min(1.5, Math.max(0.75, a));
}

// 在指定方框內放得下的地台半寬
function fitDiorama(env, i, box, pinSpace) {
  const a = cardAspect(env, i);
  const k = CW / a + T30 + 0.3 + 0.14; // 相框高 + 地台頂面 + 地台厚度 + 陰影（皆以半寬 c 為單位）
  return Math.min((box.w / 2) * 0.96, (box.h - pinSpace) / k);
}

// 等角地台（純地形，不再把照片扭曲貼到頂面）
function plinth(ctx, cx, cy, c, theme, rnd) {
  const s = c * T30;
  const height = c * 0.3;
  const R = [cx + c, cy];
  const B = [cx, cy + s];
  const L = [cx - c, cy];
  const Tp = [cx, cy - s];
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s + height + c * 0.04, c * 0.9, s * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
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
    const d = grassH + c * 0.03 + rnd() * (height - grassH - c * 0.06);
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
  // 頂面小草點／雪點，增加質感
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

// 一組微縮場景：地台 + 正立的照片相框（照片不變形、文字保持可讀）+ 前後樹木
function diorama(ctx, env, cx, cy, c, imgIndex, theme, rnd, opts = {}) {
  const p = plinth(ctx, cx, cy, c, theme, rnd);
  const snowy = theme === THEMES.snow;
  const treeN = opts.trees ?? 4;
  // 後方樹木（在相框後面）
  const back = [[-0.78, -0.08], [0.76, -0.1], [-0.5, -0.24], [0.52, -0.26]];
  back.slice(0, Math.min(4, treeN)).forEach(([dx, dy]) => tree(ctx, cx + dx * c, cy + dy * c, c * (0.07 + rnd() * 0.03), snowy, rnd));
  // 相框：底部立在地台中央
  const a = cardAspect(env, imgIndex);
  const cw = c * CW;
  const ch = cw / a;
  const pad = cw * 0.035;
  const x = cx - cw / 2;
  const baseY = cy + p.s * 0.28;
  const y = baseY - ch;
  // 相框在地台上的影子（往右後方）
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x + cw, baseY);
  ctx.lineTo(x + cw + c * 0.16, baseY - c * 0.09);
  ctx.lineTo(x + c * 0.16, baseY - c * 0.09);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // 支架
  ctx.save();
  ctx.fillStyle = '#6b4a2f';
  const legW = c * 0.035;
  [0.18, 0.82].forEach((t) => ctx.fillRect(x + cw * t - legW / 2, baseY - c * 0.02, legW, c * 0.08));
  ctx.restore();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.28)';
  ctx.shadowBlur = c * 0.06;
  ctx.shadowOffsetY = c * 0.025;
  ctx.fillStyle = '#fffdf8';
  roundRectPath(ctx, x, y, cw, ch, c * 0.025);
  ctx.fill();
  ctx.restore();
  photo(ctx, env, imgIndex, x + pad, y + pad, cw - pad * 2, ch - pad * 2);
  // 前方樹木（在相框兩側下緣，營造立體深度）
  const front = [[-0.55, 0.3], [0.56, 0.28], [-0.3, 0.44], [0.32, 0.43]];
  if (treeN > 4) front.slice(0, treeN - 4).forEach(([dx, dy]) => tree(ctx, cx + dx * c, cy + dy * c, c * (0.06 + rnd() * 0.02), snowy, rnd));
  return { cardTop: y, cardX: x, cardW: cw, cardH: ch, baseY, ...p };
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

// 地點名牌：正立的膠囊標籤，壓在相框上緣，一定水平好讀
function tag(ctx, env, x, y, text, color, maxW) {
  const { u } = env;
  if (!text) return;
  ctx.save();
  let size = 30 * u;
  ctx.font = font(env, size, 700, 'sans');
  let tw = ctx.measureText(text).width;
  const limit = maxW - 70 * u;
  if (tw > limit) {
    size = Math.max(18 * u, size * (limit / tw));
    ctx.font = font(env, size, 700, 'sans');
    tw = ctx.measureText(text).width;
  }
  const hgt = size + 26 * u;
  const w = Math.min(maxW, tw + 64 * u);
  ctx.shadowColor = 'rgba(0,0,0,.25)';
  ctx.shadowBlur = 12 * u;
  ctx.shadowOffsetY = 3 * u;
  ctx.fillStyle = '#fff';
  roundRectPath(ctx, x - w / 2, y - hgt / 2, w, hgt, hgt / 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x - w / 2 + 24 * u, y, 8 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 10 * u, y + 1 * u, w - 60 * u);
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
  headline(ctx, env, t.text, 60 * u, y, W - 120 * u, 140 * u, { color: pal.ink, size: 86 * u, maxLines: 2, align: 'center' });
  const sub = textOr(env, 'subtitle', '');
  if (sub.text) drawText(ctx, sub.text, 60 * u, y + 130 * u, W - 120 * u, { font: font(env, 30 * u, 500, 'sans'), size: 30 * u, color: pal.muted, align: 'center', maxLines: 1 });
}

const commonFields = () => [
  field('title', '標題', () => state.info.title || placeList()[0] || ''),
  field('subtitle', '副標', () => [state.info.country, state.info.city].filter(Boolean).join(' · ')),
  field('theme', '地形', 'grass', { type: 'select', options: Object.entries(THEMES).map(([id, t]) => [id, t.name]) }),
  field('effect', '環境效果', 'clouds', { type: 'select', options: Object.entries(EFFECTS) }),
];

const single = {
  id: 'single',
  name: '單一景點微縮',
  slots: 1,
  fields: [...commonFields(), field('pin', '地點標示', () => placeList()[0] || ''), field('trees', '樹木數量（0-8）', '6', { type: 'number', min: 0, max: 8 })],
  render(ctx, env) {
    const { W, H, u } = env;
    const rnd = mulberry32(7);
    sky(ctx, env);
    const theme = THEMES[val(env, 'theme')] || THEMES.grass;
    const eff = val(env, 'effect');
    if (eff === 'clouds') effects(ctx, env, 'clouds', mulberry32(3));
    const top = env.showText ? (env.landscape ? 210 * u : 260 * u) : 60 * u;
    titleArea(ctx, env, env.landscape ? 40 * u : 80 * u);
    const box = { x: 60 * u, y: top, w: W - 120 * u, h: H - top - 70 * u };
    const c = fitDiorama(env, 0, box, 40 * u);
    const a = cardAspect(env, 0);
    const totalH = c * (CW / a + T30 + 0.3 + 0.14);
    const cy = box.y + 40 * u + (box.h - 40 * u - totalH) / 2 + c * (CW / a) - T30 * c * 0.28;
    const d = diorama(ctx, env, W / 2, cy, c, 0, theme, rnd, { trees: Math.min(8, Math.max(0, +val(env, 'trees') || 0)) });
    if (eff === 'steam') {
      steam(ctx, d.cardX - c * 0.05, d.baseY, c * 1.2, u);
      steam(ctx, d.cardX + d.cardW + c * 0.05, d.baseY, c, u);
    }
    if (env.showText) tag(ctx, env, W / 2, d.cardTop, val(env, 'pin'), env.pal.accent, d.cardW * 0.9);
    if (eff === 'snow' || eff === 'sakura') effects(ctx, env, eff, mulberry32(11));
    notice(ctx, env);
  },
};

const multi = {
  id: 'multi',
  name: '多景點組合',
  slots: 4,
  fields: [...commonFields(), area('pins', '地點標示（每行一個，對應照片 1-4）', () => placeList().slice(0, 4).join('\n')), field('route', '顯示路線虛線', 'yes', { type: 'select', options: [['yes', '顯示'], ['no', '不顯示']] })],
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
    const top = env.showText ? (env.landscape ? 200 * u : 250 * u) : 50 * u;
    const area0 = { x: 40 * u, y: top, w: W - 80 * u, h: H - top - 60 * u };
    const cols = env.landscape ? n : n === 1 ? 1 : 2;
    const rows = Math.ceil(n / cols);
    const cellW = area0.w / cols;
    const cellH = area0.h / rows;
    const pinSpace = 36 * u;
    const cells = Array.from({ length: n }, (_, i) => {
      const r = Math.floor(i / cols);
      // 每一列從左到右；第二列反向，路線成「之」字
      const col = r % 2 ? cols - 1 - (i % cols) : i % cols;
      const cnt = Math.min(cols, n - r * cols);
      const offset = (cols - cnt) * cellW / 2;
      return { x: area0.x + offset + col * cellW, y: area0.y + r * cellH, w: cellW, h: cellH };
    });
    const cs = cells.map((b, i) => fitDiorama(env, i, { ...b, w: b.w * 0.94, h: b.h * 0.96 }, pinSpace));
    const c = Math.min(...cs);
    const layout = cells.map((b, i) => {
      const a = cardAspect(env, i);
      const totalH = c * (CW / a + T30 + 0.3 + 0.14);
      const cy = b.y + pinSpace + (b.h - pinSpace - totalH) / 2 + c * (CW / a) - T30 * c * 0.28;
      return { x: b.x + b.w / 2, cy };
    });
    if (val(env, 'route') !== 'no' && n > 1) {
      ctx.save();
      ctx.strokeStyle = hexA(pal.accent, 0.8);
      ctx.lineWidth = 6 * u;
      ctx.lineCap = 'round';
      ctx.setLineDash([2 * u, 16 * u]);
      ctx.beginPath();
      layout.forEach(({ x, cy }, i) => (i ? ctx.lineTo(x, cy + c * 0.75) : ctx.moveTo(x, cy + c * 0.75)));
      ctx.stroke();
      ctx.restore();
    }
    const order = layout.map((_, i) => i).sort((a, b) => layout[a].cy - layout[b].cy);
    const res = [];
    for (const i of order) {
      res[i] = diorama(ctx, env, layout[i].x, layout[i].cy, c, i, theme, rnd, { trees: 4 });
      if (eff === 'steam') steam(ctx, res[i].cardX + res[i].cardW + c * 0.02, res[i].baseY, c * 0.8, u);
    }
    if (env.showText) for (const i of order) tag(ctx, env, layout[i].x, res[i].cardTop, pins[i] || (env.preview ? `地點 ${i + 1}` : ''), pal.accent, res[i].cardW * 0.92);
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
