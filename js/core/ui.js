// 輕量 DOM 工具、提示訊息與對話框（不依賴任何框架）

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value') el.value = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export function toast(msg, type = 'info', ms = 3600) {
  let box = document.getElementById('toasts');
  if (!box) {
    box = h('div', { id: 'toasts', role: 'status', 'aria-live': 'polite' });
    document.body.append(box);
  }
  const t = h('div', { class: `toast toast-${type}` }, msg);
  box.append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
  return t;
}

export function modal({ title, body, actions = [], wide = false, onClose }) {
  const close = () => {
    wrap.remove();
    document.removeEventListener('keydown', esc);
    onClose?.();
  };
  const esc = (e) => e.key === 'Escape' && close();
  const wrap = h(
    'div',
    { class: 'modal-wrap', onclick: (e) => e.target === wrap && close() },
    h(
      'div',
      { class: `modal ${wide ? 'wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'modal-head' }, h('h3', {}, title), h('button', { class: 'icon-btn', 'aria-label': '關閉', onclick: close }, '✕')),
      h('div', { class: 'modal-body' }, body),
      actions.length ? h('div', { class: 'modal-actions' }, actions.map((a) => h('button', { class: `btn ${a.primary ? 'btn-primary' : a.danger ? 'btn-danger' : ''}`, onclick: async () => (await a.onClick?.()) !== false && close() }, a.label))) : null,
    ),
  );
  document.addEventListener('keydown', esc);
  document.body.append(wrap);
  return { close, el: wrap };
}

export function confirmDialog(title, message, okLabel = '確定', danger = false) {
  return new Promise((resolve) => {
    let done = false;
    modal({
      title,
      body: h('p', {}, message),
      actions: [
        { label: '取消', onClick: () => ((done = true), resolve(false)) },
        { label: okLabel, primary: !danger, danger, onClick: () => ((done = true), resolve(true)) },
      ],
      onClose: () => !done && resolve(false),
    });
  });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename, style: { display: 'none' } });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('已複製到剪貼簿', 'ok');
  } catch {
    const ta = h('textarea', { style: { position: 'fixed', opacity: 0 } });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    try {
      document.execCommand('copy');
      toast('已複製到剪貼簿', 'ok');
    } catch {
      toast('無法自動複製，請手動選取文字複製', 'warn');
    }
    ta.remove();
  }
}

export function progressBar() {
  const bar = h('div', { class: 'progress' }, h('div', { class: 'progress-fill' }));
  const text = h('div', { class: 'progress-text' });
  const el = h('div', { class: 'progress-wrap' }, bar, text);
  return {
    el,
    set(p, msg) {
      bar.firstChild.style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
      if (msg != null) text.textContent = msg;
    },
  };
}

export const safeName = (s) => String(s || '').replace(/[\\/:*?"<>|\n\r\t]/g, '_').trim().slice(0, 60) || 'untitled';
