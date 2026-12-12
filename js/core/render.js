// 版面渲染引擎：依模板把一頁作品畫到 canvas。
import { state, RATIOS, PALETTES, tripDateText, uid } from './state.js';
import { getWorkImage, memoryError } from './assets.js';
import { getModule } from '../modules/index.js';

export function pageSize(page) {
  return RATIOS[page.ratio || state.style.ratio] || RATIOS['4:5'];
}

export function getTemplate(page) {
  const mod = getModule(page.module);
  return mod.templates.find((t) => t.id === page.template) || mod.templates[0];
}

export function newPage(moduleId, templateId, fields = {}, assetIds = []) {
  const mod = getModule(moduleId);
  const tpl = mod.templates.find((t) => t.id === templateId) || mod.templates[0];
  const f = {};
  for (const fd of tpl.fields || []) f[fd.key] = typeof fd.default === 'function' ? fd.default() : fd.default ?? '';
  Object.assign(f, fields);
  const slots = [];
  for (let i = 0; i < (tpl.slots || 0); i++) slots.push({ assetId: assetIds[i] || null, zoom: 1, ox: 0, oy: 0, rot: 0 });
  return { id: uid('pg'), module: moduleId, template: tpl.id, fields: f, slots, ratio: null };
}

// 切換模板時保留文字與照片
export function changeTemplate(page, templateId) {
  const mod = getModule(page.module);
  const tpl = mod.templates.find((t) => t.id === templateId);
  if (!tpl) return;
  page.template = tpl.id;
  for (const fd of tpl.fields || []) if (!(fd.key in page.fields)) page.fields[fd.key] = typeof fd.default === 'function' ? fd.default() : fd.default ?? '';
  const used = page.slots.map((s) => s.assetId).filter(Boolean);
  while (page.slots.length < (tpl.slots || 0)) page.slots.push({ assetId: used[page.slots.length] || null, zoom: 1, ox: 0, oy: 0, rot: 0 });
}

export async function renderPage(page, { scale = 1, variant, preview = false } = {}) {
  const tpl = getTemplate(page);
  const { w: W, h: H } = pageSize(page);
  const imgs = await Promise.all(page.slots.map((s) => (s.assetId ? getWorkImage(s.assetId) : null)));
  const c = document.createElement('canvas');
  c.width = Math.round(W * scale);
  c.height = Math.round(H * scale);
  const ctx = c.getContext('2d');
  if (!ctx) throw memoryError('裝置記憶體不足，無法建立畫布。請關閉其他分頁後再試。');
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';
  const pal = PALETTES[page.palette || state.style.palette] || PALETTES.kuma;
  const env = {
    W,
    H,
    pal,
    style: state.style,
    info: state.info,
    date: tripDateText(),
    f: page.fields,
    page,
    preview,
    variant: variant || (tpl.variants ? tpl.variants[0] : null),
    showText: state.style.showText,
    showCaption: state.style.showCaption,
    img: (i) => imgs[i] || null,
    slot: (i) => page.slots[i] || {},
    landscape: W > H,
    u: Math.min(W, H) / 1080, // 字級單位
  };
  tpl.render(ctx, env);
  return c;
}

export function canvasToBlob(c, format = 'jpg', quality = 0.92) {
  const type = format === 'png' ? 'image/png' : 'image/jpeg';
  return new Promise((resolve, reject) => {
    try {
      c.toBlob((b) => (b ? resolve(b) : reject(memoryError('輸出圖片失敗：裝置記憶體不足。請關閉其他分頁，或分批下載。'))), type, quality);
    } catch (e) {
      reject(memoryError());
    }
  });
}

export function releaseCanvas(c) {
  if (c) c.width = c.height = 0;
}
