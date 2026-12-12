// Facebook 貼文預覽（示意版型，非 Facebook 官方元件）
import { state } from '../core/state.js';
import { h } from '../core/ui.js';
import { renderPage, releaseCanvas } from '../core/render.js';
import { composePost } from '../copy/generator.js';

export function fbPreview({ pages = null, text = null, compact = false } = {}) {
  const list = pages || Object.values(state.works).flatMap((w) => w.pages);
  const body = text ?? (state.copy?.chosen ? composePost(state.copy.chosen, state.copy.parts) : '');
  const name = state.info.pageName || 'KUMA 旅行';
  const media = h('div', { class: `fb-media n${Math.min(list.length, 4)}` });
  const textEl = h('div', { class: 'fb-text' });
  const short = body.length > 180 && compact ? body.slice(0, 180) + '…… 查看更多' : body;
  textEl.textContent = short || '（在「FB 文案中心」挑選文案後，這裡會顯示貼文內容）';
  if (!body) textEl.classList.add('muted');
  const card = h(
    'div',
    { class: 'fb-card', 'aria-label': 'Facebook 貼文預覽（示意）' },
    h('div', { class: 'fb-head' }, h('div', { class: 'fb-avatar' }, name.slice(0, 1)), h('div', {}, h('b', {}, name), h('small', {}, '剛剛 · 🌏'))),
    textEl,
    media,
    h('div', { class: 'fb-actions' }, h('span', {}, '👍 讚'), h('span', {}, '💬 留言'), h('span', {}, '↗ 分享')),
  );
  if (!list.length) {
    media.append(h('div', { class: 'fb-empty' }, '製作作品後，會在這裡預覽前 4 張'));
    return card;
  }
  (async () => {
    for (const [i, p] of list.slice(0, 4).entries()) {
      try {
        const c = await renderPage(p, { scale: 0.35 });
        const img = h('img', { alt: `作品 ${i + 1}`, src: c.toDataURL('image/jpeg', 0.8) });
        releaseCanvas(c);
        const cell = h('div', { class: 'fb-cell' }, img);
        if (i === 3 && list.length > 4) cell.append(h('div', { class: 'fb-more' }, `+${list.length - 4}`));
        media.append(cell);
      } catch (e) {
        console.warn(e);
      }
    }
  })();
  return card;
}
