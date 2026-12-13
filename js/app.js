// KUMA AI 旅行創作工廠｜主程式（hash 路由，純前端，可直接部署到 GitHub Pages）
import { state, on, hasUnsavedWork, emit } from './core/state.js';
import { clearAllAssets } from './core/assets.js';
import { h, confirmDialog, toast } from './core/ui.js';
import { homeView } from './views/home.js';
import { uploadView } from './views/upload.js';
import { createView } from './views/create.js';
import { editorView } from './views/editor.js';
import { copyView } from './views/copy.js';
import { exportView } from './views/export.js';
import { settingsView } from './views/settings.js';
import { helpView } from './views/help.js';
import { videoView } from './video/view.js';
import { checkForUpdateOnStart, checkForUpdateLater, APP_VERSION } from './core/update.js';

const STEPS = [
  ['#/upload', '1', '素材'],
  ['#/create', '2', '創作'],
  ['#/copy', '3', '文案'],
  ['#/export', '4', '下載'],
];

const routes = {
  '': homeView,
  upload: uploadView,
  create: createView,
  editor: editorView,
  copy: copyView,
  export: exportView,
  settings: settingsView,
  help: helpView,
  video: videoView,
};

let cleanup = null;

function header() {
  const nav = h(
    'nav',
    { class: 'steps', 'aria-label': '創作步驟' },
    STEPS.map(([href, n, label]) => h('a', { href, class: 'step', 'data-route': href.slice(2) }, h('span', { class: 'step-n' }, n), h('span', { class: 'step-l' }, label))),
  );
  return h(
    'header',
    { class: 'topbar' },
    h('a', { href: '#/', class: 'brand', 'aria-label': '回到首頁' }, h('span', { class: 'brand-mark' }, 'K'), h('span', { class: 'brand-text' }, h('b', {}, 'KUMA AI 旅行創作工廠'), h('small', {}, 'TRAVEL CONTENT CREATIVE STUDIO'))),
    nav,
    h(
      'div',
      { class: 'top-actions' },
      h('span', { class: 'session-pill', id: 'session-pill' }),
      h('a', { href: '#/settings', class: 'btn btn-ghost btn-sm', title: 'AI 設定', 'aria-label': 'AI 設定' }, '⚙︎', h('span', { class: 'lbl' }, ' AI 設定')),
      h('button', { class: 'btn btn-ghost btn-sm', title: '清除本次', 'aria-label': '清除本次', onclick: () => clearSession() }, '🧹', h('span', { class: 'lbl' }, ' 清除本次')),
    ),
  );
}

export async function clearSession(opts = {}) {
  const ok = opts.skipConfirm || (await confirmDialog('清除本次所有素材？', '會移除所有上傳的照片、影片、已製作的作品與文案。尚未下載的成品將無法復原。', '全部清除', true));
  if (!ok) return false;
  clearAllAssets();
  for (const k of Object.keys(state.works)) delete state.works[k];
  for (const v of state.generatedVideos || []) URL.revokeObjectURL(v.url);
  state.generatedVideos = [];
  state.copy = null;
  Object.keys(state.info).forEach((k) => (state.info[k] = ''));
  state.exportedOnce = false;
  try {
    sessionStorage.clear();
  } catch {}
  emit('cleared');
  toast('已清除本次所有素材與暫存資料', 'ok');
  location.hash = '#/';
  render();
  return true;
}

export function clearWorks() {
  for (const k of Object.keys(state.works)) delete state.works[k];
  for (const v of state.generatedVideos || []) URL.revokeObjectURL(v.url);
  state.generatedVideos = [];
  emit('works');
}

function updatePill() {
  const el = document.getElementById('session-pill');
  if (!el) return;
  const imgs = state.assets.filter((a) => a.kind === 'image').length;
  const vids = state.assets.filter((a) => a.kind === 'video').length;
  const pages = Object.values(state.works).reduce((s, w) => s + w.pages.length, 0);
  el.textContent = `📷 ${imgs}　🎬 ${vids}　🖼️ ${pages}`;
  el.title = `本次素材：${imgs} 張照片、${vids} 部影片；已製作 ${pages} 張作品`;
}

function render() {
  const [route, ...params] = location.hash.replace(/^#\/?/, '').split('/');
  const view = routes[route] || homeView;
  cleanup?.();
  cleanup = null;
  const main = document.getElementById('main');
  main.innerHTML = '';
  main.className = `view view-${route || 'home'}`;
  document.querySelectorAll('.step').forEach((s) => s.classList.toggle('active', s.dataset.route === route || (route === 'editor' && s.dataset.route === 'create') || (route === 'video' && s.dataset.route === 'create')));
  try {
    const result = view(main, ...params.map(decodeURIComponent));
    if (typeof result === 'function') cleanup = result;
  } catch (e) {
    console.error(e);
    main.append(h('div', { class: 'card error-card' }, h('h2', {}, '畫面載入失敗'), h('p', {}, e.message), h('a', { href: '#/', class: 'btn' }, '回首頁')));
  }
  updatePill();
  window.scrollTo(0, 0);
}

function boot() {
  const app = document.getElementById('app');
  app.prepend(header());
  window.addEventListener('hashchange', render);
  on((type) => (type === 'assets' || type === 'works' || type === 'cleared') && updatePill());
  // 離開前提醒下載
  window.addEventListener('beforeunload', (e) => {
    if (hasUnsavedWork()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  // 全域錯誤：記憶體不足等狀況提供明確訊息，不讓畫面崩潰
  window.addEventListener('error', (e) => handleGlobalError(e.error || e.message));
  window.addEventListener('unhandledrejection', (e) => handleGlobalError(e.reason));
  state.generatedVideos = [];
  render();
  // 有新版本時自動更新（剛開啟、還沒有素材時才會自動重新載入）
  checkForUpdateOnStart();
  let notified = false;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || notified) return;
    checkForUpdateLater(() => {
      notified = true;
      if (!state.assets.length) return location.reload();
      toast('網站已有新版本。下載完目前的作品後，重新整理頁面即可使用新版。', 'info', 10000);
    });
  });
  const ver = document.getElementById('app-version');
  if (ver) ver.textContent = `版本 ${APP_VERSION}`;
}

function handleGlobalError(err) {
  const msg = String(err?.message || err || '');
  if (err?.code === 'MEMORY' || /memory|allocation|RangeError/i.test(msg)) {
    toast('裝置記憶體不足：請減少素材數量、關閉其他分頁，或分批下載。', 'error', 8000);
  } else if (err?.code) {
    toast(msg, 'error', 6000);
  } else {
    console.error(err);
  }
}

boot();
