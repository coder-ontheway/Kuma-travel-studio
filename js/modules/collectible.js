// 模組 6：旅行收藏卡（支援批次製作）
import { paperTexture, roundRectPath, hexA, mulberry32 } from '../core/canvas.js';
import { state, tripDateText } from '../core/state.js';
import { photo, label, font, FONTS, val, textOr, headline, field, area, drawText, fill } from './kit.js';

const cardFields = () => [
  field('name', '景點名稱', ''),
  field('country', '國家', () => state.info.country),
  field('city', '城市', () => state.info.city),
  field('date', '旅行日期', () => tripDateText()),
  area('feature', '景點特色', ''),
  area('memo', '紀念文字', ''),
  field('no', '編號', 'No.001'),
];

const place = (env) => [val(env, 'country'), val(env, 'city')].filter(Boolean).join(' · ');

function centerCard(env, ratio = 0.68) {
  const { W, H } = env;
  let ch = H * 0.86;
  let cw = ch * ratio;
  if (cw > W * 0.86) {
    cw = W * 0.86;
    ch = cw / ratio;
  }
  return { x: (W - cw) / 2, y: (H - ch) / 2, w: cw, h: ch };
}

function backdrop(ctx, env) {
  const { W, H, pal } = env;
  paperTexture(ctx, W, H, pal.bg);
  const g = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * 0.7);
  g.addColorStop(0, 'rgba(255,255,255,.25)');
  g.addColorStop(1, 'rgba(0,0,0,.12)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function shadowCard(ctx, c, r, fillStyle, u) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.3)';
  ctx.shadowBlur = 40 * u;
  ctx.shadowOffsetY = 18 * u;
  ctx.fillStyle = fillStyle;
  roundRectPath(ctx, c.x, c.y, c.w, c.h, r);
  ctx.fill();
  ctx.restore();
}

const collector = {
  id: 'card',
  name: '收藏卡',
  slots: 1,
  fields: cardFields(),
  render(ctx, env) {
    const { u, pal } = env;
    backdrop(ctx, env);
    const c = centerCard(env);
    const s = c.w / 700;
    shadowCard(ctx, c, 34 * s, pal.ink, u);
    const p = 22 * s;
    const inner = { x: c.x + p, y: c.y + p, w: c.w - p * 2, h: c.h - p * 2 };
    ctx.fillStyle = pal.paper;
    roundRectPath(ctx, inner.x, inner.y, inner.w, inner.h, 22 * s);
    ctx.fill();
    const ph = inner.h * 0.58;
    photo(ctx, env, 0, inner.x + 16 * s, inner.y + 80 * s, inner.w - 32 * s, ph, { radius: 14 * s });
    if (!env.showText) return;
    label(ctx, textOr(env, 'name', '景點名稱').text, inner.x + 24 * s, inner.y + 56 * s, { font: font(env, 40 * s, 800), color: pal.ink });
    label(ctx, val(env, 'no'), inner.x + inner.w - 24 * s, inner.y + 54 * s, { font: `700 ${24 * s}px ${FONTS.mono}`, color: pal.accent, align: 'right' });
    let y = inner.y + 80 * s + ph + 24 * s;
    ctx.fillStyle = pal.accent;
    roundRectPath(ctx, inner.x + 16 * s, y, inner.w - 32 * s, 46 * s, 23 * s);
    ctx.fill();
    label(ctx, [place(env), val(env, 'date')].filter(Boolean).join('  ｜  '), inner.x + inner.w / 2, y + 31 * s, { font: font(env, 22 * s, 700, 'sans'), color: '#fff', align: 'center' });
    y += 66 * s;
    if (env.showCaption) {
      y += drawText(ctx, textOr(env, 'feature', '景點特色').text, inner.x + 26 * s, y, inner.w - 52 * s, { font: font(env, 24 * s, 500, 'sans'), size: 24 * s, color: pal.ink, maxLines: 3, lineHeight: 1.5 }) + 8 * s;
      fill(ctx, hexA(pal.ink, 0.15), inner.x + 26 * s, y, inner.w - 52 * s, 2 * s);
      drawText(ctx, val(env, 'memo'), inner.x + 26 * s, y + 12 * s, inner.w - 52 * s, { font: font(env, 22 * s, 400), size: 22 * s, color: pal.muted, maxLines: 2, lineHeight: 1.5 });
    }
  },
};

const postcard = {
  id: 'postcard',
  name: '復古明信片',
  slots: 1,
  fields: cardFields(),
  render(ctx, env) {
    const { W, H, u, pal } = env;
    backdrop(ctx, env);
    const land = W >= H;
    const c = land ? { x: W * 0.06, y: H * 0.1, w: W * 0.88, h: H * 0.8 } : centerCard(env, 0.7);
    const s = Math.min(c.w, c.h) / 700;
    shadowCard(ctx, c, 6 * s, '#f6eedc', u);
    const m = 26 * s;
    ctx.save();
    ctx.strokeStyle = '#b8402f';
    ctx.lineWidth = 6 * s;
    ctx.setLineDash([18 * s, 10 * s]);
    ctx.strokeRect(c.x + 12 * s, c.y + 12 * s, c.w - 24 * s, c.h - 24 * s);
    ctx.restore();
    const ph = land ? c.h - m * 2 : c.h * 0.62;
    const pw = land ? c.w * 0.55 : c.w - m * 2;
    photo(ctx, env, 0, c.x + m, c.y + m, pw, ph);
    // 復古泛黃
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgba(240,210,160,.35)';
    ctx.fillRect(c.x + m, c.y + m, pw, ph);
    ctx.restore();
    if (!env.showText) return;
    const tx = land ? c.x + m * 2 + pw : c.x + m;
    const tw = land ? c.w - pw - m * 3 : c.w - m * 2;
    let ty = land ? c.y + m + 10 * s : c.y + m + ph + 24 * s;
    label(ctx, 'GREETINGS FROM', tx, ty + 26 * s, { font: `700 ${24 * s}px ${FONTS.display}`, color: '#b8402f', spacing: 4 });
    ty += 40 * s;
    ty += headline(ctx, env, textOr(env, 'name', '景點名稱').text, tx, ty, tw, 110 * s, { color: '#2a2118', size: 66 * s, maxLines: 2 }) + 6 * s;
    label(ctx, [place(env), val(env, 'date')].filter(Boolean).join(' · '), tx, ty + 26 * s, { font: font(env, 24 * s, 600, 'sans'), color: '#6b5a45' });
    ty += 46 * s;
    if (env.showCaption) {
      drawText(ctx, [val(env, 'memo'), val(env, 'feature')].filter(Boolean).join('\n') || (env.preview ? '（紀念文字）' : ''), tx, ty, tw - 130 * s, { font: font(env, 24 * s, 400), size: 24 * s, color: '#4a3d2e', lineHeight: 1.6, maxLines: land ? 8 : 3 });
    }
    stamp(ctx, env, c.x + c.w - m - 110 * s, land ? c.y + c.h - m - 140 * s : c.y + c.h - m - 140 * s, 100 * s, 126 * s, true);
  },
};

function perforated(ctx, x, y, w, h, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = x; i <= x + w; i += r * 2.6) {
    ctx.beginPath();
    ctx.arc(i, y, r, 0, Math.PI * 2);
    ctx.arc(i, y + h, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let j = y; j <= y + h; j += r * 2.6) {
    ctx.beginPath();
    ctx.arc(x, j, r, 0, Math.PI * 2);
    ctx.arc(x + w, j, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function stamp(ctx, env, x, y, w, h, small) {
  const { pal } = env;
  const r = w / 22;
  const tmp = document.createElement('canvas');
  tmp.width = Math.ceil(w + r * 2);
  tmp.height = Math.ceil(h + r * 2);
  const t = tmp.getContext('2d');
  perforated(t, r, r, w, h, r, '#fff');
  t.globalCompositeOperation = 'source-atop';
  photo(t, env, 0, r * 2.2, r * 2.2, w - r * 2.4, h * (small ? 0.78 : 0.7) - r * 2);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.25)';
  ctx.shadowBlur = r * 2;
  ctx.drawImage(tmp, x - r, y - r);
  ctx.restore();
  tmp.width = tmp.height = 0;
  void pal;
}

const stampTpl = {
  id: 'stamp',
  name: '旅遊郵票',
  slots: 1,
  fields: [...cardFields(), field('value', '面額文字', '¥ 84')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    backdrop(ctx, env);
    const c = centerCard(env, 0.8);
    const r = c.w / 40;
    const tmp = document.createElement('canvas');
    tmp.width = W;
    tmp.height = H;
    const t = tmp.getContext('2d');
    perforated(t, c.x, c.y, c.w, c.h, r, pal.paper);
    t.globalCompositeOperation = 'source-atop';
    const m = r * 2.4;
    photo(t, env, 0, c.x + m, c.y + m, c.w - m * 2, c.h * 0.74 - m);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.3)';
    ctx.shadowBlur = 30 * u;
    ctx.shadowOffsetY = 12 * u;
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
    tmp.width = tmp.height = 0;
    if (!env.showText) return;
    const s = c.w / 700;
    label(ctx, val(env, 'value'), c.x + c.w - m - 10 * s, c.y + m + 64 * s, { font: `800 ${54 * s}px ${FONTS.display}`, color: '#fff', align: 'right', shadow: 'rgba(0,0,0,.6)' });
    const ty = c.y + c.h * 0.74 + 20 * s;
    headline(ctx, env, textOr(env, 'name', '景點名稱').text, c.x + m, ty, c.w - m * 2, 90 * s, { color: pal.ink, size: 58 * s, maxLines: 1, align: 'center' });
    label(ctx, [val(env, 'country').toUpperCase(), val(env, 'city'), val(env, 'date')].filter(Boolean).join('  ·  '), c.x + c.w / 2, c.y + c.h - m - 6 * s, { font: font(env, 24 * s, 600, 'sans'), color: pal.accent, align: 'center', spacing: 3 });
    // 郵戳
    ctx.save();
    ctx.translate(c.x + c.w * 0.18, c.y + c.h * 0.62);
    ctx.rotate(-0.25);
    ctx.strokeStyle = 'rgba(30,30,30,.55)';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 80 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 64 * s, 0, Math.PI * 2);
    ctx.stroke();
    label(ctx, val(env, 'date') || 'TRAVEL', 0, 8 * s, { font: `700 ${20 * s}px ${FONTS.mono}`, color: 'rgba(30,30,30,.65)', align: 'center' });
    ctx.restore();
  },
};

const limited = {
  id: 'limited',
  name: '限定紀念卡',
  slots: 1,
  fields: [...cardFields(), field('edition', '限定字樣', 'LIMITED EDITION')],
  render(ctx, env) {
    const { u } = env;
    backdrop(ctx, env);
    const c = centerCard(env);
    const s = c.w / 700;
    // 鐳射箔邊框
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 40 * u;
    ctx.shadowOffsetY = 16 * u;
    const g = ctx.createLinearGradient(c.x, c.y, c.x + c.w, c.y + c.h);
    ['#f7d9ff', '#b8f2ff', '#fff4b3', '#ffc6d9', '#c9ffd9', '#d4c2ff'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
    ctx.fillStyle = g;
    roundRectPath(ctx, c.x, c.y, c.w, c.h, 30 * s);
    ctx.fill();
    ctx.restore();
    const p = 18 * s;
    photo(ctx, env, 0, c.x + p, c.y + p, c.w - p * 2, c.h - p * 2, { radius: 20 * s });
    // 全息光澤
    ctx.save();
    roundRectPath(ctx, c.x + p, c.y + p, c.w - p * 2, c.h - p * 2, 20 * s);
    ctx.clip();
    ctx.globalCompositeOperation = 'overlay';
    const h = ctx.createLinearGradient(c.x, c.y + c.h, c.x + c.w, c.y);
    h.addColorStop(0.2, 'rgba(255,255,255,0)');
    h.addColorStop(0.45, 'rgba(255,255,255,.55)');
    h.addColorStop(0.55, 'rgba(180,220,255,.4)');
    h.addColorStop(0.8, 'rgba(255,255,255,0)');
    ctx.fillStyle = h;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.globalCompositeOperation = 'source-over';
    const sc = ctx.createLinearGradient(0, c.y + c.h * 0.55, 0, c.y + c.h);
    sc.addColorStop(0, 'rgba(0,0,0,0)');
    sc.addColorStop(1, 'rgba(0,0,0,.8)');
    ctx.fillStyle = sc;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.restore();
    if (!env.showText) return;
    label(ctx, val(env, 'edition'), c.x + c.w / 2, c.y + p + 56 * s, { font: `700 ${26 * s}px ${FONTS.display}`, color: '#fff', align: 'center', spacing: 8, shadow: 'rgba(0,0,0,.7)' });
    headline(ctx, env, textOr(env, 'name', '景點名稱').text, c.x + 50 * s, c.y + c.h - 250 * s, c.w - 100 * s, 120 * s, { color: '#fff', size: 72 * s, maxLines: 2, align: 'center' });
    label(ctx, [place(env), val(env, 'date')].filter(Boolean).join('  ｜  '), c.x + c.w / 2, c.y + c.h - 100 * s, { font: font(env, 24 * s, 600, 'sans'), color: 'rgba(255,255,255,.9)', align: 'center' });
    label(ctx, val(env, 'no'), c.x + c.w / 2, c.y + c.h - 56 * s, { font: `700 ${22 * s}px ${FONTS.mono}`, color: 'rgba(255,255,255,.75)', align: 'center', spacing: 4 });
  },
};

const passport = {
  id: 'passport',
  name: '旅行護照卡',
  slots: 1,
  fields: [...cardFields(), field('traveler', '旅人名稱', 'KUMA')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    backdrop(ctx, env);
    const land = W >= H;
    const c = land ? { x: W * 0.08, y: H * 0.14, w: W * 0.84, h: H * 0.72 } : (() => { const w = W * 0.88; return { x: W * 0.06, y: (H - w * 0.68) / 2, w, h: w * 0.68 }; })();
    const s = Math.min(c.w / 1000, c.h / 680);
    shadowCard(ctx, c, 26 * s, '#efe9da', u);
    // 底紋
    ctx.save();
    roundRectPath(ctx, c.x, c.y, c.w, c.h, 26 * s);
    ctx.clip();
    ctx.strokeStyle = hexA(pal.accent2, 0.12);
    ctx.lineWidth = 2 * s;
    for (let i = 0; i < 40; i++) {
      ctx.beginPath();
      for (let x = 0; x <= c.w; x += 10) ctx.lineTo(c.x + x, c.y + i * 22 * s + Math.sin(x / (60 * s) + i) * 8 * s);
      ctx.stroke();
    }
    fill(ctx, pal.accent2, c.x, c.y, c.w, 90 * s);
    ctx.restore();
    label(ctx, 'TRAVEL PASSPORT  ·  旅行護照', c.x + 40 * s, c.y + 58 * s, { font: `700 ${32 * s}px ${FONTS.sans}`, color: '#fff', spacing: 4 });
    const pw = c.w * 0.32;
    photo(ctx, env, 0, c.x + 40 * s, c.y + 130 * s, pw, c.h - 210 * s, { radius: 10 * s });
    if (env.showText) {
      const x = c.x + 80 * s + pw;
      let y = c.y + 160 * s;
      const rows = [['旅人 / NAME', val(env, 'traveler')], ['目的地 / DESTINATION', val(env, 'name')], ['國家・城市 / PLACE', place(env)], ['日期 / DATE', val(env, 'date')]];
      for (const [k, v] of rows) {
        label(ctx, k, x, y, { font: `600 ${20 * s}px ${FONTS.sans}`, color: pal.muted, spacing: 2 });
        label(ctx, v || (env.preview ? '—' : ''), x, y + 46 * s, { font: font(env, 36 * s, 700), color: '#1d1a16' });
        y += 100 * s;
      }
      label(ctx, `P<${(val(env, 'traveler') || 'KUMA').toUpperCase().replace(/\s/g, '<')}<<${val(env, 'no').replace(/\W/g, '')}<<<<<<<<<<<<<<<<`, c.x + 40 * s, c.y + c.h - 30 * s, { font: `600 ${24 * s}px ${FONTS.mono}`, color: 'rgba(0,0,0,.45)' });
    }
    // 入境章
    const rnd = mulberry32((val(env, 'name') || 'x').length + 3);
    ctx.save();
    ctx.translate(c.x + c.w - 170 * s, c.y + c.h - 190 * s);
    ctx.rotate(-0.2 + rnd() * 0.2);
    ctx.strokeStyle = hexA(pal.accent, 0.75);
    ctx.lineWidth = 5 * s;
    roundRectPath(ctx, -120 * s, -64 * s, 240 * s, 128 * s, 18 * s);
    ctx.stroke();
    label(ctx, 'ARRIVED', 0, -10 * s, { font: `800 ${34 * s}px ${FONTS.sans}`, color: hexA(pal.accent, 0.8), align: 'center', spacing: 4 });
    label(ctx, val(env, 'date') || '', 0, 36 * s, { font: `700 ${22 * s}px ${FONTS.mono}`, color: hexA(pal.accent, 0.8), align: 'center' });
    ctx.restore();
  },
};

export const collectible = {
  id: 'collectible',
  name: '旅行收藏卡',
  en: 'Collectible Cards',
  desc: '每個景點一張：收藏卡、復古明信片、旅遊郵票、限定紀念卡、旅行護照卡，可批次製作整組下載。',
  icon: '🎴',
  templates: [collector, postcard, stampTpl, limited, passport],
  build(newPage) {
    const imgs = state.assets.filter((a) => a.kind === 'image' && !a.error);
    return imgs.slice(0, 12).map((a, i) => newPage('collectible', 'card', { name: a.place || '', memo: a.caption || '', no: `No.${String(i + 1).padStart(3, '0')}` }, [a.id]));
  },
  addable: ['card', 'postcard', 'stamp', 'limited', 'passport'],
  batch: true,
};
