// 素材處理：上傳、縮圖、影片預覽、記憶體控制（LRU 快取）。
// 原始檔案只保留 File 物件，完整解析度的圖片在需要時才解碼，避免手機記憶體爆掉。

import { state, uid, emit } from './state.js';

const IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif|gif|avif)$/i;
const VIDEO_EXT = /\.(mp4|mov|m4v|webm)$/i;
export const MAX_WORK_EDGE = 2400; // 編輯用圖片最長邊
const THUMB_EDGE = 360;
const CACHE_LIMIT = 10; // 同時保留在記憶體的大圖數量

export function classify(file) {
  const t = (file.type || '').toLowerCase();
  if (t.startsWith('image/') || IMAGE_EXT.test(file.name)) return 'image';
  if (t.startsWith('video/') || VIDEO_EXT.test(file.name)) return 'video';
  return null;
}

const isHeic = (f) => /image\/hei[cf]/i.test(f.type) || /\.(heic|heif)$/i.test(f.name);

function loadImageEl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode'));
    img.src = url;
  });
}

function scaledCanvas(src, w, h, maxEdge) {
  const s = Math.min(1, maxEdge / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * s));
  const ch = Math.max(1, Math.round(h * s));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d');
  if (!ctx) throw memoryError();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, cw, ch);
  return c;
}

export function memoryError(msg) {
  const e = new Error(msg || '裝置記憶體不足，無法處理這張圖片。請減少同時處理的素材數量，或改用較小的照片。');
  e.code = 'MEMORY';
  return e;
}

function canvasToBlob(c, type = 'image/jpeg', q = 0.82) {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(memoryError())), type, q));
}

async function makeImageAsset(file) {
  const a = { id: uid('img'), kind: 'image', name: file.name, file, place: '', caption: '', size: file.size };
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageEl(url);
    a.width = img.naturalWidth;
    a.height = img.naturalHeight;
    const thumb = scaledCanvas(img, a.width, a.height, THUMB_EDGE);
    a.thumbUrl = URL.createObjectURL(await canvasToBlob(thumb));
    thumb.width = thumb.height = 0;
  } catch (e) {
    if (e.code === 'MEMORY') a.error = e.message;
    else if (isHeic(file)) a.error = '此瀏覽器無法直接讀取 HEIC。請在 iPhone「設定 › 相機 › 格式」改選「最相容」，或用「照片」App 分享時選 JPG，或改用 Safari 開啟本網站。';
    else a.error = '無法讀取這個圖片檔，可能檔案損毀或格式不支援。';
  } finally {
    URL.revokeObjectURL(url);
  }
  return a;
}

// 沒辦法擷取影片畫面時用的縮圖（影片本身仍可使用）
async function videoPlaceholderThumb(name) {
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 240;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 360, 240);
  g.addColorStop(0, '#3b3a46');
  g.addColorStop(1, '#1d1c24');
  x.fillStyle = g;
  x.fillRect(0, 0, 360, 240);
  x.fillStyle = '#fff';
  x.font = '64px sans-serif';
  x.textAlign = 'center';
  x.fillText('🎬', 180, 120);
  x.font = '18px sans-serif';
  x.fillText(name.length > 26 ? name.slice(0, 24) + '…' : name, 180, 190);
  const url = URL.createObjectURL(await canvasToBlob(c));
  c.width = c.height = 0;
  return url;
}

// 讀取影片資訊與縮圖。
// iPhone／iPad 的 Safari 對「不在畫面上、沒有播放」的影片常常不會解碼畫面（seeked 事件不會來），
// 所以：先等 seeked；等不到就用靜音播放一下取得畫面；還是不行就用預設縮圖——只要讀得到影片長度，影片就可以使用。
function makeVideoAsset(file) {
  return new Promise((resolve) => {
    const a = { id: uid('vid'), kind: 'video', name: file.name, file, place: '', caption: '', size: file.size, trimStart: 0, trimEnd: 0 };
    a.url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('muted', '');
    v.preload = 'auto';
    let done = false;
    let gotMeta = false;
    const timers = [];
    const finish = async (err) => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      if (err) a.error = err;
      else if (!a.thumbUrl) a.thumbUrl = await videoPlaceholderThumb(file.name);
      try {
        v.pause();
      } catch {}
      v.removeAttribute('src');
      v.load();
      resolve(a);
    };
    const grab = async () => {
      if (done || a.thumbUrl || !v.videoWidth) return false;
      try {
        const c = scaledCanvas(v, v.videoWidth, v.videoHeight, THUMB_EDGE);
        a.thumbUrl = URL.createObjectURL(await canvasToBlob(c));
        c.width = c.height = 0;
        return true;
      } catch {
        return false;
      }
    };
    const fail = () => (/\.mov$/i.test(file.name) ? 'MOV 影片無法在此瀏覽器解碼（常見於 Chrome / Android 的 HEVC 編碼）。請改用 Safari，或先轉成 MP4（H.264）。' : '此瀏覽器無法解碼這個影片檔。建議使用 MP4（H.264）。');
    // 整體逾時：有讀到影片長度就當作可用（用預設縮圖），否則才算錯誤
    timers.push(setTimeout(() => finish(gotMeta ? undefined : fail()), 15000));
    v.onloadedmetadata = () => {
      gotMeta = true;
      a.width = v.videoWidth;
      a.height = v.videoHeight;
      a.duration = v.duration;
      a.trimEnd = v.duration;
      try {
        v.currentTime = Math.min(0.5, (v.duration || 1) / 3);
      } catch {}
      // 2.5 秒內沒有畫面：改用靜音播放來強迫解碼（iPad／iPhone）
      timers.push(
        setTimeout(() => {
          if (done) return;
          v.play()
            .then(() => new Promise((r) => setTimeout(r, 300)))
            .then(async () => {
              v.pause();
              await grab();
              finish();
            })
            .catch(() => finish());
        }, 2500),
      );
    };
    v.onseeked = async () => {
      if (await grab()) finish();
    };
    v.onerror = () => finish(fail());
    v.src = a.url;
    v.load();
  });
}

// 批次加入檔案：逐一處理，避免同時解碼大量照片造成記憶體不足
export async function addFiles(fileList, onProgress) {
  const files = [...fileList];
  const added = [];
  const skipped = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const kind = classify(f);
    onProgress?.(i, files.length, f.name);
    if (!kind) {
      skipped.push(f.name);
      continue;
    }
    let a;
    try {
      a = kind === 'image' ? await makeImageAsset(f) : await makeVideoAsset(f);
    } catch (e) {
      a = { id: uid('bad'), kind, name: f.name, file: f, error: e.message || '處理失敗' };
    }
    state.assets.push(a);
    added.push(a);
    emit('assets');
  }
  onProgress?.(files.length, files.length);
  return { added, skipped };
}

export async function replaceAsset(id, file) {
  const idx = state.assets.findIndex((a) => a.id === id);
  if (idx < 0) return;
  const old = state.assets[idx];
  const kind = classify(file);
  if (!kind) throw new Error('不支援的檔案格式');
  const fresh = kind === 'image' ? await makeImageAsset(file) : await makeVideoAsset(file);
  fresh.id = old.id; // 保留 id，讓已排好的版面自動換成新照片
  fresh.place = old.place;
  fresh.caption = old.caption;
  releaseAsset(old);
  state.assets[idx] = fresh;
  emit('assets');
}

export function removeAsset(id) {
  const idx = state.assets.findIndex((a) => a.id === id);
  if (idx < 0) return;
  releaseAsset(state.assets[idx]);
  state.assets.splice(idx, 1);
  emit('assets');
}

export function moveAsset(id, toIndex) {
  const from = state.assets.findIndex((a) => a.id === id);
  if (from < 0) return;
  const [a] = state.assets.splice(from, 1);
  state.assets.splice(Math.max(0, Math.min(toIndex, state.assets.length)), 0, a);
  emit('assets');
}

function releaseAsset(a) {
  if (a.thumbUrl) URL.revokeObjectURL(a.thumbUrl);
  if (a.url) URL.revokeObjectURL(a.url);
  cache.delete(a.id);
}

export function clearAllAssets() {
  state.assets.forEach(releaseAsset);
  state.assets.length = 0;
  cache.clear();
  emit('assets');
}

// ---- 大圖 LRU 快取 ----
const cache = new Map();
const pending = new Map();

export async function getWorkImage(id) {
  if (cache.has(id)) {
    const v = cache.get(id);
    cache.delete(id);
    cache.set(id, v);
    return v;
  }
  if (pending.has(id)) return pending.get(id);
  const a = state.assets.find((x) => x.id === id);
  if (!a || a.error) return null;
  const p = (async () => {
    let c;
    if (a.kind === 'video') {
      c = await videoFrame(a, a.trimStart || 0.5);
    } else {
      const url = URL.createObjectURL(a.file);
      try {
        const img = await loadImageEl(url);
        c = scaledCanvas(img, img.naturalWidth, img.naturalHeight, MAX_WORK_EDGE);
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    cache.set(id, c);
    while (cache.size > CACHE_LIMIT) {
      const [k, old] = cache.entries().next().value;
      old.width = old.height = 0; // 主動釋放畫布記憶體（iOS 尤其重要）
      cache.delete(k);
    }
    return c;
  })();
  pending.set(id, p);
  try {
    return await p;
  } catch (e) {
    console.warn('image load failed', e);
    return null;
  } finally {
    pending.delete(id);
  }
}

// 取得影片某一格畫面。iPad／iPhone 可能不會因為 seek 而解碼，等不到時改用靜音播放取得畫面。
function videoFrame(a, t) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('muted', '');
    v.preload = 'auto';
    let done = false;
    const timers = [];
    const end = (fn) => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      try {
        v.pause();
      } catch {}
      fn();
      v.removeAttribute('src');
      v.load();
    };
    const capture = () => {
      if (!v.videoWidth) return end(() => reject(new Error('video')));
      try {
        const c = scaledCanvas(v, v.videoWidth, v.videoHeight, 1920);
        end(() => resolve(c));
      } catch (e) {
        end(() => reject(e));
      }
    };
    v.onloadedmetadata = () => {
      try {
        v.currentTime = Math.min(t, Math.max(0, (v.duration || 1) - 0.05));
      } catch {}
      timers.push(
        setTimeout(() => {
          if (done) return;
          v.play()
            .then(() => new Promise((r) => setTimeout(r, 300)))
            .then(capture)
            .catch(() => end(() => reject(new Error('video'))));
        }, 2500),
      );
    };
    v.onseeked = capture;
    v.onerror = () => end(() => reject(new Error('video')));
    timers.push(setTimeout(() => end(() => reject(new Error('video timeout'))), 12000));
    v.src = a.url;
    v.load();
  });
}

export function formatBytes(n) {
  if (n > 1e9) return (n / 1e9).toFixed(1) + ' GB';
  if (n > 1e6) return (n / 1e6).toFixed(1) + ' MB';
  return Math.max(1, Math.round(n / 1e3)) + ' KB';
}
