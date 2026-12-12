// 模組 5：旅行藝術明信片
// 無 AI 模式：以程式濾鏡＋版面設計模擬風格，成品上標示「非 AI 生成」。
// AI 模式：透過 AI Provider Adapter 生成，生成結果會成為新素材並標示「AI 生成」。

import { paperTexture, roundRectPath } from '../core/canvas.js';
import { state, imageAssets, assetById, tripDateText, placeList } from '../core/state.js';
import * as F from '../core/filters.js';
import { photo, label, font, FONTS, val, textOr, headline, field, area, drawText } from './kit.js';

export const ART_STYLES = [
  ['anime', '日本動畫電影風'],
  ['picturebook', '童話繪本風'],
  ['watercolor', '水彩畫風'],
  ['oil', '油畫風'],
  ['retro', '復古日本觀光海報風'],
  ['miniature', '3D 微縮模型風'],
  ['cinema', '電影海報風'],
];

function processed(env, i, w, h, style) {
  const scale = Math.min(1, 1100 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  photo(ctx, env, i, 0, 0, c.width, c.height);
  if (!env.img(i)) return c;
  try {
    switch (style) {
      case 'anime':
        F.adjust(c, { sat: 1.45, bright: 12, contrast: 1.08 });
        F.softBlur(c, 2.2);
        F.posterize(c, 7);
        F.edges(c, { threshold: 90, alpha: 0.7, color: [40, 40, 60] });
        break;
      case 'picturebook':
        F.adjust(c, { sat: 0.85, bright: 28, contrast: 0.85, warm: 8 });
        F.softBlur(c, 3);
        F.posterize(c, 6);
        F.edges(c, { threshold: 70, alpha: 0.55, color: [90, 60, 40] });
        F.paperGrain(c, 4, 18);
        break;
      case 'watercolor':
        F.adjust(c, { sat: 1.1, bright: 20, contrast: 0.9 });
        F.softBlur(c, 4);
        F.posterize(c, 9);
        F.edges(c, { threshold: 55, alpha: 0.35, color: [70, 60, 70] });
        F.paperGrain(c, 7, 26);
        break;
      case 'oil':
        F.adjust(c, { sat: 1.3, contrast: 1.1, warm: 6 });
        F.brushStrokes(c, { size: Math.max(5, c.width / 110) });
        F.paperGrain(c, 3, 12);
        break;
      case 'retro':
        F.adjust(c, { contrast: 1.2 });
        F.gradientMap(c, ['#1f3a4d', '#c4473a', '#e9a75b', '#f4e4c1']);
        F.halftone(c, Math.max(6, c.width / 120), 'rgba(31,58,77,.12)');
        break;
      case 'miniature':
        F.adjust(c, { sat: 1.5, contrast: 1.1, bright: 6 });
        tiltBlur(c);
        break;
      case 'cinema':
        F.adjust(c, { sat: 0.9, contrast: 1.15 });
        teal(c);
        F.vignette(c, 'rgba(0,0,0,.55)');
        break;
    }
  } catch (e) {
    console.warn('filter failed', e);
  }
  return c;
}

function tiltBlur(c) {
  const sharp = document.createElement('canvas');
  sharp.width = c.width;
  sharp.height = c.height;
  sharp.getContext('2d').drawImage(c, 0, 0);
  F.softBlur(c, 12);
  const m = sharp.getContext('2d');
  m.globalCompositeOperation = 'destination-in';
  const g = m.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0.2, 'rgba(0,0,0,0)');
  g.addColorStop(0.42, 'rgba(0,0,0,1)');
  g.addColorStop(0.68, 'rgba(0,0,0,1)');
  g.addColorStop(0.88, 'rgba(0,0,0,0)');
  m.fillStyle = g;
  m.fillRect(0, 0, c.width, c.height);
  c.getContext('2d').drawImage(sharp, 0, 0);
  sharp.width = sharp.height = 0;
}

function teal(c) {
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, 'rgba(0,110,130,.7)');
  g.addColorStop(1, 'rgba(255,140,50,.6)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.restore();
}

function badgeText(env) {
  const a = assetById(env.slot(0).assetId);
  if (a?.aiGenerated) return `AI 生成作品（${a.aiProvider || 'AI'}）`;
  return '程式濾鏡風格・非 AI 生成';
}

const art = {
  id: 'art',
  name: '藝術明信片',
  slots: 1,
  fields: [
    field('style', '藝術風格', 'watercolor', { type: 'select', options: ART_STYLES }),
    field('title', '標題', () => placeList()[0] || state.info.city || ''),
    field('sub', '副標', () => [state.info.country, state.info.city].filter(Boolean).join(' · ')),
    area('message', '明信片短語', ''),
    field('date', '日期', () => tripDateText()),
    area('prompt', 'AI 生成描述（選填，只有使用 AI 生成時才會送出）', ''),
  ],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    const style = val(env, 'style') || 'watercolor';
    const a = assetById(env.slot(0).assetId);
    const isAI = !!a?.aiGenerated;
    const dark = style === 'cinema';
    paperTexture(ctx, W, H, dark ? '#0c0c0e' : style === 'retro' ? '#f4e4c1' : '#faf6ee');
    const m = (style === 'cinema' ? 0 : 50) * u;
    const textH = env.showText ? (env.landscape ? 0 : 300 * u) : 0;
    const pw = env.landscape && env.showText ? W * 0.62 : W - m * 2;
    const ph = H - m * 2 - textH;
    const pic = isAI ? null : processed(env, 0, pw, ph, style);
    ctx.save();
    roundRectPath(ctx, m, m, pw, ph, style === 'picturebook' ? 40 * u : style === 'watercolor' ? 4 * u : 0);
    ctx.clip();
    if (isAI) photo(ctx, env, 0, m, m, pw, ph);
    else ctx.drawImage(pic, m, m, pw, ph);
    ctx.restore();
    if (pic) pic.width = pic.height = 0;
    if (style === 'watercolor' && !isAI) {
      // 水彩紙白邊暈染
      ctx.save();
      ctx.strokeStyle = 'rgba(250,246,238,.9)';
      ctx.lineWidth = 26 * u;
      ctx.filter = 'none';
      ctx.strokeRect(m, m, pw, ph);
      ctx.restore();
    }
    if (env.showText) {
      const tm = Math.max(m, 50 * u);
      const tx = env.landscape ? m + pw + tm : tm;
      const tw = env.landscape ? W - pw - m - tm * 2 : W - tm * 2;
      let ty = env.landscape ? m + 20 * u : m + ph + 36 * u;
      const ink = dark ? '#f3ede2' : style === 'retro' ? '#1f3a4d' : pal.ink;
      if (style === 'retro') label(ctx, 'VISIT', tx, ty + 40 * u, { font: `800 ${40 * u}px ${FONTS.display}`, color: '#c4473a', spacing: 10 });
      if (style === 'retro') ty += 56 * u;
      ty += headline(ctx, env, textOr(env, 'title', '標題').text, tx, ty, tw, 120 * u, { color: ink, size: style === 'cinema' ? 96 * u : 76 * u, maxLines: 1, weight: 900 }) + 6 * u;
      label(ctx, [val(env, 'sub'), val(env, 'date')].filter(Boolean).join('  ·  '), tx, ty + 30 * u, { font: font(env, 26 * u, 600, 'sans'), color: dark ? '#c9b37e' : style === 'retro' ? '#c4473a' : pal.accent, spacing: 2 });
      ty += 56 * u;
      if (env.showCaption) drawText(ctx, val(env, 'message'), tx, ty, tw, { font: font(env, 28 * u, 400), size: 28 * u, color: dark ? 'rgba(255,255,255,.75)' : pal.muted, maxLines: env.landscape ? 8 : 2, lineHeight: 1.5 });
    }
    // 誠實標示（固定顯示，不受「是否顯示文字」影響）
    label(ctx, badgeText(env), W - 20 * u, H - 16 * u, { font: font(env, 18 * u, 600, 'sans'), color: dark ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.45)', align: 'right' });
  },
};

export const artcard = {
  id: 'artcard',
  name: 'AI 旅行藝術明信片',
  en: 'Art Postcards',
  desc: '日系動畫、繪本、水彩、油畫、復古觀光海報、微縮、電影海報風。無 AI 時以程式濾鏡製作並清楚標示。',
  icon: '🎨',
  aiNote: '目前預設使用程式濾鏡（非 AI 生成）。若要真正以 AI 重新繪製，請在「AI 設定」接上你的 AI 服務，再按「AI 生成這張」。',
  templates: [art],
  build(newPage) {
    const ids = imageAssets().map((a) => a.id);
    return ART_STYLES.slice(0, Math.max(1, Math.min(ids.length, 7))).map(([s], i) => newPage('artcard', 'art', { style: s }, [ids[i % Math.max(ids.length, 1)]].filter(Boolean)));
  },
  addable: ['art'],
  ai: 'image',
};
