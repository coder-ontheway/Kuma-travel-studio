// 模組 7：旅行互動內容（FB 留言互動用）
// 每組內容會輸出「題目圖」與「答案圖」兩張，文案中心另外產生貼文與留言問題。
// 題目與答案都由使用者填寫，程式不自行編造知識或事實。

import { paperTexture, roundRectPath, hexA, circleBadge } from '../core/canvas.js';
import { state, imageAssets, placeList } from '../core/state.js';
import { photo, label, font, FONTS, val, textOr, headline, field, area, drawText, fill } from './kit.js';

const V = ['question', 'answer'];
const isA = (env) => env.variant === 'answer';

function badge(ctx, env) {
  const { W, u, pal } = env;
  const txt = isA(env) ? '答案揭曉' : val(env, 'badge') || '留言挑戰';
  ctx.font = font(env, 30 * u, 800, 'sans');
  const w = ctx.measureText(txt).width + 50 * u;
  ctx.fillStyle = isA(env) ? pal.accent2 : pal.accent;
  roundRectPath(ctx, (W - w) / 2, 40 * u, w, 60 * u, 30 * u);
  ctx.fill();
  label(ctx, txt, W / 2, 81 * u, { font: font(env, 30 * u, 800, 'sans'), color: '#fff', align: 'center' });
}

function bottomBar(ctx, env, text) {
  const { W, H, u, pal } = env;
  if (!text || !env.showCaption) return;
  fill(ctx, pal.ink, 0, H - 90 * u, W, 90 * u);
  drawText(ctx, text, 40 * u, H - 72 * u, W - 80 * u, { font: font(env, 30 * u, 700, 'sans'), size: 30 * u, color: pal.paper, align: 'center', maxLines: 1 });
}

const qa = (q, a) => [area('question', '題目', q), area('answer', '答案', a), area('explain', '答案說明（選填）', ''), field('cta', '留言引導', '答案留言告訴我 👇'), field('badge', '題目標籤', '留言挑戰')];

const guess = {
  id: 'guess',
  name: '猜猜這是哪裡',
  slots: 1,
  variants: V,
  fields: [...qa('猜猜這是哪裡？', () => placeList()[0] || ''), field('zoom', '題目圖放大倍率（1-4）', '2.4', { type: 'number', min: 1, max: 4, step: 0.1 })],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.bg);
    const s = { ...env.slot(0) };
    if (!isA(env)) s.zoom = (s.zoom || 1) * Math.max(1, +val(env, 'zoom') || 2.4);
    const m = 50 * u;
    const top = 130 * u;
    const ph = H - top - 330 * u;
    photo(ctx, { ...env, slot: () => s }, 0, m, top, W - m * 2, ph, { radius: 24 * u });
    if (!isA(env)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.lineWidth = 6 * u;
      ctx.setLineDash([20 * u, 14 * u]);
      roundRectPath(ctx, m + 20 * u, top + 20 * u, W - m * 2 - 40 * u, ph - 40 * u, 18 * u);
      ctx.stroke();
      ctx.restore();
    }
    badge(ctx, env);
    if (!env.showText) return;
    const y = top + ph + 34 * u;
    if (isA(env)) {
      headline(ctx, env, '答案：' + textOr(env, 'answer', '答案').text, m, y, W - m * 2, 100 * u, { color: pal.ink, size: 64 * u, maxLines: 1, align: 'center' });
      drawText(ctx, val(env, 'explain'), m, y + 100 * u, W - m * 2, { font: font(env, 28 * u, 500, 'sans'), size: 28 * u, color: pal.muted, align: 'center', maxLines: 2 });
    } else {
      headline(ctx, env, textOr(env, 'question', '題目').text, m, y, W - m * 2, 160 * u, { color: pal.ink, size: 70 * u, maxLines: 2, align: 'center' });
    }
    bottomBar(ctx, env, isA(env) ? '你猜對了嗎？' : val(env, 'cta'));
  },
};

const choice3 = {
  id: 'choice3',
  name: '景點三選一',
  slots: 1,
  variants: V,
  fields: [area('question', '題目', '這張照片是在哪裡拍的？'), field('a', '選項 A', ''), field('b', '選項 B', ''), field('c', '選項 C', ''), field('correct', '正確答案', 'A', { type: 'select', options: [['A', 'A'], ['B', 'B'], ['C', 'C']] }), area('explain', '答案說明（選填）', ''), field('cta', '留言引導', '留言 A、B 或 C！'), field('badge', '題目標籤', '三選一')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.paper);
    const m = 50 * u;
    const top = 130 * u;
    const ph = (H - top) * (env.landscape ? 0.5 : 0.45);
    photo(ctx, env, 0, m, top, W - m * 2, ph, { radius: 24 * u });
    badge(ctx, env);
    if (!env.showText) return;
    let y = top + ph + 30 * u;
    y += headline(ctx, env, textOr(env, 'question', '題目').text, m, y, W - m * 2, 110 * u, { color: pal.ink, size: 56 * u, maxLines: 2, align: 'center' }) + 20 * u;
    const correct = val(env, 'correct') || 'A';
    const bh = Math.min(100 * u, (H - y - 130 * u) / 3 - 14 * u);
    ['a', 'b', 'c'].forEach((k, i) => {
      const L = k.toUpperCase();
      const hit = isA(env) && L === correct;
      const dim = isA(env) && !hit;
      ctx.fillStyle = hit ? pal.accent2 : dim ? hexA(pal.ink, 0.06) : pal.bg;
      roundRectPath(ctx, m, y, W - m * 2, bh, bh / 2);
      ctx.fill();
      circleBadge(ctx, m + bh / 2, y + bh / 2, bh * 0.36, hit ? '#fff' : pal.accent, L, hit ? pal.accent2 : '#fff', `800 ${bh * 0.38}px ${FONTS.sans}`);
      const t = textOr(env, k, `選項 ${L}`);
      label(ctx, t.text + (hit ? '  ✔' : ''), m + bh * 1.1, y + bh * 0.64, { font: font(env, bh * 0.38, 700, 'sans'), color: hit ? '#fff' : dim ? hexA(pal.ink, 0.4) : pal.ink });
      y += bh + 14 * u;
    });
    if (isA(env) && val(env, 'explain')) drawText(ctx, val(env, 'explain'), m, y, W - m * 2, { font: font(env, 26 * u, 500, 'sans'), size: 26 * u, color: pal.muted, maxLines: 2, align: 'center' });
    bottomBar(ctx, env, isA(env) ? `正確答案：${correct}` : val(env, 'cta'));
  },
};

const spot = {
  id: 'spot',
  name: '找出照片隱藏細節',
  slots: 1,
  variants: V,
  fields: [area('question', '題目', '你能找到照片裡的＿＿嗎？'), area('explain', '答案說明', ''), field('x', '答案位置 X（0-100%）', '50', { type: 'number', min: 0, max: 100 }), field('y', '答案位置 Y（0-100%）', '50', { type: 'number', min: 0, max: 100 }), field('r', '圈選大小（3-30%）', '10', { type: 'number', min: 3, max: 30 }), field('cta', '留言引導', '找到的人留言「找到了」！'), field('badge', '題目標籤', '眼力挑戰')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.bg);
    const m = 40 * u;
    const top = 130 * u;
    const ph = H - top - 260 * u;
    const pw = W - m * 2;
    photo(ctx, env, 0, m, top, pw, ph, { radius: 18 * u });
    badge(ctx, env);
    if (isA(env)) {
      const cx = m + (pw * (+val(env, 'x') || 50)) / 100;
      const cy = top + (ph * (+val(env, 'y') || 50)) / 100;
      const r = (Math.min(pw, ph) * (+val(env, 'r') || 10)) / 100;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.beginPath();
      ctx.rect(m, top, pw, ph);
      ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.strokeStyle = '#ff3b30';
      ctx.lineWidth = 10 * u;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (!env.showText) return;
    const t = isA(env) ? textOr(env, 'explain', '答案說明') : textOr(env, 'question', '題目');
    headline(ctx, env, t.text, m, top + ph + 24 * u, W - m * 2, 120 * u, { color: pal.ink, size: 52 * u, maxLines: 2, align: 'center' });
    bottomBar(ctx, env, isA(env) ? '你找到了嗎？' : val(env, 'cta'));
  },
};

const knowledge = {
  id: 'knowledge',
  name: '溫泉／旅行知識挑戰',
  slots: 1,
  variants: V,
  fields: [area('question', '題目（請使用你確認過的知識）', ''), area('options', '選項（每行一個，可留空）', ''), area('answer', '答案', ''), area('explain', '答案說明', ''), field('source', '資料來源（建議填寫）', ''), field('cta', '留言引導', '你知道答案嗎？留言告訴我！'), field('badge', '題目標籤', '知識挑戰')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    photo(ctx, env, 0, 0, 0, W, H);
    ctx.fillStyle = hexA(pal.ink, 0.72);
    ctx.fillRect(0, 0, W, H);
    badge(ctx, env);
    if (!env.showText) return;
    const m = 70 * u;
    let y = 170 * u;
    const light = { ...env.pal };
    if (isA(env)) {
      label(ctx, 'ANSWER', W / 2, y + 30 * u, { font: `700 ${30 * u}px ${FONTS.display}`, color: pal.accent, align: 'center', spacing: 8 });
      y += 70 * u;
      y += headline(ctx, env, textOr(env, 'answer', '答案').text, m, y, W - m * 2, 260 * u, { color: '#fff', size: 80 * u, maxLines: 3, align: 'center' }) + 40 * u;
      drawText(ctx, textOr(env, 'explain', '答案說明').text, m, y, W - m * 2, { font: font(env, 32 * u, 500, 'sans'), size: 32 * u, color: 'rgba(255,255,255,.85)', align: 'center', lineHeight: 1.6, maxLines: 8 });
    } else {
      y += headline(ctx, env, textOr(env, 'question', '輸入你確認過的知識題目').text, m, y, W - m * 2, 320 * u, { color: '#fff', size: 76 * u, maxLines: 4, align: 'center' }) + 50 * u;
      const opts = val(env, 'options').split(/\n/).map((s) => s.trim()).filter(Boolean).slice(0, 4);
      opts.forEach((o, i) => {
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        roundRectPath(ctx, m, y, W - m * 2, 90 * u, 45 * u);
        ctx.fill();
        label(ctx, `${'ABCD'[i]}.  ${o}`, m + 40 * u, y + 58 * u, { font: font(env, 34 * u, 600, 'sans'), color: '#fff' });
        y += 110 * u;
      });
    }
    if (env.showCaption && val(env, 'source')) label(ctx, `資料來源：${val(env, 'source')}`, W / 2, H - 120 * u, { font: font(env, 20 * u, 500, 'sans'), color: 'rgba(255,255,255,.6)', align: 'center' });
    bottomBar(ctx, env, isA(env) ? '你答對了嗎？' : val(env, 'cta'));
    void light;
  },
};

const thisOrThat = {
  id: 'thisorthat',
  name: '旅行二選一',
  slots: 2,
  variants: V,
  fields: [field('question', '題目', '如果只能選一個，你選哪個？'), field('a', 'A 選項', ''), field('b', 'B 選項', ''), field('pick', '我的選擇', 'A', { type: 'select', options: [['A', 'A'], ['B', 'B']] }), area('explain', '我的理由（答案圖）', ''), field('cta', '留言引導', '留言 A 或 B！'), field('badge', '題目標籤', '二選一')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.ink);
    const top = 220 * u;
    const bottom = 200 * u;
    const land = env.landscape;
    const half = land ? { w: W / 2, h: H - top - bottom } : { w: W, h: (H - top - bottom) / 2 };
    const pick = val(env, 'pick') || 'A';
    ['a', 'b'].forEach((k, i) => {
      const x = land ? i * half.w : 0;
      const y = land ? top : top + i * half.h;
      photo(ctx, env, i, x, y, half.w, half.h);
      if (isA(env) && k.toUpperCase() !== pick) {
        ctx.fillStyle = 'rgba(0,0,0,.6)';
        ctx.fillRect(x, y, half.w, half.h);
      }
      if (env.showText) {
        circleBadge(ctx, x + 70 * u, y + 70 * u, 44 * u, i ? pal.accent2 : pal.accent, k.toUpperCase(), '#fff', `800 ${44 * u}px ${FONTS.sans}`);
        const t = textOr(env, k, `選項 ${k.toUpperCase()}`);
        label(ctx, t.text, x + 130 * u, y + 86 * u, { font: font(env, 44 * u, 800), color: '#fff', shadow: 'rgba(0,0,0,.8)' });
      }
    });
    if (!land) {
      circleBadge(ctx, W / 2, top + half.h, 60 * u, pal.paper, 'VS', pal.ink, `900 ${42 * u}px ${FONTS.display}`);
    } else circleBadge(ctx, W / 2, top + half.h / 2, 60 * u, pal.paper, 'VS', pal.ink, `900 ${42 * u}px ${FONTS.display}`);
    badge(ctx, env);
    if (!env.showText) return;
    headline(ctx, env, textOr(env, 'question', '題目').text, 50 * u, 120 * u, W - 100 * u, 90 * u, { color: pal.paper, size: 52 * u, maxLines: 1, align: 'center' });
    if (isA(env)) drawText(ctx, `我選 ${pick}！` + (val(env, 'explain') ? ' ' + val(env, 'explain') : ''), 50 * u, H - bottom + 30 * u, W - 100 * u, { font: font(env, 34 * u, 700, 'sans'), size: 34 * u, color: pal.paper, align: 'center', maxLines: 2 });
    else drawText(ctx, val(env, 'cta'), 50 * u, H - bottom + 50 * u, W - 100 * u, { font: font(env, 36 * u, 700, 'sans'), size: 36 * u, color: pal.paper, align: 'center', maxLines: 1 });
  },
};

const trivia = {
  id: 'trivia',
  name: '旅行冷知識',
  slots: 1,
  variants: V,
  fields: [area('question', '題目（例如：你知道…嗎？）', ''), area('answer', '冷知識內容（請使用你確認過的資料）', ''), field('source', '資料來源（建議填寫）', ''), field('cta', '留言引導', '你知道嗎？留言 +1'), field('badge', '題目標籤', '冷知識')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.paper);
    const ph = H * 0.45;
    photo(ctx, env, 0, 0, 0, W, ph);
    badge(ctx, env);
    if (!env.showText) return;
    const m = 70 * u;
    label(ctx, isA(env) ? 'DID YOU KNOW' : '?', W / 2, ph + 90 * u, { font: `700 ${isA(env) ? 36 * u : 90 * u}px ${FONTS.display}`, color: pal.accent, align: 'center', spacing: 6 });
    const t = isA(env) ? textOr(env, 'answer', '冷知識內容') : textOr(env, 'question', '題目');
    headline(ctx, env, t.text, m, ph + 130 * u, W - m * 2, H - ph - 300 * u, { color: pal.ink, size: 60 * u, maxLines: 6, align: 'center', weight: 700, lh: 1.4 });
    if (env.showCaption && isA(env) && val(env, 'source')) label(ctx, `資料來源：${val(env, 'source')}`, W / 2, H - 120 * u, { font: font(env, 20 * u, 500, 'sans'), color: pal.muted, align: 'center' });
    bottomBar(ctx, env, isA(env) ? '學到了嗎？分享給旅伴！' : val(env, 'cta'));
  },
};

const ORDER = [2, 0, 1]; // 題目圖的名稱打亂順序（固定，方便核對）
const match = {
  id: 'match',
  name: '景點照片配對',
  slots: 3,
  variants: V,
  fields: [field('question', '題目', '把照片和地名配對起來！'), area('names', '照片 1-3 的正確地名（每行一個）', () => placeList().slice(0, 3).join('\n')), field('cta', '留言引導', '留言你的答案，例如 1B 2C 3A'), field('badge', '題目標籤', '配對挑戰')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.bg);
    badge(ctx, env);
    const names = val(env, 'names').split(/\n/).map((s) => s.trim());
    const m = 50 * u;
    let y = 130 * u;
    if (env.showText) y += headline(ctx, env, textOr(env, 'question', '題目').text, m, y, W - m * 2, 90 * u, { color: pal.ink, size: 52 * u, maxLines: 1, align: 'center' }) + 20 * u;
    const avail = H - y - 120 * u;
    const rh = avail / 3;
    for (let i = 0; i < 3; i++) {
      const ry = y + i * rh;
      const pw = Math.min(W * 0.45, rh * 1.4);
      photo(ctx, env, i, m, ry, pw, rh - 20 * u, { radius: 16 * u });
      circleBadge(ctx, m + 40 * u, ry + 40 * u, 28 * u, pal.accent, String(i + 1), '#fff', `800 ${28 * u}px ${FONTS.sans}`);
      if (!env.showText) continue;
      const nx = m + pw + 40 * u;
      if (isA(env)) {
        const letter = 'ABC'[ORDER.indexOf(i)];
        label(ctx, `${i + 1} → ${letter}  ${names[i] || ''}`, nx, ry + rh / 2, { font: font(env, 40 * u, 800), color: pal.accent2, baseline: 'middle' });
      } else {
        const ni = ORDER[i];
        label(ctx, `${'ABC'[i]}.  ${names[ni] || (env.preview ? `（地名 ${ni + 1}）` : '')}`, nx, ry + rh / 2, { font: font(env, 40 * u, 700), color: pal.ink, baseline: 'middle' });
      }
    }
    bottomBar(ctx, env, isA(env) ? '全部答對的請舉手 🙋' : val(env, 'cta'));
  },
};

export const quiz = {
  id: 'quiz',
  name: '旅行互動內容',
  en: 'Interactive Posts',
  desc: '猜地點、三選一、找細節、知識挑戰、二選一、冷知識、照片配對；每組輸出題目圖＋答案圖＋貼文＋留言問題。',
  icon: '🧩',
  templates: [guess, choice3, spot, knowledge, thisOrThat, trivia, match],
  build(newPage) {
    const ids = imageAssets().map((a) => a.id);
    return [newPage('quiz', 'guess', {}, ids.slice(0, 1)), newPage('quiz', 'choice3', {}, ids.slice(1, 2)), newPage('quiz', 'thisorthat', {}, ids.slice(2, 4)), newPage('quiz', 'match', {}, ids.slice(0, 3))];
  },
  addable: ['guess', 'choice3', 'spot', 'knowledge', 'thisorthat', 'trivia', 'match'],
};

void state;
