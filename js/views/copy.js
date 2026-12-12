// FB 文案創作中心
import { state, emit, placeList, tripDateText } from '../core/state.js';
import { h, toast, copyText, downloadBlob } from '../core/ui.js';
import { MODULES, getModule } from '../modules/index.js';
import { generateCopy, composePost, COPY_PARTS } from '../copy/generator.js';
import { fbPreview } from './fbpreview.js';
import { aiReady, getProvider } from '../ai/adapter.js';
import { aiConsent } from './settings.js';
import { copyBundleText } from '../core/export.js';

export function copyView(main, moduleParam) {
  const available = MODULES.filter((m) => state.works[m.id]?.pages.length || m.id === 'video');
  let moduleId = moduleParam || state.copy?.module || available[0]?.id || 'magazine';
  if (!state.copy || state.copy.module !== moduleId) {
    state.copy = { module: moduleId, seed: 0, variants: generateCopy(moduleId, 0), chosen: null, parts: COPY_PARTS.map((p) => p[0]) };
    state.copy.chosen = { ...state.copy.variants[0] };
  }
  const C = state.copy;
  const variantsBox = h('div', { class: 'variants' });
  const editor = h('div', { class: 'copy-editor' });
  const previewBox = h('div', { class: 'copy-preview' });

  const refreshPreview = () => {
    const pages = state.works[C.module]?.pages || [];
    const text = composePost(C.chosen, C.parts);
    previewBox.replaceChildren(h('div', { class: 'row between' }, h('h3', {}, 'Facebook 貼文預覽'), h('small', { class: 'muted' }, `${[...text].length} 字`)), fbPreview({ pages, text }), h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', onclick: () => copyText(text) }, '📋 複製完整貼文'), h('button', { class: 'btn', onclick: () => downloadTxt() }, '⬇ 下載 TXT')));
  };

  const renderVariants = () => {
    variantsBox.replaceChildren(
      ...C.variants.map((v, i) =>
        h(
          'button',
          { class: `variant ${C.chosen?.name === v.name && C.chosen?.title === v.title ? 'on' : ''}`, onclick: () => ((C.chosen = { ...v }), renderVariants(), renderEditor()) },
          h('span', { class: 'tag' }, v.name),
          h('b', {}, v.title),
          h('p', {}, v.hook),
        ),
      ),
    );
  };

  const renderEditor = () => {
    editor.replaceChildren(
      ...COPY_PARTS.map(([key, label]) => {
        const on = C.parts.includes(key);
        return h(
          'div',
          { class: 'copy-part' },
          h('div', { class: 'row between' }, h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: on, onchange: (e) => ((C.parts = e.target.checked ? [...new Set([...C.parts, key])] : C.parts.filter((p) => p !== key)), refreshPreview()) }), h('span', {}, label)), h('button', { class: 'btn btn-sm btn-ghost', onclick: () => copyText(C.chosen[key] || '') }, '複製')),
          h('textarea', { class: 'input', rows: key === 'story' || key === 'features' || key === 'short' ? 4 : 2, value: C.chosen[key] || '', 'data-part': key, oninput: (e) => ((C.chosen[key] = e.target.value), refreshPreview()) }),
        );
      }),
    );
    refreshPreview();
  };

  const downloadTxt = () => {
    const blob = new Blob(['﻿' + copyBundleText()], { type: 'text/plain;charset=utf-8' });
    downloadBlob(blob, `KUMA_FB_post_${C.module}.txt`);
    state.exportedOnce = true;
  };

  const aiBtn = h('button', { class: 'btn', disabled: !aiReady('text') }, aiReady('text') ? '✨ AI 產生文案' : '✨ AI 文案（尚未設定）');
  aiBtn.onclick = async () => {
    const ctx = aiContext(C.module);
    if (!(await aiConsent({ items: ['旅行資訊文字（標題、國家、城市、日期、景點、故事）', '作品中的文字欄位', '不會傳送任何照片'] }))) return;
    aiBtn.disabled = true;
    aiBtn.textContent = 'AI 撰寫中…';
    try {
      const { text, provider } = await getProvider().generateText({ task: 'fb-copy', system: SYSTEM, prompt: ctx });
      const parsed = parseAI(text);
      C.variants.push({ name: `AI 版本（${provider}）`, ...parsed });
      C.chosen = { ...C.variants[C.variants.length - 1] };
      renderVariants();
      renderEditor();
      toast('AI 文案已加入，請檢查內容是否正確再發布', 'ok', 5000);
    } catch (e) {
      toast(e.message, 'error', 6000);
    } finally {
      aiBtn.disabled = false;
      aiBtn.textContent = '✨ AI 產生文案';
    }
  };

  main.append(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'STEP 3'), h('h1', {}, 'Facebook 文案創作中心'), h('p', {}, '模板文案只使用你輸入的地點、日期與故事，不會自行編造價格、營業時間或交通資訊。所有內容都能直接修改。')),
    h(
      'div',
      { class: 'row copy-tools' },
      h('label', { class: 'field inline' }, h('span', {}, '搭配作品'), h('select', { class: 'input', onchange: (e) => (location.hash = `#/copy/${e.target.value}`) }, MODULES.map((m) => h('option', { value: m.id, selected: m.id === C.module }, `${m.icon} ${m.name}${state.works[m.id]?.pages.length ? `（${state.works[m.id].pages.length} 張）` : ''}`)))),
      h('button', { class: 'btn', onclick: () => ((C.seed += 1), (C.variants = generateCopy(C.module, C.seed)), renderVariants()) }, '🔄 換一批版本'),
      aiBtn,
      !aiReady('text') ? h('a', { href: '#/settings', class: 'muted small' }, '如何設定 AI？') : null,
    ),
    h('h3', {}, '選擇文案版本'),
    variantsBox,
    h('div', { class: 'copy-layout' }, h('div', {}, h('h3', {}, '編輯內容（勾選要放進貼文的段落）'), editor), previewBox),
  );
  renderVariants();
  renderEditor();
  emit('copy');
}

const SYSTEM = `你是台灣 Facebook 旅遊粉絲專頁的文案編輯。請用繁體中文（台灣用語）撰寫。
風格：自然、有趣、有創意、有記憶點、精簡；不要傳統旅遊業配語氣、不要過度文青、不要冗長流水帳。
嚴格規則：只能使用使用者提供的資訊，不可自行編造價格、營業時間、交通方式、地址或任何事實。缺少的資訊就不要寫。
只輸出 JSON，格式：{"title":"","hook":"","short":"","story":"","features":"","question":"","hashtags":""}`;

function aiContext(moduleId) {
  const i = state.info;
  const work = state.works[moduleId];
  const texts = (work?.pages || [])
    .flatMap((p) => Object.entries(p.fields).filter(([k, v]) => v && !['style', 'theme', 'effect', 'zoom', 'x', 'y', 'r', 'subOn', 'numbers', 'route', 'trees', 'focus', 'band', 'correct', 'pick'].includes(k)).map(([k, v]) => `${k}: ${String(v).slice(0, 300)}`))
    .slice(0, 40);
  return [`作品類型：${getModule(moduleId).name}`, `旅行標題：${i.title}`, `國家：${i.country}`, `城市：${i.city}`, `日期：${tripDateText()}`, `景點：${placeList().join('、')}`, `旅行故事：${i.story}`, '作品文字：', ...texts].join('\n');
}

function parseAI(text) {
  const m = text.match(/\{[\s\S]*\}/);
  try {
    const j = JSON.parse(m ? m[0] : text);
    const out = {};
    for (const [k] of COPY_PARTS) out[k] = String(j[k] ?? '').trim();
    return out;
  } catch {
    return { title: '', hook: '', short: text.trim(), story: '', features: '', question: '', hashtags: '' };
  }
}
