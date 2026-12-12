// 畫布繪圖共用工具：照片裁切填滿、中文斷行、文字排版。
// 所有中文字都由瀏覽器字型排版產生，不依賴 AI 繪製文字。

export const FONTS = {
  sans: '"Noto Sans TC","PingFang TC","Hiragino Sans TC","Microsoft JhengHei","Heiti TC","Noto Sans CJK TC","WenQuanYi Zen Hei",sans-serif',
  serif: '"Noto Serif TC","Songti TC","PMingLiU","MingLiU","Noto Serif CJK TC","AR PL UMing TW",serif',
  rounded: '"Yuanti TC","jf open 粉圓","Arial Rounded MT Bold","PingFang TC","Microsoft JhengHei","Noto Sans TC","WenQuanYi Zen Hei",sans-serif',
  display: '"Didot","Bodoni 72","Bodoni MT","Playfair Display","Times New Roman",Georgia,serif',
  mono: '"SF Mono","Menlo","Consolas","Courier New",monospace',
};

export const FONT_CHOICES = [
  { id: 'serif', name: '明體（雜誌感）' },
  { id: 'sans', name: '黑體（俐落）' },
  { id: 'rounded', name: '圓體（可愛）' },
];

export function font(env, size, weight = 400, family) {
  const fam = FONTS[family || env.style.font] || FONTS.sans;
  return `${weight} ${Math.round(size)}px ${fam}`;
}

// 依照片裁切設定（zoom / ox / oy / rot）把照片填滿到矩形內
export function drawPhoto(ctx, img, x, y, w, h, slot = {}, opts = {}) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, opts.radius || 0);
  ctx.clip();
  if (!img) {
    drawPlaceholder(ctx, x, y, w, h, opts.placeholder);
    ctx.restore();
    return;
  }
  const rot = (((slot.rot || 0) % 360) + 360) % 360;
  const swap = rot === 90 || rot === 270;
  const iw = swap ? img.height : img.width;
  const ih = swap ? img.width : img.height;
  const zoom = Math.max(1, slot.zoom || 1);
  const scale = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * scale;
  const dh = ih * scale;
  // ox / oy 介於 -1 ~ 1：照片在可移動範圍內的位置
  const maxX = (dw - w) / 2;
  const maxY = (dh - h) / 2;
  const cx = x + w / 2 - (slot.ox || 0) * maxX;
  const cy = y + h / 2 - (slot.oy || 0) * maxY;
  ctx.translate(cx, cy);
  ctx.rotate((rot * Math.PI) / 180);
  const rw = swap ? dh : dw;
  const rh = swap ? dw : dh;
  ctx.drawImage(img, -rw / 2, -rh / 2, rw, rh);
  ctx.restore();
}

export function drawPlaceholder(ctx, x, y, w, h, label = '選擇照片') {
  ctx.save();
  ctx.fillStyle = '#d9d2c5';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,.08)';
  ctx.lineWidth = 2;
  for (let i = -h; i < w; i += 28) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.font = `500 ${Math.max(14, Math.min(w, h) / 12)}px ${FONTS.sans}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2);
  ctx.restore();
}

export function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (!r) {
    ctx.rect(x, y, w, h);
    return;
  }
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const NO_LINE_START = '，。、！？；：」』）】》〉,.!?;:)]}…—～%';
const NO_LINE_END = '「『（【《〈([{';
const isCJK = (ch) => /[⺀-鿿豈-﫿＀-￯　-〿]/.test(ch);

// 中英混排斷行：中文逐字斷行，英文單字不拆開，並處理行首行尾禁則
export function wrapText(ctx, text, maxWidth) {
  const out = [];
  const paragraphs = String(text ?? '').split(/\r?\n/);
  for (const para of paragraphs) {
    if (para === '') {
      out.push('');
      continue;
    }
    const tokens = para.match(/[A-Za-z0-9@#'’\-_.\/:%&]+|\s+|./gu) || [];
    let line = '';
    for (const tok of tokens) {
      const test = line + tok;
      if (ctx.measureText(test).width <= maxWidth || line === '') {
        if (ctx.measureText(test).width > maxWidth && line === '' && tok.length > 1 && !isCJK(tok)) {
          // 單字比行寬還長：強制逐字切
          let part = '';
          for (const c of tok) {
            if (ctx.measureText(part + c).width > maxWidth && part) {
              out.push(part);
              part = c;
            } else part += c;
          }
          line = part;
        } else line = test;
        continue;
      }
      if (/^\s+$/.test(tok)) {
        out.push(line);
        line = '';
        continue;
      }
      // 行首禁則：標點不可放行首，把前一行最後一個字帶下來
      if (NO_LINE_START.includes(tok[0]) && line.length > 1) {
        const last = [...line].pop();
        out.push([...line].slice(0, -1).join(''));
        line = last + tok;
        continue;
      }
      // 行尾禁則：開括號不可放行尾
      const lastCh = [...line].pop();
      if (NO_LINE_END.includes(lastCh) && line.length > 1) {
        out.push([...line].slice(0, -1).join(''));
        line = lastCh + tok;
        continue;
      }
      out.push(line.replace(/\s+$/, ''));
      line = tok.replace(/^\s+/, '');
    }
    out.push(line);
  }
  return out;
}

// 在區塊內繪製多行文字，回傳實際使用高度
export function drawText(ctx, text, x, y, maxWidth, o = {}) {
  const size = o.size || 32;
  const lh = o.lineHeight || 1.5;
  ctx.save();
  ctx.font = o.font || `${o.weight || 400} ${size}px ${FONTS.sans}`;
  ctx.fillStyle = o.color || '#111';
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = 'top';
  if (o.letterSpacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${o.letterSpacing}px`;
  let lines = wrapText(ctx, text, maxWidth);
  if (o.maxLines && lines.length > o.maxLines) {
    lines = lines.slice(0, o.maxLines);
    let last = lines[lines.length - 1];
    while (last && ctx.measureText(last + '…').width > maxWidth) last = [...last].slice(0, -1).join('');
    lines[lines.length - 1] = last + '…';
  }
  const ax = o.align === 'center' ? x + maxWidth / 2 : o.align === 'right' ? x + maxWidth : x;
  if (o.shadow) {
    ctx.shadowColor = o.shadow;
    ctx.shadowBlur = size * 0.4;
  }
  lines.forEach((ln, i) => ctx.fillText(ln, ax, y + i * size * lh));
  ctx.restore();
  return lines.length * size * lh;
}

// 依可用寬高自動縮小字級
export function fitText(ctx, text, maxWidth, maxHeight, o = {}) {
  let size = o.size || 80;
  const min = o.min || 18;
  const fam = o.family || FONTS.sans;
  const weight = o.weight || 700;
  const lh = o.lineHeight || 1.25;
  while (size > min) {
    ctx.font = `${weight} ${size}px ${fam}`;
    const lines = wrapText(ctx, text, maxWidth);
    if (lines.length * size * lh <= maxHeight && (!o.maxLines || lines.length <= o.maxLines)) break;
    size -= 2;
  }
  return size;
}

// 直書文字（雜誌封面常用）
export function drawVertical(ctx, text, x, y, size, o = {}) {
  ctx.save();
  ctx.font = o.font || `700 ${size}px ${FONTS.serif}`;
  ctx.fillStyle = o.color || '#111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  let cy = y;
  for (const ch of String(text || '')) {
    if (ch === '\n') continue;
    const rotate = /[ー—～…\-()（）「」『』]/.test(ch);
    if (rotate) {
      ctx.save();
      ctx.translate(x, cy + size / 2);
      ctx.rotate(Math.PI / 2);
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    } else if (/[，。、]/.test(ch)) {
      ctx.fillText(ch, x + size * 0.55, cy - size * 0.45);
    } else ctx.fillText(ch, x, cy);
    cy += size * (o.spacing || 1.08);
    if (o.maxY && cy > o.maxY) break;
  }
  ctx.restore();
  return cy - y;
}

export function linearShade(ctx, x, y, w, h, from, to, vertical = true) {
  const g = vertical ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

export function paperTexture(ctx, w, h, color, seed = 7, amount = 0.035) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  const rnd = mulberry32(seed);
  ctx.save();
  for (let i = 0; i < (w * h) / 900; i++) {
    ctx.fillStyle = rnd() > 0.5 ? `rgba(0,0,0,${amount * rnd()})` : `rgba(255,255,255,${amount * 2 * rnd()})`;
    ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
  }
  ctx.restore();
}

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 解析「A|B|C」一行一筆的使用者資料
export function parseRows(text, cols = 2) {
  return String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const parts = l.split(/[|｜]/).map((s) => s.trim());
      while (parts.length < cols) parts.push('');
      return parts;
    });
}

export function circleBadge(ctx, cx, cy, r, fill, text, color, f) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = color;
  ctx.font = f;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
  ctx.restore();
}

export function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
