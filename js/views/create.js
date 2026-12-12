import { state, RATIOS, PALETTES, emit } from '../core/state.js';
import { FONT_CHOICES } from '../core/canvas.js';
import { h } from '../core/ui.js';
import { MODULES } from '../modules/index.js';

// STEP 2-4：選擇創作類型＋設定創作風格
export function createView(main) {
  main.append(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'STEP 2'), h('h1', {}, '創意製作中心'), h('p', {}, '先設定整體風格，再選一個模組開始。風格之後在編輯器裡也能隨時調整。')),
    styleSettings(),
    h(
      'div',
      { class: 'module-grid' },
      MODULES.map((m, i) =>
        h(
          'a',
          { class: 'module-card', href: m.special ? '#/video' : `#/editor/${m.id}`, 'data-module': m.id },
          h('span', { class: 'module-no' }, String(i + 1).padStart(2, '0')),
          h('span', { class: 'module-icon' }, m.icon),
          h('b', {}, m.name),
          h('small', { class: 'en' }, m.en),
          h('p', {}, m.desc),
          m.special ? h('span', { class: 'tag tag-warn' }, '實驗功能') : null,
          state.works[m.id]?.pages.length ? h('span', { class: 'tag tag-ok' }, `已製作 ${state.works[m.id].pages.length} 張`) : null,
        ),
      ),
    ),
  );
}

export function styleSettings(onChange) {
  const s = state.style;
  const set = (k, v) => {
    s[k] = v;
    emit('style');
    onChange?.();
  };
  const seg = (k, opts) =>
    h(
      'div',
      { class: 'seg', role: 'radiogroup' },
      opts.map(([v, label]) => {
        const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(s[k] === v), class: s[k] === v ? 'on' : '', 'data-value': v }, label);
        b.onclick = () => {
          set(k, v);
          b.parentElement.querySelectorAll('button').forEach((x) => (x.classList.toggle('on', x === b), x.setAttribute('aria-checked', String(x === b))));
        };
        return b;
      }),
    );
  const swatches = h(
    'div',
    { class: 'swatches' },
    Object.entries(PALETTES).map(([id, p]) => {
      const b = h('button', { type: 'button', class: `swatch ${s.palette === id ? 'on' : ''}`, title: p.name, 'aria-label': p.name, 'data-value': id }, h('i', { style: { background: p.bg } }), h('i', { style: { background: p.accent } }), h('i', { style: { background: p.ink } }), h('span', {}, p.name));
      b.onclick = () => {
        set('palette', id);
        swatches.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('on', x === b));
      };
      return b;
    }),
  );
  const toggle = (k, label) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: s[k], onchange: (e) => set(k, e.target.checked) }), h('span', {}, label));
  return h(
    'section',
    { class: 'card style-card' },
    h('h3', {}, '創作風格'),
    h('div', { class: 'style-grid' },
      h('div', { class: 'field' }, h('span', {}, '圖片比例'), seg('ratio', Object.entries(RATIOS).map(([k, v]) => [k, `${k}｜${v.w}×${v.h}`]))),
      h('div', { class: 'field' }, h('span', {}, '色調'), swatches),
      h('div', { class: 'field' }, h('span', {}, '字體'), seg('font', FONT_CHOICES.map((f) => [f.id, f.name]))),
      h('div', { class: 'field' }, h('span', {}, '文字'), h('div', { class: 'row' }, toggle('showText', '顯示文字'), toggle('showCaption', '顯示標題說明、字幕與頁尾'))),
    ),
  );
}
