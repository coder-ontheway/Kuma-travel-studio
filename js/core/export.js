// 輸出：單張圖片、整組圖片、ZIP 完整素材包
import { state, RATIOS } from './state.js';
import { renderPage, canvasToBlob, releaseCanvas, getTemplate, pageSize } from './render.js';
import { getModule, MODULES } from '../modules/index.js';
import { safeName } from './ui.js';
import { composePost, COPY_PARTS } from '../copy/generator.js';
import { formatBytes } from './assets.js';

export function pageFileBase(page, index) {
  const tpl = getTemplate(page);
  const name = page.fields.title || page.fields.name || tpl.name;
  return `${String(index + 1).padStart(2, '0')}_${safeName(name).replace(/\s+/g, '_')}`;
}

export function variantsOf(page) {
  const tpl = getTemplate(page);
  return tpl.variants || [null];
}

const VARIANT_NAME = { question: '題目', answer: '答案' };

// 逐張輸出（一次只保留一張畫布，降低記憶體）
export async function* renderModuleImages(moduleId, format = 'jpg', onlyPageIds) {
  const work = state.works[moduleId];
  if (!work) return;
  let idx = 0;
  for (const page of work.pages) {
    const i = idx++;
    if (onlyPageIds && !onlyPageIds.includes(page.id)) continue;
    for (const v of variantsOf(page)) {
      const c = await renderPage(page, { variant: v });
      const blob = await canvasToBlob(c, format);
      const { w, h } = pageSize(page);
      releaseCanvas(c);
      const suffix = v ? `_${VARIANT_NAME[v] || v}` : '';
      const ext = format === 'png' ? 'png' : 'jpg';
      const ascii = `KUMA_${moduleId}_${String(i + 1).padStart(2, '0')}${v ? (v === 'question' ? '_Q' : '_A') : ''}.${ext}`;
      yield { blob, name: `${pageFileBase(page, i)}${suffix}.${ext}`, ascii, w, h, page };
    }
  }
}

export function getJSZip() {
  if (!window.JSZip) throw new Error('ZIP 元件載入失敗，請重新整理頁面。');
  return window.JSZip;
}

export function estimateZipBytes({ modules, includeVideos, format }) {
  let n = 0;
  for (const id of modules) {
    const w = state.works[id];
    if (!w) continue;
    for (const p of w.pages) n += variantsOf(p).length;
  }
  const per = format === 'png' ? 3.2e6 : 0.9e6;
  let bytes = n * per;
  if (includeVideos) bytes += state.assets.filter((a) => a.kind === 'video').reduce((s, a) => s + (a.size || 0), 0);
  bytes += (state.generatedVideos || []).reduce((s, v) => s + v.blob.size, 0);
  return { images: n, bytes };
}

export async function buildZip({ modules, format = 'jpg', includeVideos = true, includeOriginals = false, copyText = '', onProgress }) {
  const JSZip = getJSZip();
  const zip = new JSZip();
  const stamp = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const root = zip.folder(`KUMA旅行素材包_${stamp}`);
  const manifest = [];
  const total = estimateZipBytes({ modules, includeVideos, format }).images || 1;
  let done = 0;
  for (const id of modules) {
    const mod = getModule(id);
    const folderName = `${String(MODULES.indexOf(mod) + 1).padStart(2, '0')}_${mod.name}`;
    const folder = root.folder(folderName);
    for await (const img of renderModuleImages(id, format)) {
      folder.file(img.name, img.blob, { compression: 'STORE' });
      manifest.push(`${folderName}/${img.name}　${img.w}×${img.h}　${formatBytes(img.blob.size)}`);
      done++;
      onProgress?.(done / total, `輸出圖片 ${done}/${total}`);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  const vids = root.folder('影片');
  let hasVideo = false;
  for (const v of state.generatedVideos || []) {
    vids.file(v.name, v.blob, { compression: 'STORE' });
    manifest.push(`影片/${v.name}　${formatBytes(v.blob.size)}（本工具製作的短影音）`);
    hasVideo = true;
  }
  if (includeVideos) {
    for (const a of state.assets.filter((x) => x.kind === 'video')) {
      vids.file(`原始_${safeName(a.name)}`, a.file, { compression: 'STORE' });
      manifest.push(`影片/原始_${a.name}　${formatBytes(a.size)}（你上傳的原始影片）`);
      hasVideo = true;
    }
  }
  if (!hasVideo) root.remove('影片');
  if (includeOriginals) {
    const o = root.folder('原始照片');
    for (const a of state.assets.filter((x) => x.kind === 'image')) {
      o.file(safeName(a.name), a.file, { compression: 'STORE' });
      manifest.push(`原始照片/${a.name}`);
    }
  }
  if (copyText) {
    root.file('文案/FB貼文文案.txt', '﻿' + copyText);
    manifest.push('文案/FB貼文文案.txt');
  }
  root.file('素材說明.txt', '﻿' + readme(manifest, format));
  onProgress?.(1, '壓縮打包中…');
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 }, streamFiles: true }, (m) => onProgress?.(1, `壓縮打包中… ${Math.round(m.percent)}%`));
  return { blob, filename: `KUMA_travel_pack_${stamp}.zip`, count: manifest.length };
}

function readme(manifest, format) {
  const r = Object.entries(RATIOS).map(([k, v]) => `  ${k}　${v.name}`).join('\n');
  return [
    'KUMA AI 旅行創作工廠｜素材包說明',
    '================================',
    `建立時間：${new Date().toLocaleString('zh-TW')}`,
    `圖片格式：${format.toUpperCase()}`,
    '',
    '【檔案清單】',
    ...manifest.map((m) => '・' + m),
    '',
    '【Facebook 建議尺寸】',
    r,
    '',
    '【發布小提醒】',
    '1. 多張圖片貼文請依檔名編號順序上傳。',
    '2. 互動內容：先發「題目」圖，答案圖可在留言區或隔天公布。',
    '3. 標示「非 AI 生成」的作品是用程式濾鏡與版面設計製作；標示「AI 生成」的作品使用了你設定的外部 AI 服務。',
    '4. 文字皆由程式字型排版，不是由 AI 繪製。',
    '',
    '本素材包由 KUMA AI 旅行創作工廠在你的瀏覽器中產生，未上傳至任何伺服器。',
  ].join('\r\n');
}

export function copyBundleText() {
  const c = state.copy;
  if (!c?.chosen) return '';
  const parts = COPY_PARTS.map(([k, label]) => `【${label}】\r\n${c.chosen[k] || ''}`).join('\r\n\r\n');
  return `=== 完整貼文（可直接貼上 Facebook）===\r\n\r\n${composePost(c.chosen, c.parts)}\r\n\r\n\r\n=== 分段內容 ===\r\n\r\n${parts}\r\n`;
}
