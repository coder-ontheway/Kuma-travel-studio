import { state, emit, on } from '../core/state.js';
import { addFiles, removeAsset, moveAsset, replaceAsset, formatBytes } from '../core/assets.js';
import { h, toast, modal, progressBar, confirmDialog } from '../core/ui.js';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,video/mp4,video/quicktime,.mov,.mp4,.m4v';
const SOFT_LIMIT = 80; // 超過建議分批

export function pickFiles(after) {
  const input = h('input', { type: 'file', multiple: true, accept: ACCEPT, style: { display: 'none' } });
  input.addEventListener('change', async () => {
    if (input.files?.length) {
      await ingest(input.files);
      after?.();
    }
    input.remove();
  });
  document.body.append(input);
  input.click();
}

let busy = null;
async function ingest(files) {
  if (busy) return toast('正在處理上一批素材，請稍候', 'warn');
  const total = state.assets.length + files.length;
  if (total > SOFT_LIMIT) toast(`素材已超過 ${SOFT_LIMIT} 個，手機上可能較慢。建議分批創作。`, 'warn', 6000);
  const pb = progressBar();
  const box = document.getElementById('upload-progress');
  box?.replaceChildren(pb.el);
  busy = true;
  try {
    const { added, skipped } = await addFiles(files, (i, n, name) => pb.set(i / n, name ? `處理中 ${i + 1}/${n}：${name}` : '完成'));
    const bad = added.filter((a) => a.error).length;
    toast(`已加入 ${added.length - bad} 個素材${bad ? `，${bad} 個無法讀取（見下方說明）` : ''}${skipped.length ? `，略過 ${skipped.length} 個不支援的檔案` : ''}`, bad ? 'warn' : 'ok', 5000);
  } catch (e) {
    toast(e.message || '處理素材時發生錯誤', 'error');
  } finally {
    busy = null;
    setTimeout(() => box?.replaceChildren(), 1200);
  }
}

export function uploadView(main) {
  const grid = h('div', { class: 'asset-grid', id: 'asset-grid' });
  const drop = h(
    'label',
    { class: 'dropzone', tabindex: 0 },
    h('input', { type: 'file', multiple: true, accept: ACCEPT, class: 'sr-only', id: 'file-input', onchange: (e) => e.target.files.length && ingest(e.target.files).then(() => (e.target.value = '')) }),
    h('div', { class: 'drop-icon' }, '⬆'),
    h('b', {}, '拖曳照片或影片到這裡，或點一下選擇檔案'),
    h('small', {}, 'JPG・PNG・WEBP・HEIC（依瀏覽器支援）・MP4・MOV（依瀏覽器支援）｜可一次多選'),
  );
  drop.addEventListener('dragover', (e) => (e.preventDefault(), drop.classList.add('over')));
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    if (e.dataTransfer.files.length) ingest(e.dataTransfer.files);
  });

  const info = state.info;
  const inp = (key, label, attrs = {}) =>
    h('label', { class: 'field' }, h('span', {}, label), h(attrs.multiline ? 'textarea' : 'input', { ...attrs, multiline: null, value: info[key], 'data-key': key, oninput: (e) => ((info[key] = e.target.value), emit('info')) }));

  main.append(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'STEP 1'), h('h1', {}, '上傳旅行素材'), h('p', {}, '素材只會在這個瀏覽器分頁中處理，不會上傳到任何伺服器。所有欄位都可以留空。')),
    h(
      'div',
      { class: 'upload-layout' },
      h('div', {}, drop, h('div', { id: 'upload-progress' }), h('div', { class: 'grid-head' }, h('h3', { id: 'asset-count' }), h('div', { class: 'row' }, h('button', { class: 'btn btn-sm btn-ghost', onclick: clearAllConfirm }, '刪除全部素材'))), grid),
      h(
        'aside',
        { class: 'card info-form' },
        h('h3', {}, '旅行資訊（選填）'),
        inp('title', '旅行標題', { placeholder: '例：冬天的北海道' }),
        h('div', { class: 'two' }, inp('country', '國家', { placeholder: '例：日本' }), inp('city', '城市', { placeholder: '例：札幌' })),
        h('div', { class: 'two' }, inp('dateFrom', '出發日期', { type: 'date' }), inp('dateTo', '回程日期', { type: 'date' })),
        inp('places', '景點名稱（逗號或換行分隔）', { multiline: true, rows: 3, placeholder: '例：小樽運河、白色戀人公園' }),
        inp('story', '旅行故事', { multiline: true, rows: 6, placeholder: '寫下這趟旅行的心情、小故事或想說的話' }),
        inp('pageName', '粉絲專頁名稱（只用於預覽）', { placeholder: '例：KUMA 旅行' }),
        h('a', { href: '#/create', class: 'btn btn-primary btn-block' }, '下一步：選擇創作類型 →'),
      ),
    ),
  );
  const renderGrid = () => {
    grid.replaceChildren(...state.assets.map((a, i) => assetCard(a, i)));
    if (!state.assets.length) grid.append(h('p', { class: 'empty' }, '還沒有素材。先上傳幾張旅行照片吧！'));
    const imgs = state.assets.filter((a) => a.kind === 'image').length;
    const vids = state.assets.filter((a) => a.kind === 'video').length;
    const size = state.assets.reduce((s, a) => s + (a.size || 0), 0);
    document.getElementById('asset-count').textContent = `素材 ${state.assets.length} 個（照片 ${imgs}、影片 ${vids}，共 ${formatBytes(size || 1)}）`;
  };
  renderGrid();
  return on((t) => t === 'assets' && renderGrid());
}

async function clearAllConfirm() {
  if (!state.assets.length) return;
  if (await confirmDialog('刪除全部素材？', '已排入作品中的照片會變成空白，需要重新選擇。', '刪除', true)) {
    [...state.assets].forEach((a) => removeAsset(a.id));
  }
}

let dragId = null;
function assetCard(a, i) {
  const card = h(
    'div',
    { class: `asset ${a.error ? 'has-error' : ''}`, draggable: 'true', 'data-id': a.id },
    h(
      'div',
      { class: 'asset-thumb', onclick: () => preview(a) },
      a.thumbUrl ? h('img', { src: a.thumbUrl, alt: a.name, loading: 'lazy' }) : h('div', { class: 'thumb-ph' }, a.kind === 'video' ? '🎬' : '🖼️'),
      h('span', { class: 'asset-idx' }, i + 1),
      a.kind === 'video' ? h('span', { class: 'asset-badge' }, `▶ ${a.duration ? Math.round(a.duration) + 's' : '影片'}`) : null,
    ),
    a.error ? h('p', { class: 'asset-error' }, '⚠ ', a.error) : null,
    h('input', { class: 'asset-place', placeholder: '景點名稱', value: a.place || '', oninput: (e) => ((a.place = e.target.value), emit('info')) }),
    h('input', { class: 'asset-cap', placeholder: '照片說明／字幕', value: a.caption || '', oninput: (e) => ((a.caption = e.target.value), emit('info')) }),
    h(
      'div',
      { class: 'asset-tools' },
      h('button', { class: 'icon-btn', title: '往前移', 'aria-label': '往前移', onclick: () => moveAsset(a.id, i - 1) }, '◀'),
      h('button', { class: 'icon-btn', title: '往後移', 'aria-label': '往後移', onclick: () => moveAsset(a.id, i + 1) }, '▶'),
      h('button', { class: 'icon-btn', title: '替換', 'aria-label': '替換素材', onclick: () => replacePick(a) }, '⇄'),
      h('button', { class: 'icon-btn danger', title: '刪除', 'aria-label': '刪除素材', onclick: () => removeAsset(a.id) }, '✕'),
    ),
  );
  card.addEventListener('dragstart', (e) => {
    dragId = a.id;
    e.dataTransfer.effectAllowed = 'move';
    card.classList.add('dragging');
  });
  card.addEventListener('dragend', () => card.classList.remove('dragging'));
  card.addEventListener('dragover', (e) => dragId && e.preventDefault());
  card.addEventListener('drop', (e) => {
    if (!dragId) return;
    e.preventDefault();
    e.stopPropagation();
    if (dragId !== a.id) moveAsset(dragId, state.assets.findIndex((x) => x.id === a.id));
    dragId = null;
  });
  return card;
}

function replacePick(a) {
  const input = h('input', { type: 'file', accept: ACCEPT });
  input.onchange = async () => {
    if (!input.files[0]) return;
    try {
      await replaceAsset(a.id, input.files[0]);
      toast('已替換素材，作品中的這張照片也會一起更新', 'ok');
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  input.click();
}

function preview(a) {
  if (a.error) return;
  if (a.kind === 'video') {
    const v = h('video', { src: a.url, controls: true, playsInline: true, class: 'preview-media' });
    v.setAttribute('playsinline', '');
    modal({ title: a.name, body: v, wide: true, onClose: () => v.pause() });
  } else {
    const url = URL.createObjectURL(a.file);
    modal({ title: `${a.name}（${a.width}×${a.height}）`, body: h('img', { src: url, class: 'preview-media', alt: a.name }), wide: true, onClose: () => URL.revokeObjectURL(url) });
  }
}
