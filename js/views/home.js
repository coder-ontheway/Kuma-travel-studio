import { state, hasUnsavedWork } from '../core/state.js';
import { h } from '../core/ui.js';
import { MODULES } from '../modules/index.js';
import { fbPreview } from './fbpreview.js';
import { clearSession } from '../app.js';
import { aiReady } from '../ai/adapter.js';
import { pickFiles } from './upload.js';

export function homeView(main) {
  const imgs = state.assets.filter((a) => a.kind === 'image').length;
  const works = Object.values(state.works).reduce((s, w) => s + w.pages.length, 0);
  main.append(
    h(
      'section',
      { class: 'hero' },
      h(
        'div',
        { class: 'hero-copy' },
        h('p', { class: 'eyebrow' }, 'TRAVEL CONTENT CREATIVE STUDIO'),
        h('h1', {}, '把旅行照片，', h('br'), '做成粉絲會停下來看的貼文。'),
        h('p', { class: 'lead' }, '上傳素材 → 選擇創作類型 → 編輯設計 → 產生 Facebook 貼文 → 下載完整成品。全部在你的瀏覽器完成，不需要登入、不需要資料庫、也不需要 AI 訂閱。'),
        h(
          'div',
          { class: 'hero-actions' },
          h('a', { href: '#/upload', class: 'btn btn-primary btn-lg' }, hasUnsavedWork() ? '繼續本次創作' : '開始新創作'),
          h('button', { class: 'btn btn-lg', onclick: () => pickFiles(() => (location.hash = '#/upload')) }, '⬆ 上傳旅行素材'),
          h('a', { href: '#/create', class: 'btn btn-lg btn-ghost' }, '創意製作中心'),
          h('a', { href: '#/help', class: 'btn btn-lg btn-ghost' }, '成品下載說明'),
        ),
        h('ul', { class: 'trust' }, h('li', {}, '🔒 素材只在本機處理'), h('li', {}, aiReady('text') || aiReady('image') ? '✨ AI 服務已連線' : '🧩 AI 為選配，未設定也能用'), h('li', {}, '📦 一鍵下載 ZIP')),
      ),
      h('div', { class: 'hero-art', 'aria-hidden': 'true' }, heroCollage()),
    ),
    h(
      'section',
      { class: 'band' },
      h('div', { class: 'section-head' }, h('h2', {}, '八大創意模組'), h('p', {}, '每個模組都能獨立使用，作品可預覽、重新編排、修改文字、更換照片並重新輸出。')),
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
            m.special ? h('span', { class: 'tag tag-warn' }, '實驗功能') : m.ai ? h('span', { class: 'tag' }, 'AI 選配') : null,
            state.works[m.id]?.pages.length ? h('span', { class: 'tag tag-ok' }, `已製作 ${state.works[m.id].pages.length} 張`) : null,
          ),
        ),
      ),
    ),
    h(
      'section',
      { class: 'band split' },
      h('div', {}, h('div', { class: 'section-head' }, h('h2', {}, 'Facebook 貼文預覽'), h('p', {}, '粉絲在動態牆上看到的樣子（示意）。')), fbPreview({ compact: true })),
      h(
        'div',
        { class: 'stack' },
        h('div', { class: 'card' }, h('h3', {}, '📦 下載成品'), h('p', {}, `本次已有 ${imgs} 張照片素材、${works} 張作品。可下載單張 JPG／PNG、整組圖片、短影音、文案 TXT 與 ZIP 完整素材包。`), h('a', { href: '#/export', class: 'btn btn-primary' }, '前往下載')),
        h('div', { class: 'card' }, h('h3', {}, '✍️ FB 文案中心'), h('p', {}, '吸睛標題、前三秒開場、精簡貼文、旅行故事、景點特色、互動問題與 Hashtag，提供多個版本挑選。'), h('a', { href: '#/copy', class: 'btn' }, '編輯文案')),
        h('div', { class: 'card card-danger' }, h('h3', {}, '🧹 清除本次創作'), h('p', {}, '這是一次性工具：關閉或重新整理頁面後，尚未下載的作品不保證保留。完成後可一鍵清除所有素材與暫存。'), h('button', { class: 'btn btn-danger', onclick: () => clearSession() }, '清除本次所有素材')),
      ),
    ),
  );
}

function heroCollage() {
  const imgs = state.assets.filter((a) => a.thumbUrl && a.kind === 'image').slice(0, 3);
  const cards = [0, 1, 2].map((i) => {
    const a = imgs[i];
    return h('div', { class: `hero-card c${i}` }, a ? h('img', { src: a.thumbUrl, alt: '' }) : h('div', { class: 'hero-ph' }, ['MAGAZINE', 'STORYBOARD', 'COLLECTIBLE'][i]));
  });
  return h('div', { class: 'collage' }, cards);
}
