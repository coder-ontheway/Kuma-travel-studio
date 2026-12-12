// 非 AI 影像濾鏡：在瀏覽器以像素運算模擬藝術風格。
// 這些不是 AI 生成作品，介面與成品上都會標示。

import { mulberry32 } from './canvas.js';

function data(c) {
  const ctx = c.getContext('2d', { willReadFrequently: true });
  return [ctx, ctx.getImageData(0, 0, c.width, c.height)];
}

export function adjust(c, { sat = 1, bright = 0, contrast = 1, warm = 0 } = {}) {
  const [ctx, d] = data(c);
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    let r = p[i], g = p[i + 1], b = p[i + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = l + (r - l) * sat;
    g = l + (g - l) * sat;
    b = l + (b - l) * sat;
    r = (r - 128) * contrast + 128 + bright + warm;
    g = (g - 128) * contrast + 128 + bright;
    b = (b - 128) * contrast + 128 + bright - warm;
    p[i] = r;
    p[i + 1] = g;
    p[i + 2] = b;
  }
  ctx.putImageData(d, 0, 0);
}

export function posterize(c, levels = 6) {
  const [ctx, d] = data(c);
  const p = d.data;
  const step = 255 / (levels - 1);
  for (let i = 0; i < p.length; i += 4) {
    p[i] = Math.round(p[i] / step) * step;
    p[i + 1] = Math.round(p[i + 1] / step) * step;
    p[i + 2] = Math.round(p[i + 2] / step) * step;
  }
  ctx.putImageData(d, 0, 0);
}

// 以明度對應到指定色票（復古海報常用的有限色印刷感）
export function gradientMap(c, colors) {
  const [ctx, d] = data(c);
  const p = d.data;
  const rgb = colors.map((h) => {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  });
  const k = rgb.length;
  for (let i = 0; i < p.length; i += 4) {
    const l = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255;
    const idx = Math.min(k - 1, Math.floor(l * k));
    const [r, g, b] = rgb[idx];
    p[i] = r;
    p[i + 1] = g;
    p[i + 2] = b;
  }
  ctx.putImageData(d, 0, 0);
}

// Sobel 邊緣線（動畫、繪本線稿感）
export function edges(c, { threshold = 60, color = [30, 25, 20], alpha = 0.9 } = {}) {
  const [ctx, d] = data(c);
  const { width: w, height: h } = c;
  const p = d.data;
  const gray = new Float32Array(w * h);
  for (let i = 0, j = 0; i < p.length; i += 4, j++) gray[j] = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
  const out = new Uint8ClampedArray(p);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = -gray[i - w - 1] - 2 * gray[i - 1] - gray[i + w - 1] + gray[i - w + 1] + 2 * gray[i + 1] + gray[i + w + 1];
      const gy = -gray[i - w - 1] - 2 * gray[i - w] - gray[i - w + 1] + gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1];
      const mag = Math.sqrt(gx * gx + gy * gy);
      if (mag > threshold) {
        const a = Math.min(1, ((mag - threshold) / threshold) * alpha);
        const o = i * 4;
        out[o] = out[o] * (1 - a) + color[0] * a;
        out[o + 1] = out[o + 1] * (1 - a) + color[1] * a;
        out[o + 2] = out[o + 2] * (1 - a) + color[2] * a;
      }
    }
  }
  d.data.set(out);
  ctx.putImageData(d, 0, 0);
}

export function softBlur(c, factor = 6) {
  const s = document.createElement('canvas');
  s.width = Math.max(1, Math.round(c.width / factor));
  s.height = Math.max(1, Math.round(c.height / factor));
  s.getContext('2d').drawImage(c, 0, 0, s.width, s.height);
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(s, 0, 0, c.width, c.height);
  ctx.restore();
  s.width = s.height = 0;
}

// 油畫筆觸：從原圖取色，畫出大量短筆觸
export function brushStrokes(c, { count, size = 10, seed = 5 } = {}) {
  const src = document.createElement('canvas');
  src.width = c.width;
  src.height = c.height;
  src.getContext('2d').drawImage(c, 0, 0);
  const sd = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  const ctx = c.getContext('2d');
  const rnd = mulberry32(seed);
  const n = count || Math.round((c.width * c.height) / (size * size) * 1.6);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = rnd() * c.width;
    const y = rnd() * c.height;
    const o = (Math.floor(y) * c.width + Math.floor(x)) * 4;
    ctx.strokeStyle = `rgba(${sd[o]},${sd[o + 1]},${sd[o + 2]},0.85)`;
    ctx.lineWidth = size * (0.6 + rnd() * 0.8);
    const a = rnd() * Math.PI;
    const len = size * (1 + rnd() * 1.6);
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * len, y - Math.sin(a) * len);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
  src.width = src.height = 0;
}

export function halftone(c, dot = 8, color = 'rgba(0,0,0,.18)') {
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.fillStyle = color;
  for (let y = 0; y < c.height; y += dot) {
    for (let x = (y / dot) % 2 ? dot / 2 : 0; x < c.width; x += dot) {
      ctx.beginPath();
      ctx.arc(x, y, dot * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function vignette(c, color = 'rgba(0,0,0,.45)', inner = 0.5) {
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * inner * 0.5, c.width / 2, c.height / 2, Math.max(c.width, c.height) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
}

export function paperGrain(c, seed = 9, amount = 22) {
  const [ctx, d] = data(c);
  const p = d.data;
  const rnd = mulberry32(seed);
  for (let i = 0; i < p.length; i += 4) {
    const n = (rnd() - 0.5) * amount;
    p[i] += n;
    p[i + 1] += n;
    p[i + 2] += n;
  }
  ctx.putImageData(d, 0, 0);
}
