// 模組 2：3D 立體微縮旅行世界（非 AI 版面設計工具）
// 說明：這裡用「等角投影（isometric）圖層合成」把你的照片貼到立體地台上，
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

// 把照片（裁成正方形）以仿射變換貼到菱形頂面
function drawTopFace(ctx, env, imgIndex, o, ux, uy) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(o.x, o.y);
  ctx.lineTo(o.x + ux.x, o.y + ux.y);
  ctx.lineTo(o.x + ux.x + uy.x, o.y + ux.y + uy.y);
  ctx.lineTo(o.x + uy.x, o.y + uy.y);
  ctx.closePath();
  ctx.clip();
  const S = 1000;
  ctx.transform(ux.x / S, ux.y / S, uy.x / S, uy.y / S, o.x, o.y);
  photo(ctx, env, imgIndex, 0, 0, S, S);
  ctx.restore();
}

function face(ctx, pts, fillStyle) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

// 一座立體地台：頂面照片 + 兩側地層
function block(ctx, env, cx, cy, size, height, imgIndex, theme, rnd, opts = {}) {
  const c = Math.cos(Math.PI / 6) * size;
  const s = Math.sin(Math.PI / 6) * size;
  const top = { x: cx, y: cy - s };
  const ux = { x: c, y: s };
  const uy = { x: -c, y: s };
  const R = [cx + c, cy];
  const B = [cx, cy + s];
  const L = [cx - c, cy];
  // 陰影
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.filter = 'none';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s + height + size * 0.08, c * 1.05, s * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const grassH = Math.min(height * 0.18, size * 0.06);
  // 右側面
  const gR = ctx.createLinearGradient(0, cy, 0, cy + s + height);
  gR.addColorStop(0, theme.soil1);
  gR.addColorStop(1, theme.soil2);
  face(ctx, [R, B, [B[0], B[1] + height], [R[0], R[1] + height]], gR);
  face(ctx, [L, B, [B[0], B[1] + height], [L[0], L[1] + height]], shade(gR, ctx, cy, s, height, theme, 0.82));
  face(ctx, [R, B, [B[0], B[1] + grassH], [R[0], R[1] + grassH]], theme.side1);
  face(ctx, [L, B, [B[0], B[1] + grassH], [L[0], L[1] + grassH]], theme.side2);
  // 地層紋理（石塊）
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const t = rnd();
    const d = grassH + rnd() * (height - grassH - 8);
    const leftSide = rnd() > 0.5;
    const ax = leftSide ? L[0] + (B[0] - L[0]) * t : B[0] + (R[0] - B[0]) * t;
    const ay = leftSide ? L[1] + (B[1] - L[1]) * t + d : B[1] + (R[1] - B[1]) * t + d;
    ctx.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(ax, ay, size * (0.015 + rnd() * 0.02), size * (0.008 + rnd() * 0.01), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // 頂面
  face(ctx, [[top.x, top.y], R, B, L], theme.top);
  const inset = 0.06;
  const o2 = { x: top.x + (ux.x + uy.x) * inset, y: top.y + (ux.y + uy.y) * inset };
  const k = 1 - inset * 2;
  drawTopFace(ctx, env, imgIndex, o2, { x: ux.x * k, y: ux.y * k }, { x: uy.x * k, y: uy.y * k });
  // 頂面邊緣高光
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = size * 0.008;
  ctx.beginPath();
  ctx.moveTo(L[0], L[1]);
  ctx.lineTo(top.x, top.y);
  ctx.lineTo(R[0], R[1]);
  ctx.stroke();
  ctx.restore();
  // 樹木（放在頂面邊緣，不遮住照片主體）
  if (opts.trees) {
    const spots = [
      [0.04, 0.5], [0.08, 0.2], [0.5, 0.04], [0.22, 0.06], [0.95, 0.6], [0.6, 0.96], [0.9, 0.85],
    ];
    spots.slice(0, opts.trees).forEach(([a, b]) => {
      const px = top.x + ux.x * a + uy.x * b;
      const py = top.y + ux.y * a + uy.y * b;
      tree(ctx, px, py, size * (0.05 + rnd() * 0.03), theme === THEMES.snow, rnd);
    });
  }
  return { top, R, B, L };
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

function pin(ctx, env, x, y, text, color) {
  const { u } = env;
  if (!text) return;
  ctx.save();
  const r = 18 * u;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y - r * 2.2, r, Math.PI, 0);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y - r * 2.2, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = font(env, 28 * u, 700, 'sans');
  const tw = ctx.measureText(text).width;
  const bx = x - tw / 2 - 18 * u;
  const by = y - r * 2.2 - r - 62 * u;
  ctx.shadowColor = 'rgba(0,0,0,.25)';
  ctx.shadowBlur = 10 * u;
  ctx.fillStyle = '#fff';
  roundRectPath(ctx, bx, by, tw + 36 * u, 48 * u, 24 * u);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#222';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, by + 25 * u);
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
  fields: [...commonFields(), field('pin', '地點標示', () => placeList()[0] || ''), field('trees', '樹木數量（0-7）', '5', { type: 'number', min: 0, max: 7 })],
  render(ctx, env) {
    const { W, H, u } = env;
    const rnd = mulberry32(7);
    sky(ctx, env);
    const theme = THEMES[val(env, 'theme')] || THEMES.grass;
    const eff = val(env, 'effect');
    if (eff === 'clouds') effects(ctx, env, 'clouds', mulberry32(3));
    titleArea(ctx, env, env.landscape ? 50 * u : 90 * u);
    const size = Math.min(W * 0.62, H * (env.landscape ? 0.5 : 0.42)) / Math.cos(Math.PI / 6) * 0.9;
    const cy = env.landscape ? H * 0.52 : H * 0.55;
    const b = block(ctx, env, W / 2, cy, size, size * 0.34, 0, theme, rnd, { trees: +val(env, 'trees') || 0 });
    if (eff === 'steam') {
      steam(ctx, W / 2 - size * 0.3, cy - size * 0.1, size, u);
      steam(ctx, W / 2 + size * 0.35, cy - size * 0.05, size * 0.8, u);
    }
    if (env.showText) pin(ctx, env, b.top.x + size * 0.1, cy - size * 0.1, val(env, 'pin'), env.pal.accent);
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
    titleArea(ctx, env, 60 * u);
    const pins = val(env, 'pins').split(/\n/).map((s) => s.trim());
    const n = Math.max(1, env.page.slots.filter((s) => s.assetId).length || (env.preview ? 4 : 1));
    const size = Math.min(W, H) * (n > 2 ? 0.3 : 0.38);
    const area0 = { x: W * 0.12, y: env.landscape ? H * 0.38 : H * 0.36, w: W * 0.76, h: H * (env.landscape ? 0.45 : 0.5) };
    const pos = n === 1 ? [[0.5, 0.5]] : n === 2 ? [[0.28, 0.3], [0.72, 0.72]] : n === 3 ? [[0.22, 0.25], [0.78, 0.4], [0.35, 0.85]] : [[0.2, 0.18], [0.8, 0.28], [0.25, 0.75], [0.78, 0.9]];
    const centers = pos.map(([a, b]) => [area0.x + a * area0.w, area0.y + b * area0.h]);
    if (val(env, 'route') !== 'no' && n > 1) {
      ctx.save();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 6 * u;
      ctx.setLineDash([18 * u, 14 * u]);
      ctx.beginPath();
      centers.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + size * 0.3) : ctx.moveTo(x, y + size * 0.3)));
      ctx.stroke();
      ctx.restore();
    }
    const order = centers.map((c, i) => i).sort((a, b) => centers[a][1] - centers[b][1]);
    for (const i of order) {
      const [x, y] = centers[i];
      block(ctx, env, x, y, size, size * 0.28, i, theme, rnd, { trees: 3 });
      if (eff === 'steam') steam(ctx, x, y - size * 0.1, size * 0.7, u);
    }
    if (env.showText) for (const i of order) pin(ctx, env, centers[i][0], centers[i][1] - size * 0.15, pins[i] || (env.preview ? `地點 ${i + 1}` : ''), pal.accent);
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
  desc: '把照片放上等角投影立體地台，加上地形、樹木、雪景、溫泉蒸氣與地點標示（非 AI 圖層設計）。',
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
