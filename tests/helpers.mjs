// 測試工具：在瀏覽器內產生測試用 JPG/PNG（不需要外部圖片）
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const TMP = 'tests/.tmp';

export async function makeImages(page, n, { w = 1600, h = 1200, prefix = 'photo', type = 'jpeg', noise = false } = {}) {
  mkdirSync(TMP, { recursive: true });
  const files = [];
  for (let i = 0; i < n; i++) {
    const name = `${prefix}_${String(i + 1).padStart(3, '0')}.${type === 'png' ? 'png' : 'jpg'}`;
    const path = join(TMP, name);
    if (!existsSync(path)) {
      const b64 = await page.evaluate(
        ({ i, w, h, type, noise }) => {
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const x = c.getContext('2d');
          const hue = (i * 47) % 360;
          const g = x.createLinearGradient(0, 0, w, h);
          g.addColorStop(0, `hsl(${hue},60%,55%)`);
          g.addColorStop(1, `hsl(${(hue + 80) % 360},55%,30%)`);
          x.fillStyle = g;
          x.fillRect(0, 0, w, h);
          x.fillStyle = 'rgba(255,255,255,.85)';
          x.beginPath();
          x.arc(w * 0.7, h * 0.3, Math.min(w, h) * 0.12, 0, Math.PI * 2);
          x.fill();
          x.fillStyle = `hsl(${(hue + 180) % 360},40%,25%)`;
          x.beginPath();
          x.moveTo(0, h);
          x.lineTo(w * 0.35, h * 0.45);
          x.lineTo(w * 0.6, h * 0.75);
          x.lineTo(w * 0.8, h * 0.5);
          x.lineTo(w, h);
          x.fill();
          x.fillStyle = '#fff';
          x.font = `bold ${Math.round(h / 8)}px sans-serif`;
          x.fillText(`#${i + 1}`, w * 0.05, h * 0.18);
          if (noise) {
            // 加入細節雜訊，讓檔案大小接近真實手機照片（約 3–5 MB）
            const nw = Math.round(w / 2), nh = Math.round(h / 2);
            const nc = document.createElement('canvas');
            nc.width = nw;
            nc.height = nh;
            const nx = nc.getContext('2d');
            const d = nx.createImageData(nw, nh);
            for (let k = 0; k < d.data.length; k += 4) { const v = Math.random() * 255; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 70; }
            nx.putImageData(d, 0, 0);
            x.imageSmoothingEnabled = false;
            x.drawImage(nc, 0, 0, w, h);
          }
          return c.toDataURL(`image/${type}`, 0.9).split(',')[1];
        },
        { i, w, h, type, noise },
      );
      writeFileSync(path, Buffer.from(b64, 'base64'));
    }
    files.push(path);
  }
  return files;
}

export function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}
