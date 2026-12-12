// 模組編輯器：頁面清單｜即時預覽｜屬性面板
import { state, RATIOS, PALETTES, emit, on, imageAssets, assetById } from '../core/state.js';
import { h, toast, modal, downloadBlob, progressBar, confirmDialog } from '../core/ui.js';
import { getModule } from '../modules/index.js';
import { newPage, renderPage, changeTemplate, getTemplate, canvasToBlob, releaseCanvas, pageSize } from '../core/render.js';
import { addFiles } from '../core/assets.js';
import { renderModuleImages, variantsOf, getJSZip } from '../core/export.js';
import { styleSettings } from './create.js';
import { aiReady, getProvider } from '../ai/adapter.js';
import { aiConsent } from './settings.js';

export function ensureWork(moduleId) {
  if (!state.works[moduleId]) {
    const mod = getModule(moduleId);
    state.works[moduleId] = { pages: mod.build(newPage) };
    emit('works');
  }
  return state.works[moduleId];
}

export function editorView(main, moduleId) {
  const mod = getModule(moduleId);
  if (mod.special) {
    location.hash = '#/video';
    return;
  }
  const work = ensureWork(mod.id);
  let current = work.pages[0]?.id || null;
  let variant = null;
  let renderToken = 0;
  let timer = null;
  const thumbs = new Map();

  const preview = h('canvas', { class: 'preview-canvas', 'aria-label': '作品預覽' });
  const previewWrap = h('div', { class: 'preview-wrap' }, preview);
  const pageList = h('ol', { class: 'page-list', 'aria-label': '頁面清單' });
  const panel = h('div', { class: 'panel' });
  const variantBar = h('div', { class: 'variant-bar' });
  const status = h('div', { class: 'preview-status' });

  const page = () => work.pages.find((p) => p.id === current) || null;

  function schedule(delay = 90) {
    clearTimeout(timer);
    timer = setTimeout(draw, delay);
  }

  async function draw() {
    const p = page();
    const token = ++renderToken;
    if (!p) {
      const ctx = preview.getContext('2d');
      ctx.clearRect(0, 0, preview.width, preview.height);
      return;
    }
    status.textContent = '更新預覽…';
    try {
      const { w } = pageSize(p);
      const scale = Math.min(1, 900 / w) * Math.min(2, window.devicePixelRatio || 1) * 0.75;
      const c = await renderPage(p, { scale, variant, preview: true });
      if (token !== renderToken) return releaseCanvas(c);
      preview.width = c.width;
      preview.height = c.height;
      preview.getContext('2d').drawImage(c, 0, 0);
      preview.style.aspectRatio = `${c.width} / ${c.height}`;
      releaseCanvas(c);
      status.textContent = `${pageSize(p).w}×${pageSize(p).h}　預覽中（輸出為原尺寸）`;
      updateThumb(p);
    } catch (e) {
      console.error(e);
      status.textContent = '⚠ ' + (e.message || '預覽失敗');
    }
  }

  async function updateThumb(p) {
    const el = thumbs.get(p.id);
    if (!el) return;
    try {
      const c = await renderPage(p, { scale: 0.14, variant: null });
      el.src = c.toDataURL('image/jpeg', 0.7);
      releaseCanvas(c);
    } catch {}
  }

  function renderList() {
    thumbs.clear();
    pageList.replaceChildren(
      ...work.pages.map((p, i) => {
        const img = h('img', { alt: '' });
        thumbs.set(p.id, img);
        const li = h(
          'li',
          { class: `page-item ${p.id === current ? 'on' : ''}`, 'data-id': p.id },
          h('button', { class: 'page-pick', onclick: () => select(p.id) }, h('span', { class: 'page-thumb' }, img), h('span', { class: 'page-meta' }, h('b', {}, `${i + 1}. ${getTemplate(p).name}`), h('small', {}, p.fields.title || p.fields.name || p.fields.section || ''))),
          h(
            'div',
            { class: 'page-tools' },
            h('button', { class: 'icon-btn', title: '上移', 'aria-label': '上移', onclick: () => move(i, -1) }, '↑'),
            h('button', { class: 'icon-btn', title: '下移', 'aria-label': '下移', onclick: () => move(i, 1) }, '↓'),
            h('button', { class: 'icon-btn', title: '複製此頁', 'aria-label': '複製此頁', onclick: () => duplicate(i) }, '⧉'),
            h('button', { class: 'icon-btn danger', title: '刪除此頁', 'aria-label': '刪除此頁', onclick: () => remove(i) }, '✕'),
          ),
        );
        updateThumb(p);
        return li;
      }),
    );
    if (!work.pages.length) pageList.append(h('li', { class: 'empty' }, '沒有頁面，請按「＋ 新增頁面」。'));
  }

  function select(id) {
    current = id;
    const tpl = page() && getTemplate(page());
    variant = tpl?.variants ? tpl.variants[0] : null;
    pageList.querySelectorAll('.page-item').forEach((li) => li.classList.toggle('on', li.dataset.id === id));
    renderPanel();
    schedule(0);
  }

  function move(i, d) {
    const j = i + d;
    if (j < 0 || j >= work.pages.length) return;
    [work.pages[i], work.pages[j]] = [work.pages[j], work.pages[i]];
    renderList();
  }
  function duplicate(i) {
    const src = work.pages[i];
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = newPage(src.module, src.template).id;
    work.pages.splice(i + 1, 0, copy);
    emit('works');
    renderList();
    select(copy.id);
  }
  async function remove(i) {
    if (!(await confirmDialog('刪除這一頁？', '刪除後無法復原。', '刪除', true))) return;
    const [p] = work.pages.splice(i, 1);
    emit('works');
    if (p.id === current) current = work.pages[Math.min(i, work.pages.length - 1)]?.id || null;
    renderList();
    renderPanel();
    schedule(0);
  }
  function addPage(tplId) {
    const ids = imageAssets().map((a) => a.id);
    const p = newPage(mod.id, tplId, {}, ids.slice(0, 9));
    work.pages.push(p);
    emit('works');
    renderList();
    select(p.id);
  }
  async function rebuild() {
    if (!(await confirmDialog('依目前素材重新產生整組？', '會以目前的照片與旅行資訊重新排版，這個模組已修改的內容會被取代。', '重新產生', true))) return;
    work.pages = mod.build(newPage);
    emit('works');
    current = work.pages[0]?.id || null;
    renderList();
    select(current);
  }

  function renderPanel() {
    const p = page();
    panel.replaceChildren();
    variantBar.replaceChildren();
    if (!p) return;
    const tpl = getTemplate(p);
    if (tpl.variants) {
      variantBar.append(
        ...tpl.variants.map((v) => {
          const b = h('button', { class: `chip ${variant === v ? 'on' : ''}`, onclick: () => ((variant = v), variantBar.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b)), schedule(0)) }, v === 'question' ? '題目圖' : '答案圖');
          return b;
        }),
      );
    }
    const update = (fn) => (e) => {
      fn(e);
      schedule();
    };
    // 模板
    panel.append(
      h('h4', {}, '版型'),
      h('select', { class: 'input', 'aria-label': '版型', onchange: (e) => (changeTemplate(p, e.target.value), renderPanel(), renderList(), schedule(0)) }, mod.templates.map((t) => h('option', { value: t.id, selected: t.id === p.template }, t.name))),
      h(
        'div',
        { class: 'two' },
        h('label', { class: 'field' }, h('span', {}, '此頁比例'), h('select', { class: 'input', onchange: update((e) => (p.ratio = e.target.value || null)) }, h('option', { value: '' }, `跟隨整體（${state.style.ratio}）`), Object.entries(RATIOS).map(([k, v]) => h('option', { value: k, selected: p.ratio === k }, v.name)))),
        h('label', { class: 'field' }, h('span', {}, '此頁色調'), h('select', { class: 'input', onchange: update((e) => (p.palette = e.target.value || null)) }, h('option', { value: '' }, '跟隨整體'), Object.entries(PALETTES).map(([k, v]) => h('option', { value: k, selected: p.palette === k }, v.name)))),
      ),
    );
    if (mod.aiNote) panel.append(h('p', { class: 'note' }, mod.aiNote));
    // 文字欄位
    if (tpl.fields?.length) {
      panel.append(h('h4', {}, '文字與資料'));
      for (const f of tpl.fields) {
        const v = p.fields[f.key] ?? '';
        let input;
        if (f.type === 'select') input = h('select', { class: 'input', onchange: update((e) => (p.fields[f.key] = e.target.value)) }, f.options.map(([val, label]) => h('option', { value: val, selected: String(v) === String(val) }, label)));
        else if (f.type === 'textarea') input = h('textarea', { class: 'input', rows: 3, value: v, oninput: update((e) => (p.fields[f.key] = e.target.value)) });
        else input = h('input', { class: 'input', type: f.type === 'number' ? 'number' : 'text', min: f.min, max: f.max, step: f.step, value: v, oninput: update((e) => (p.fields[f.key] = e.target.value)) });
        panel.append(h('label', { class: 'field' }, h('span', {}, f.label), input));
      }
    }
    // 照片欄位
    if (p.slots.length) {
      panel.append(h('h4', {}, `照片（${p.slots.length} 格）`));
      p.slots.forEach((s, i) => panel.append(slotEditor(p, s, i, schedule, renderPanel)));
    }
    // AI
    if (mod.ai === 'image' || mod.id === 'miniature') panel.append(aiBox(mod, p, renderPanel, schedule, renderList));
  }

  async function downloadCurrent(format) {
    const p = page();
    if (!p) return;
    try {
      const idx = work.pages.indexOf(p);
      for (const v of variantsOf(p)) {
        const c = await renderPage(p, { variant: v });
        const blob = await canvasToBlob(c, format);
        releaseCanvas(c);
        const suffix = v ? (v === 'question' ? '_Q' : '_A') : '';
        // 下載檔名使用英數字，確保各瀏覽器都能正確存檔；ZIP 內部保留中文檔名
        downloadBlob(blob, `KUMA_${mod.id}_${String(idx + 1).padStart(2, '0')}${suffix}.${format}`);
      }
      state.exportedOnce = true;
      toast('已下載', 'ok');
    } catch (e) {
      toast(e.message, 'error', 6000);
    }
  }

  async function shareCurrent() {
    const p = page();
    if (!p) return;
    try {
      const files = [];
      const idx = work.pages.indexOf(p);
      for (const v of variantsOf(p)) {
        const c = await renderPage(p, { variant: v });
        const blob = await canvasToBlob(c, 'jpg');
        releaseCanvas(c);
        files.push(new File([blob], `KUMA_${mod.id}_${String(idx + 1).padStart(2, '0')}${v ? (v === 'question' ? '_Q' : '_A') : ''}.jpg`, { type: 'image/jpeg' }));
      }
      if (navigator.canShare?.({ files })) await navigator.share({ files, title: mod.name });
      else toast('這個瀏覽器不支援分享檔案，請改用下載。', 'warn');
    } catch (e) {
      if (e.name !== 'AbortError') toast(e.message, 'error');
    }
  }

  async function downloadAll(format) {
    const pb = progressBar();
    const m = modal({ title: `下載整組：${mod.name}`, body: pb.el });
    try {
      const JSZip = getJSZip();
      const zip = new JSZip();
      const total = work.pages.reduce((s, p) => s + variantsOf(p).length, 0);
      let n = 0;
      for await (const img of renderModuleImages(mod.id, format)) {
        zip.file(img.name, img.blob, { compression: 'STORE' });
        pb.set(++n / total, `輸出 ${n}/${total}：${img.name}`);
      }
      pb.set(1, '打包中…');
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, `KUMA_${mod.id}_${format}.zip`);
      state.exportedOnce = true;
      m.close();
      toast(`已下載 ${n} 張圖片（ZIP）`, 'ok');
    } catch (e) {
      m.close();
      toast(e.message || '下載失敗', 'error', 7000);
    }
  }

  const addSel = h('select', { class: 'input input-sm', 'aria-label': '新增頁面版型', onchange: (e) => e.target.value && (addPage(e.target.value), (e.target.value = '')) }, h('option', { value: '' }, '＋ 新增頁面…'), (mod.addable || mod.templates.map((t) => t.id)).map((id) => h('option', { value: id }, mod.templates.find((t) => t.id === id)?.name || id)));

  main.append(
    h(
      'div',
      { class: 'editor-head' },
      h('div', {}, h('a', { href: '#/create', class: 'back' }, '← 創意製作中心'), h('h1', {}, mod.icon, ' ', mod.name), h('p', { class: 'muted' }, mod.desc)),
      h(
        'div',
        { class: 'editor-actions' },
        addSel,
        h('button', { class: 'btn btn-sm', onclick: rebuild }, '↻ 依素材重新產生'),
        h('button', { class: 'btn btn-sm', onclick: () => downloadCurrent('jpg') }, '⬇ 本頁 JPG'),
        h('button', { class: 'btn btn-sm', onclick: () => downloadCurrent('png') }, '⬇ 本頁 PNG'),
        'share' in navigator ? h('button', { class: 'btn btn-sm', onclick: shareCurrent }, '↗ 分享／存相簿') : null,
        h('button', { class: 'btn btn-sm btn-primary', onclick: () => downloadAll(state.style.format) }, '⬇ 整組 ZIP'),
        h('a', { class: 'btn btn-sm btn-ghost', href: `#/copy/${mod.id}` }, '✍️ 寫文案'),
      ),
    ),
    !imageAssets().length ? h('div', { class: 'banner' }, '還沒有照片素材，版面會先顯示空白格。', h('a', { href: '#/upload' }, '去上傳照片 →')) : '',
    h(
      'details',
      { class: 'style-details' },
      h('summary', {}, '🎨 整體風格（比例、色調、字體、文字顯示）'),
      styleSettings(() => schedule(0)),
      h('div', { class: 'field' }, h('span', {}, '下載格式'), h('select', { class: 'input input-sm', onchange: (e) => (state.style.format = e.target.value) }, h('option', { value: 'jpg', selected: state.style.format === 'jpg' }, 'JPG（檔案小，FB 推薦）'), h('option', { value: 'png', selected: state.style.format === 'png' }, 'PNG（無損，檔案大）'))),
    ),
    h('div', { class: 'editor' }, h('aside', { class: 'pages-col' }, h('h4', {}, `頁面（${work.pages.length}）`), pageList), h('section', { class: 'preview-col' }, variantBar, previewWrap, status), h('aside', { class: 'panel-col' }, panel)),
  );
  renderList();
  select(current);
  const off = on((t) => {
    if (t === 'style') {
      schedule(0);
      renderList();
    }
    if (t === 'assets') schedule(0);
  });
  return () => {
    off();
    clearTimeout(timer);
  };
}

function slotEditor(p, s, i, schedule, rerender) {
  const a = s.assetId ? assetById(s.assetId) : null;
  const range = (key, label, min, max, step) =>
    h('label', { class: 'range' }, h('span', {}, label), h('input', { type: 'range', min, max, step, value: s[key] ?? (key === 'zoom' ? 1 : 0), oninput: (e) => ((s[key] = +e.target.value), schedule(30)) }));
  return h(
    'div',
    { class: 'slot' },
    h(
      'div',
      { class: 'slot-head' },
      h('span', { class: 'slot-thumb' }, a?.thumbUrl ? h('img', { src: a.thumbUrl, alt: '' }) : h('i', {}, i + 1)),
      h('div', { class: 'slot-name' }, h('b', {}, `照片 ${i + 1}`), h('small', {}, a ? a.place || a.name : '未選擇'), a?.aiGenerated ? h('span', { class: 'tag' }, 'AI 生成') : null),
      h('button', { class: 'btn btn-sm', onclick: () => pickAsset((id) => ((s.assetId = id), (s.zoom = 1), (s.ox = 0), (s.oy = 0), (s.rot = 0), rerender(), schedule(0))) }, '更換'),
    ),
    a ? h('div', { class: 'slot-ctrl' }, range('zoom', '縮放', 1, 4, 0.01), range('ox', '左右', -1, 1, 0.01), range('oy', '上下', -1, 1, 0.01), h('div', { class: 'row' }, h('button', { class: 'btn btn-sm', onclick: () => ((s.rot = ((s.rot || 0) + 90) % 360), schedule(0)) }, '⟳ 旋轉 90°'), h('button', { class: 'btn btn-sm btn-ghost', onclick: () => ((s.zoom = 1), (s.ox = 0), (s.oy = 0), (s.rot = 0), rerender(), schedule(0)) }, '重設裁切'))) : null,
  );
}

export function pickAsset(cb) {
  const list = state.assets.filter((a) => !a.error && a.thumbUrl);
  const m = modal({
    title: '選擇照片',
    wide: true,
    body: list.length
      ? h('div', { class: 'picker' }, list.map((a) => h('button', { class: 'pick', onclick: () => (cb(a.id), m.close()) }, h('img', { src: a.thumbUrl, alt: a.name }), h('small', {}, a.kind === 'video' ? '🎬 影片畫面' : a.place || a.name))), h('button', { class: 'pick pick-none', onclick: () => (cb(null), m.close()) }, '清空這格'))
      : h('p', {}, '還沒有素材。', h('a', { href: '#/upload', onclick: () => m.close() }, '去上傳照片')),
  });
}

function aiBox(mod, p, rerender, schedule, renderList) {
  const ready = aiReady('image');
  const box = h('div', { class: `ai-box ${ready ? '' : 'off'}` }, h('h4', {}, '✨ AI 圖片生成（選配）'));
  if (!ready) {
    box.append(h('p', {}, 'AI 尚未設定，這個功能目前停用。其他所有創作功能都不受影響。'), h('a', { href: '#/settings', class: 'btn btn-sm' }, '前往 AI 設定'));
    return box;
  }
  const btn = h('button', { class: 'btn btn-sm btn-primary' }, mod.id === 'miniature' ? 'AI 生成 3D 微縮場景' : 'AI 重新繪製這張');
  btn.onclick = async () => {
    const slot = p.slots[0];
    const src = slot?.assetId ? assetById(slot.assetId) : null;
    const style = p.fields.style || 'miniature';
    const prompt = [p.fields.prompt, p.fields.title, p.fields.sub || p.fields.subtitle].filter(Boolean).join('，');
    const ok = await aiConsent({ items: [src ? `照片「${src.name}」（縮小至 1024px）` : null, `文字描述：「${prompt || '（無）'}」`, `風格：${style}`].filter(Boolean) });
    if (!ok) return;
    btn.disabled = true;
    btn.textContent = 'AI 生成中…（可能需要 1 分鐘）';
    try {
      let image = null;
      if (src && src.kind === 'image') image = await downscaleDataURL(src.file, 1024);
      const { blob, provider } = await getProvider().generateImage({ prompt, style: mod.id === 'miniature' ? 'miniature-3d' : style, size: '1024x1024', image });
      const file = new File([blob], `AI_${style}_${Date.now()}.png`, { type: blob.type });
      const { added } = await addFiles([file]);
      const a = added[0];
      a.aiGenerated = true;
      a.aiProvider = provider;
      a.place = src?.place || '';
      if (mod.id === 'miniature') {
        const np = newPage('miniature', 'aiscene', { title: p.fields.title || '' }, [a.id]);
        state.works.miniature.pages.push(np);
        renderList();
      } else slot.assetId = a.id;
      emit('works');
      toast(`AI 生成完成（${provider}），已標示為 AI 生成作品`, 'ok');
      rerender();
      schedule(0);
    } catch (e) {
      toast(e.message || 'AI 生成失敗', 'error', 7000);
    } finally {
      btn.disabled = false;
    }
  };
  box.append(h('p', {}, '會把下列內容傳送到你設定的 AI 服務，生成結果會成為新素材並標示「AI 生成」。'), btn);
  return box;
}

function downscaleDataURL(file, max) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.88));
      c.width = c.height = 0;
    };
    img.onerror = () => (URL.revokeObjectURL(url), reject(new Error('照片讀取失敗')));
    img.src = url;
  });
}
