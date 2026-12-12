// STEP 5-7：下載成品＋結束創作
import { state } from '../core/state.js';
import { h, toast, downloadBlob, progressBar, modal, isAppleMobile } from '../core/ui.js';
import { videoSaveButtons } from '../video/view.js';
import { MODULES } from '../modules/index.js';
import { buildZip, estimateZipBytes, renderModuleImages, copyBundleText } from '../core/export.js';
import { formatBytes } from '../core/assets.js';
import { fbPreview } from './fbpreview.js';
import { clearSession, clearWorks } from '../app.js';

const MOBILE_ZIP_WARN = 350e6;

export function exportView(main) {
  const mods = MODULES.filter((m) => state.works[m.id]?.pages.length);
  const chosen = new Set(mods.map((m) => m.id));
  let format = state.style.format || 'jpg';
  let includeVideos = true;
  let includeOriginals = false;
  const est = h('p', { class: 'muted', id: 'zip-estimate' });
  const updateEst = () => {
    const e = estimateZipBytes({ modules: [...chosen], includeVideos, format });
    est.textContent = `預估：${e.images} 張圖片，約 ${formatBytes(Math.max(e.bytes, 1))}`;
  };

  const zipBtn = h('button', { class: 'btn btn-primary btn-lg', id: 'zip-btn' }, '📦 一鍵下載 ZIP 完整素材包');
  zipBtn.onclick = async () => {
    if (!chosen.size && !(state.generatedVideos || []).length && !state.copy?.chosen) return toast('還沒有可下載的作品', 'warn');
    const e = estimateZipBytes({ modules: [...chosen], includeVideos, format });
    if (e.bytes > MOBILE_ZIP_WARN && (/Android/i.test(navigator.userAgent) || isAppleMobile())) {
      toast('素材包較大，手機可能記憶體不足。建議分模組下載，或取消勾選原始影片。', 'warn', 8000);
    }
    const pb = progressBar();
    const m = modal({ title: '打包下載中', body: h('div', {}, pb.el, h('p', { class: 'muted' }, '請勿關閉頁面。圖片會逐張以原尺寸輸出。')) });
    zipBtn.disabled = true;
    try {
      const { blob, filename, count } = await buildZip({ modules: [...chosen], format, includeVideos, includeOriginals, copyText: copyBundleText(), onProgress: (p, msg) => pb.set(p, msg) });
      downloadBlob(blob, filename);
      state.exportedOnce = true;
      toast(`已下載 ZIP（${count} 個檔案，${formatBytes(blob.size)}）`, 'ok', 6000);
    } catch (err) {
      console.error(err);
      const mem = err?.code === 'MEMORY' || /memory|RangeError|allocation/i.test(String(err?.message || err));
      toast(mem ? '記憶體不足，ZIP 打包失敗。請減少勾選的模組、取消原始影片，或改用電腦下載。' : `打包失敗：${err.message || err}`, 'error', 9000);
    } finally {
      m.close();
      zipBtn.disabled = false;
    }
  };

  const checkboxes = mods.map((m) =>
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, 'data-module': m.id, onchange: (e) => (e.target.checked ? chosen.add(m.id) : chosen.delete(m.id), updateEst()) }), h('span', {}, `${m.icon} ${m.name}`), h('small', {}, `${state.works[m.id].pages.length} 頁`), h('button', { class: 'btn btn-sm btn-ghost', onclick: (e) => (e.preventDefault(), downloadModuleImages(m)) }, '逐張下載')),
  );

  async function downloadModuleImages(m) {
    const pb = progressBar();
    const md = modal({ title: `逐張下載：${m.name}`, body: pb.el });
    try {
      const total = state.works[m.id].pages.length;
      let n = 0;
      for await (const img of renderModuleImages(m.id, format)) {
        downloadBlob(img.blob, img.ascii);
        pb.set(++n / total, img.name);
        await new Promise((r) => setTimeout(r, 350)); // 避免瀏覽器擋下連續下載
      }
      state.exportedOnce = true;
    } catch (e) {
      toast(e.message, 'error', 7000);
    } finally {
      md.close();
    }
  }

  const vids = state.generatedVideos || [];
  main.append(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'STEP 4'), h('h1', {}, '下載成品'), h('p', {}, '所有輸出都在你的裝置上完成。下載後即可直接發布到 Facebook。')),
    h(
      'div',
      { class: 'export-layout' },
      h(
        'div',
        { class: 'stack' },
        h(
          'div',
          { class: 'card' },
          h('h3', {}, '1. 選擇要打包的作品'),
          mods.length ? h('div', { class: 'checks' }, checkboxes) : h('p', { class: 'muted' }, '還沒有作品。', h('a', { href: '#/create' }, '去創意製作中心 →')),
          h('h3', {}, '2. 輸出設定'),
          h('div', { class: 'row' },
            h('label', { class: 'switch' }, h('input', { type: 'radio', name: 'fmt', checked: format === 'jpg', onchange: () => ((format = 'jpg'), updateEst()) }), h('span', {}, 'JPG（推薦）')),
            h('label', { class: 'switch' }, h('input', { type: 'radio', name: 'fmt', checked: format === 'png', onchange: () => ((format = 'png'), updateEst()) }), h('span', {}, 'PNG（無損）')),
          ),
          h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: includeVideos, onchange: (e) => ((includeVideos = e.target.checked), updateEst()) }), h('span', {}, `包含上傳的原始影片（${state.assets.filter((a) => a.kind === 'video').length} 部）`)),
          h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: includeOriginals, onchange: (e) => (includeOriginals = e.target.checked) }), h('span', {}, '包含原始照片')),
          h('p', { class: 'muted' }, state.copy?.chosen ? '✔ 會一併放入 FB 貼文文案 TXT' : '尚未挑選文案（可到 FB 文案中心挑選，會一起打包）'),
          h('p', { class: 'muted' }, vids.length ? `✔ 會一併放入 ${vids.length} 部短影音` : '尚未製作短影音（見下方說明）'),
          est,
          zipBtn,
        ),
        h(
          'div',
          { class: 'card', id: 'video-card' },
          h('h3', {}, '🎞️ 短影音'),
          vids.length
            ? vids.map((v) => h('div', { class: 'row between' }, h('span', {}, `${v.name}（${formatBytes(v.blob.size)}）`), videoSaveButtons(v)))
            : h('p', { class: 'muted' }, '還沒有製作短影音。短影音不會自動產生，請到「旅行短影音」按「⏺ 錄製並輸出影片」，完成後會出現在這裡並一起放進 ZIP。', ' ', h('a', { href: '#/video' }, '去製作短影音 →')),
          isAppleMobile() && vids.length ? h('p', { class: 'note' }, 'iPhone／iPad：按「儲存到相簿／分享」→「儲存影片」即可存到照片 App，最方便上傳 Facebook。') : null,
        ),
        h('div', { class: 'card' }, h('h3', {}, '文案'), h('p', {}, state.copy?.chosen ? '已挑選文案，可單獨下載 TXT。' : '尚未挑選文案。'), h('div', { class: 'row' }, h('a', { href: '#/copy', class: 'btn btn-sm' }, '編輯文案'), state.copy?.chosen ? h('button', { class: 'btn btn-sm', onclick: () => downloadBlob(new Blob(['﻿' + copyBundleText()], { type: 'text/plain;charset=utf-8' }), 'KUMA_FB_post.txt') }, '⬇ 下載 TXT') : null)),
        h(
          'div',
          { class: 'card card-danger' },
          h('h3', {}, '結束創作'),
          h('p', {}, '這是一次性工具，不會保存任何作品。確認下載完成後，可以清除本次素材與暫存資料。'),
          h('div', { class: 'row' }, h('button', { class: 'btn btn-danger', onclick: () => clearSession() }, '🧹 清除全部素材與作品'), h('button', { class: 'btn btn-ghost', onclick: () => (clearWorks(), toast('已清除生成作品（保留素材）', 'ok'), (location.hash = '#/create')) }, '只清除生成作品')),
        ),
      ),
      h('div', {}, h('h3', {}, 'Facebook 貼文預覽'), fbPreview({ compact: true })),
    ),
  );
  updateEst();
}
