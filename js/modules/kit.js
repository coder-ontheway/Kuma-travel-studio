// 模板共用小工具
import { drawText, drawPhoto, font, FONTS, fitText, wrapText } from '../core/canvas.js';

export { drawText, drawPhoto, font, FONTS, fitText, wrapText };

// 取得欄位文字；空白時在預覽顯示提示，匯出時不畫
export function val(env, key) {
  return String(env.f[key] ?? '').trim();
}

export function textOr(env, key, hint) {
  const v = val(env, key);
  if (v) return { text: v, hint: false };
  return env.preview ? { text: hint || '（在編輯面板輸入文字）', hint: true } : { text: '', hint: false };
}

// 畫文字區塊（尊重「是否顯示文字」設定）
export function block(ctx, env, key, x, y, w, o = {}) {
  if (!env.showText && !o.force) return 0;
  const t = textOr(env, key, o.hint);
  if (!t.text) return 0;
  return drawText(ctx, t.text, x, y, w, { ...o, color: t.hint ? hintColor(o.color) : o.color });
}

export function hintColor(c = '#000') {
  return c.startsWith('#') && isLight(c) ? 'rgba(255,255,255,.45)' : 'rgba(0,0,0,.3)';
}

export function isLight(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  const r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

export function photo(ctx, env, i, x, y, w, h, o = {}) {
  drawPhoto(ctx, env.img(i), x, y, w, h, env.slot(i), { ...o, placeholder: env.preview ? `照片 ${i + 1}` : '' });
}

export function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function line(ctx, x1, y1, x2, y2, color, wdt = 2, dash) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = wdt;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function label(ctx, text, x, y, o = {}) {
  if (!text) return;
  ctx.save();
  ctx.font = o.font;
  ctx.fillStyle = o.color || '#000';
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'alphabetic';
  if (o.spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${o.spacing}px`;
  if (o.shadow) {
    ctx.shadowColor = o.shadow;
    ctx.shadowBlur = 18;
  }
  ctx.fillText(text, x, y);
  ctx.restore();
}

// 大標題：自動縮字級並繪製，回傳高度
export function headline(ctx, env, text, x, y, w, h, o = {}) {
  if (!text) return 0;
  const fam = o.family ? FONTS[o.family] : FONTS[env.style.font];
  const size = fitText(ctx, text, w, h, { size: o.size || 110 * env.u, min: o.min || 28 * env.u, family: fam, weight: o.weight || 800, lineHeight: o.lh || 1.18, maxLines: o.maxLines });
  return drawText(ctx, text, x, y, w, { font: `${o.weight || 800} ${size}px ${fam}`, size, lineHeight: o.lh || 1.18, color: o.color, align: o.align, shadow: o.shadow, maxLines: o.maxLines });
}

export function scrim(ctx, x, y, w, h, dir = 'bottom', strength = 0.65) {
  const g = dir === 'bottom' ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(0, y + h, 0, y);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

export const field = (key, label, def = '', extra = {}) => ({ key, label, default: def, ...extra });
export const area = (key, label, def = '', extra = {}) => ({ key, label, default: def, type: 'textarea', ...extra });
