// 本次創作的暫存狀態：只存在記憶體中，不寫入資料庫、不上傳。
// 重新整理頁面後資料會消失（這是刻意的一次性設計）。

export const RATIOS = {
  '1:1': { w: 1080, h: 1080, name: '正方形 1080×1080' },
  '4:5': { w: 1080, h: 1350, name: '直式 1080×1350' },
  '9:16': { w: 1080, h: 1920, name: '限動直式 1080×1920' },
  '16:9': { w: 1920, h: 1080, name: '橫式 1920×1080' },
};

export const PALETTES = {
  kuma: { name: '暖紙朱紅', bg: '#f4efe6', paper: '#fbf8f2', ink: '#1d1a16', accent: '#d8432f', accent2: '#1f5c5a', muted: '#8a8073' },
  onsen: { name: '溫泉夜色', bg: '#1d2a33', paper: '#26353f', ink: '#f6efe3', accent: '#e9a15b', accent2: '#8fc1c0', muted: '#9fb0b8' },
  sakura: { name: '春櫻粉霧', bg: '#fbeff0', paper: '#fff8f8', ink: '#3a2a2e', accent: '#d9667f', accent2: '#6c8f6a', muted: '#a68d92' },
  snow: { name: '北國雪白', bg: '#eef3f7', paper: '#ffffff', ink: '#16263a', accent: '#2f6fb2', accent2: '#c23b3b', muted: '#7d8ea3' },
  matcha: { name: '京都抹茶', bg: '#eef0e2', paper: '#f8f8ef', ink: '#23291b', accent: '#5f7a2f', accent2: '#a3462b', muted: '#7f8670' },
  noir: { name: '電影黑金', bg: '#0f0f10', paper: '#18181a', ink: '#f3ede2', accent: '#d4af37', accent2: '#c0392b', muted: '#8d877c' },
};

let seq = 0;
export const uid = (p = 'id') => `${p}_${Date.now().toString(36)}_${(seq++).toString(36)}`;

const listeners = new Set();

export const state = {
  assets: [],
  info: { title: '', country: '', city: '', dateFrom: '', dateTo: '', places: '', story: '', pageName: '' },
  style: { ratio: '4:5', palette: 'kuma', font: 'serif', showText: true, showCaption: true, format: 'jpg' },
  works: {}, // moduleId -> { pages: [] }
  copy: null, // FB 文案
  exportedOnce: false,
};

export function emit(type, detail) {
  for (const fn of listeners) {
    try {
      fn(type, detail);
    } catch (e) {
      console.error(e);
    }
  }
}
export const on = (fn) => (listeners.add(fn), () => listeners.delete(fn));

export function hasUnsavedWork() {
  return state.assets.length > 0 || Object.values(state.works).some((w) => w.pages.length);
}

export function assetById(id) {
  return state.assets.find((a) => a.id === id);
}

export function imageAssets() {
  return state.assets.filter((a) => a.kind === 'image' && !a.error);
}

export function tripDateText() {
  const { dateFrom, dateTo } = state.info;
  const f = (d) => (d ? d.replaceAll('-', '.') : '');
  if (dateFrom && dateTo && dateFrom !== dateTo) return `${f(dateFrom)} – ${f(dateTo)}`;
  return f(dateFrom || dateTo);
}

export function placeList() {
  const fromInfo = state.info.places
    .split(/[\n,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const fromAssets = state.assets.map((a) => (a.place || '').trim()).filter(Boolean);
  return [...new Set([...fromInfo, ...fromAssets])];
}
