// 模組 1：旅行電子雜誌
import { paperTexture, parseRows, drawVertical } from '../core/canvas.js';
import { state, imageAssets, tripDateText, placeList } from '../core/state.js';
import { block, photo, fill, line, label, headline, scrim, val, textOr, font, drawText, field, area, FONTS } from './kit.js';

// 刊名：自動縮小到可用寬度內，避免被裁切
function masthead(ctx, env, x, y, size, color, align = 'left', maxW = env.W * 0.88) {
  const text = val(env, 'masthead') || 'KUMA TRAVEL';
  ctx.font = `700 ${size}px ${FONTS.display}`;
  const w = ctx.measureText(text).width * 1.06;
  const s = w > maxW ? (size * maxW) / w : size;
  label(ctx, text, x, y, { font: `700 ${s}px ${FONTS.display}`, color, align, spacing: s * 0.04 });
}

function folio(ctx, env, color) {
  if (!env.showCaption) return;
  const { W, H, u } = env;
  const left = [val(env, 'section') || '', env.date].filter(Boolean).join('  ·  ');
  label(ctx, left, 60 * u, H - 40 * u, { font: font(env, 20 * u, 500, 'sans'), color });
  label(ctx, val(env, 'masthead') || 'KUMA TRAVEL', W - 60 * u, H - 40 * u, { font: `600 ${20 * u}px ${FONTS.display}`, color, align: 'right', spacing: 3 });
}

const coverFields = () => [
  field('masthead', '刊名（英文）', 'KUMA TRAVEL'),
  field('title', '封面主標', () => state.info.title || [state.info.city, '旅行特輯'].filter(Boolean).join(' ') || ''),
  field('subtitle', '副標', () => [state.info.country, state.info.city].filter(Boolean).join(' · ')),
  area('lines', '封面標語（每行一則）', () => placeList().slice(0, 3).join('\n')),
  field('issue', '期數／日期', () => tripDateText()),
];

const cover = {
  id: 'cover-classic',
  name: '封面｜滿版經典',
  slots: 1,
  fields: coverFields(),
  render(ctx, env) {
    const { W, H, u, pal } = env;
    photo(ctx, env, 0, 0, 0, W, H);
    scrim(ctx, 0, 0, W, H * 0.32, 'top', 0.45);
    scrim(ctx, 0, H * 0.5, W, H * 0.5, 'bottom', 0.7);
    if (!env.showText) return;
    const mSize = Math.min(W * 0.14, 190 * u);
    masthead(ctx, env, W / 2, 40 * u + mSize * 0.85, mSize, '#fff', 'center');
    label(ctx, val(env, 'issue'), W / 2, 40 * u + mSize * 1.25, { font: font(env, 24 * u, 500, 'sans'), color: 'rgba(255,255,255,.9)', align: 'center', spacing: 4 });
    const bx = 64 * u, bw = W * (env.landscape ? 0.55 : 0.82);
    let y = H - 470 * u;
    const lines = textOr(env, 'lines', '封面標語一\n封面標語二');
    if (env.showCaption && lines.text) {
      fill(ctx, pal.accent, bx, y - 18 * u, 80 * u, 6 * u);
      drawText(ctx, lines.text, bx, y, bw, { font: font(env, 30 * u, 600, 'sans'), size: 30 * u, color: 'rgba(255,255,255,.92)', lineHeight: 1.45, maxLines: 3 });
    }
    y = H - 300 * u;
    const t = textOr(env, 'title', '封面主標');
    headline(ctx, env, t.text, bx, y, bw, 190 * u, { color: '#fff', size: 120 * u, maxLines: 2 });
    block(ctx, env, 'subtitle', bx, H - 92 * u, bw, { font: font(env, 30 * u, 500, 'sans'), size: 30 * u, color: 'rgba(255,255,255,.85)', maxLines: 1 });
  },
};

const coverSplit = {
  id: 'cover-split',
  name: '封面｜上圖下文',
  slots: 1,
  fields: coverFields(),
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.paper);
    const ph = env.landscape ? H : H * 0.64;
    const pw = env.landscape ? W * 0.56 : W;
    photo(ctx, env, 0, 0, 0, pw, ph);
    if (!env.showText) return;
    const x = env.landscape ? pw + 60 * u : 64 * u;
    const w = env.landscape ? W - pw - 120 * u : W - 128 * u;
    let y = env.landscape ? 90 * u : ph + 50 * u;
    masthead(ctx, env, x, y + 50 * u, 64 * u, pal.accent, 'left', w * 0.58);
    label(ctx, val(env, 'issue'), x + w, y + 46 * u, { font: font(env, 22 * u, 500, 'sans'), color: pal.muted, align: 'right' });
    y += 80 * u;
    line(ctx, x, y, x + w, y, pal.ink, 3 * u);
    y += 30 * u;
    y += headline(ctx, env, textOr(env, 'title', '封面主標').text, x, y, w, (env.landscape ? 330 : 230) * u, { color: pal.ink, size: 110 * u, maxLines: 3 }) + 16 * u;
    y += block(ctx, env, 'subtitle', x, y, w, { font: font(env, 30 * u, 600, 'sans'), size: 30 * u, color: pal.accent, maxLines: 1 }) + 10 * u;
    if (env.showCaption) block(ctx, env, 'lines', x, y, w, { font: font(env, 26 * u, 400, 'sans'), size: 26 * u, color: pal.muted, lineHeight: 1.5, maxLines: env.landscape ? 6 : 3 });
  },
};

const coverVertical = {
  id: 'cover-vertical',
  name: '封面｜和風直書',
  slots: 1,
  fields: coverFields(),
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.paper);
    const m = 56 * u;
    const pw = W - m * 2 - 150 * u;
    photo(ctx, env, 0, m, m, pw, H - m * 2 - 90 * u);
    if (!env.showText) return;
    const t = textOr(env, 'title', '直書主標');
    const tx = W - m - 70 * u;
    const avail = H - m * 2 - 160 * u;
    const chars = [...t.text].length || 1;
    const size = Math.min(110 * u, avail / (chars * 1.08));
    fill(ctx, pal.accent, tx - size * 0.62, m, size * 1.24, Math.min(avail + 40 * u, chars * size * 1.08 + 50 * u));
    drawVertical(ctx, t.text, tx, m + 25 * u, size, { font: `800 ${size}px ${FONTS[env.style.font]}`, color: '#fff', maxY: H - m - 90 * u });
    masthead(ctx, env, m, H - m - 18 * u, 54 * u, pal.ink);
    label(ctx, [val(env, 'subtitle'), val(env, 'issue')].filter(Boolean).join('  ｜  '), W - m, H - m - 22 * u, { font: font(env, 24 * u, 500, 'sans'), color: pal.muted, align: 'right' });
  },
};

const feature = {
  id: 'feature',
  name: '景點專題',
  slots: 2,
  fields: [
    field('section', '單元名稱', '景點專題'),
    field('title', '標題', () => placeList()[0] || ''),
    area('body', '內文', () => state.info.story || ''),
    field('caption', '照片說明', ''),
    field('masthead', '刊名', 'KUMA TRAVEL'),
  ],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.paper);
    const m = 60 * u;
    if (env.landscape) {
      photo(ctx, env, 0, 0, 0, W * 0.5, H);
      photo(ctx, env, 1, W * 0.5 + m, H - m - 300 * u, 360 * u, 300 * u * 0.9 );
      textCol(ctx, env, W * 0.5 + m, m, W * 0.5 - m * 2, H - 420 * u);
    } else {
      const ph = H * 0.5;
      photo(ctx, env, 0, 0, 0, W, ph);
      const sw = W * 0.34;
      photo(ctx, env, 1, W - m - sw, ph - sw * 0.35, sw, sw * 1.1);
      ctx.save();
      ctx.strokeStyle = pal.paper;
      ctx.lineWidth = 12 * u;
      ctx.strokeRect(W - m - sw, ph - sw * 0.35, sw, sw * 1.1);
      ctx.restore();
      textCol(ctx, env, m, ph + 40 * u, W - sw - m * 3, H - ph - 120 * u);
    }
    if (env.showCaption && val(env, 'caption')) {
      label(ctx, '▲ ' + val(env, 'caption'), m, env.landscape ? H - m : H * 0.5 - 20 * u, { font: font(env, 20 * u, 500, 'sans'), color: env.landscape ? pal.muted : '#fff', shadow: env.landscape ? null : 'rgba(0,0,0,.6)' });
    }
    folio(ctx, env, pal.muted);
  },
};

function textCol(ctx, env, x, y, w, h) {
  const { u, pal } = env;
  if (!env.showText) return;
  const limit = y + h;
  label(ctx, (val(env, 'section') || '').toUpperCase(), x, y + 24 * u, { font: font(env, 24 * u, 700, 'sans'), color: pal.accent, spacing: 4 });
  y += 50 * u;
  y += headline(ctx, env, textOr(env, 'title', '標題').text, x, y, w, 170 * u, { color: pal.ink, size: 84 * u, maxLines: 2 }) + 20 * u;
  fill(ctx, pal.ink, x, y, 60 * u, 4 * u);
  y += 30 * u;
  const lines = Math.max(2, Math.floor((limit - y) / (29 * u * 1.75)));
  block(ctx, env, 'body', x, y, w, { font: font(env, 29 * u, 400), size: 29 * u, color: pal.ink, lineHeight: 1.75, maxLines: Math.min(lines, 20), hint: '在編輯面板輸入這個景點的故事、亮點或心得。' });
}

const gallery = {
  id: 'gallery',
  name: '住宿／美食專題',
  slots: 3,
  fields: [
    field('section', '單元名稱', '美食專題'),
    field('title', '標題', ''),
    area('items', '項目（每行：名稱｜說明）', ''),
    field('masthead', '刊名', 'KUMA TRAVEL'),
  ],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.bg);
    const m = 60 * u;
    let y = m;
    if (env.showText) {
      label(ctx, (val(env, 'section') || '').toUpperCase(), m, y + 26 * u, { font: font(env, 24 * u, 700, 'sans'), color: pal.accent, spacing: 4 });
      y += 44 * u;
      y += headline(ctx, env, textOr(env, 'title', '標題').text, m, y, W - m * 2, 130 * u, { color: pal.ink, size: 80 * u, maxLines: 1 }) + 26 * u;
    }
    const rows = parseRows(val(env, 'items'), 2);
    const gh = env.landscape ? H - y - 200 * u : (H - y) * 0.6;
    const gap = 16 * u;
    const cw = (W - m * 2 - gap * 2) / 3;
    for (let i = 0; i < 3; i++) {
      const x = m + i * (cw + gap);
      photo(ctx, env, i, x, y, cw, gh, { radius: 6 * u });
      if (env.showText) {
        ctx.save();
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.arc(x + 34 * u, y + 34 * u, 22 * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        label(ctx, String(i + 1), x + 34 * u, y + 43 * u, { font: `700 ${24 * u}px ${FONTS.display}`, color: '#fff', align: 'center' });
      }
    }
    y += gh + 34 * u;
    if (!env.showText) return;
    const tw = env.landscape ? cw : W - m * 2;
    for (let i = 0; i < 3; i++) {
      const r = rows[i] || (env.preview ? [`項目 ${i + 1}`, '（每行輸入：名稱｜說明）'] : null);
      if (!r) continue;
      if (env.landscape) {
        const x = m + i * (cw + gap);
        label(ctx, `${r[0]}`, x, y + 30 * u, { font: font(env, 32 * u, 700), color: pal.ink });
        drawText(ctx, r[1], x, y + 46 * u, tw, { font: font(env, 24 * u, 400, 'sans'), size: 24 * u, color: pal.muted, maxLines: 2 });
      } else {
        label(ctx, `${i + 1}  ${r[0]}`, m, y + 30 * u, { font: font(env, 34 * u, 700), color: pal.ink });
        y += 44 * u;
        y += drawText(ctx, r[1], m + 42 * u, y, tw - 42 * u, { font: font(env, 26 * u, 400, 'sans'), size: 26 * u, color: pal.muted, maxLines: 2 }) + 18 * u;
      }
    }
    folio(ctx, env, pal.muted);
  },
};

const itinerary = {
  id: 'itinerary',
  name: '交通及行程',
  slots: 1,
  fields: [
    field('section', '單元名稱', '交通與行程'),
    field('title', '標題', '我們的行程'),
    area('rows', '行程（每行：時間｜內容）', ''),
    field('masthead', '刊名', 'KUMA TRAVEL'),
  ],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.paper);
    const m = 60 * u;
    const ph = env.landscape ? H : H * 0.3;
    const pw = env.landscape ? W * 0.38 : W;
    photo(ctx, env, 0, 0, 0, pw, ph);
    if (!env.showText) return;
    const x = env.landscape ? pw + m : m;
    const w = env.landscape ? W - pw - m * 2 : W - m * 2;
    let y = env.landscape ? m : ph + 46 * u;
    label(ctx, (val(env, 'section') || '').toUpperCase(), x, y + 24 * u, { font: font(env, 24 * u, 700, 'sans'), color: pal.accent, spacing: 4 });
    y += 40 * u;
    y += headline(ctx, env, textOr(env, 'title', '標題').text, x, y, w, 110 * u, { color: pal.ink, size: 70 * u, maxLines: 1 }) + 30 * u;
    let rows = parseRows(val(env, 'rows'), 2);
    if (!rows.length && env.preview) rows = [['時間', '每行輸入：時間｜內容'], ['10:00', '例：搭乘電車前往景點（請改成你的實際行程）']];
    const avail = H - y - 90 * u;
    const rowH = Math.min(110 * u, avail / Math.max(rows.length, 1));
    const size = Math.max(20 * u, Math.min(30 * u, rowH * 0.36));
    line(ctx, x + 14 * u, y, x + 14 * u, y + rowH * rows.length - rowH * 0.5, pal.accent, 3 * u);
    rows.slice(0, 14).forEach((r, i) => {
      const ry = y + i * rowH;
      ctx.beginPath();
      ctx.arc(x + 14 * u, ry + size * 0.6, 10 * u, 0, Math.PI * 2);
      ctx.fillStyle = pal.paper;
      ctx.fill();
      ctx.lineWidth = 4 * u;
      ctx.strokeStyle = pal.accent;
      ctx.stroke();
      label(ctx, r[0], x + 46 * u, ry + size, { font: `700 ${size}px ${FONTS.sans}`, color: pal.accent });
      drawText(ctx, r[1], x + 46 * u + size * 4.2, ry, w - 46 * u - size * 4.2, { font: font(env, size, 500, 'sans'), size, color: pal.ink, maxLines: Math.max(1, Math.floor(rowH / (size * 1.5))) });
    });
    folio(ctx, env, pal.muted);
  },
};

const essay = {
  id: 'essay',
  name: '旅行心得',
  slots: 1,
  fields: [
    field('section', '單元名稱', '旅行心得'),
    area('quote', '引言（大字）', ''),
    area('body', '心得內文', () => state.info.story || ''),
    field('author', '署名', ''),
    field('masthead', '刊名', 'KUMA TRAVEL'),
  ],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    paperTexture(ctx, W, H, pal.bg);
    const m = 70 * u;
    const pw = env.landscape ? W * 0.36 : W * 0.42;
    const ph = env.landscape ? H - m * 2 : pw * 1.3;
    photo(ctx, env, 0, W - m - pw, m, pw, ph);
    if (!env.showText) return;
    const qw = env.landscape ? W - pw - m * 3 : W - pw - m * 3;
    label(ctx, '“', m - 10 * u, m + 150 * u, { font: `700 ${220 * u}px ${FONTS.display}`, color: pal.accent });
    let y = m + 150 * u;
    y += headline(ctx, env, textOr(env, 'quote', '一句代表這趟旅行的話').text, m, y, qw, ph - 150 * u, { color: pal.ink, size: 64 * u, weight: 700, lh: 1.35, maxLines: 5 });
    y = Math.max(y, m + ph) + 50 * u;
    if (!env.landscape) {
      const lines = Math.floor((H - y - 140 * u) / (30 * u * 1.8));
      y += block(ctx, env, 'body', m, y, W - m * 2, { font: font(env, 30 * u, 400), size: 30 * u, color: pal.ink, lineHeight: 1.8, maxLines: Math.max(2, lines), hint: '在編輯面板輸入旅行心得。' });
    }
    if (val(env, 'author')) label(ctx, '— ' + val(env, 'author'), W - m, H - 90 * u, { font: font(env, 28 * u, 600), color: pal.muted, align: 'right' });
    folio(ctx, env, pal.muted);
  },
};

const ending = {
  id: 'ending',
  name: '結尾頁',
  slots: 1,
  fields: [field('title', '結尾大字', 'SEE YOU NEXT TRIP'), field('message', '結尾短句', '下一站，想去哪裡？'), field('masthead', '刊名', 'KUMA TRAVEL')],
  render(ctx, env) {
    const { W, H, u, pal } = env;
    photo(ctx, env, 0, 0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.fillRect(0, 0, W, H);
    if (!env.showText) return;
    const t = textOr(env, 'title', '結尾大字').text;
    const size = Math.min(130 * u, (W * 0.85) / Math.max(6, t.length * 0.62));
    drawText(ctx, t, W * 0.08, H * 0.4, W * 0.84, { font: `700 ${size}px ${FONTS.display}`, size, color: '#fff', align: 'center', lineHeight: 1.1, maxLines: 3 });
    fill(ctx, pal.accent, W / 2 - 50 * u, H * 0.4 - 50 * u, 100 * u, 6 * u);
    block(ctx, env, 'message', W * 0.1, H * 0.66, W * 0.8, { font: font(env, 40 * u, 600), size: 40 * u, color: '#fff', align: 'center', maxLines: 2 });
    masthead(ctx, env, W / 2, H - 80 * u, 40 * u, 'rgba(255,255,255,.85)', 'center');
  },
};

export const magazine = {
  id: 'magazine',
  name: '旅行電子雜誌',
  en: 'Travel Magazine',
  desc: '封面、主題頁、景點、住宿、美食、行程、心得到結尾頁，國際旅遊雜誌編排。',
  icon: '📖',
  templates: [cover, coverSplit, coverVertical, feature, gallery, itinerary, essay, ending],
  // 自動產生一整本雜誌
  build(newPage) {
    const ids = imageAssets().map((a) => a.id);
    const pick = (n, off) => Array.from({ length: n }, (_, i) => ids[(off + i) % Math.max(ids.length, 1)]).filter(Boolean);
    const places = placeList();
    return [
      newPage('magazine', 'cover-classic', {}, pick(1, 0)),
      newPage('magazine', 'feature', { section: '旅行主題', title: state.info.title || '' }, pick(2, 1)),
      newPage('magazine', 'feature', { section: '景點專題', title: places[0] || '', body: '' }, pick(2, 3)),
      newPage('magazine', 'gallery', { section: '住宿介紹', title: '' }, pick(3, 5)),
      newPage('magazine', 'gallery', { section: '美食專題', title: '' }, pick(3, 8)),
      newPage('magazine', 'itinerary', {}, pick(1, 11)),
      newPage('magazine', 'essay', {}, pick(1, 12)),
      newPage('magazine', 'ending', {}, pick(1, 13)),
    ];
  },
  addable: ['feature', 'gallery', 'itinerary', 'essay', 'cover-split', 'cover-vertical', 'ending'],
};

