// 短影音引擎（實驗功能）：Canvas 繪製 + MediaRecorder 即時錄製
// 限制：錄製時間等於影片長度（60 秒影片需錄 60 秒）；輸出格式依瀏覽器支援
// （Safari／新版 Chrome 可直接輸出 MP4，其他瀏覽器輸出 WebM）。

import { getWorkImage } from '../core/assets.js';
import { assetById } from '../core/state.js';
import { drawPhoto, drawText, FONTS } from '../core/canvas.js';

export const VIDEO_RATIOS = {
  '9:16': { w: 1080, h: 1920, name: '9:16 直式' },
  '1:1': { w: 1080, h: 1080, name: '1:1 正方形' },
  '16:9': { w: 1920, h: 1080, name: '16:9 橫式' },
};

// withAudio=false 時不指定音訊編碼：Safari 在沒有音軌卻指定 mp4a 時可能錄出空檔
export function pickMime(withAudio = false) {
  if (typeof MediaRecorder === 'undefined') return null;
  const cands = withAudio
    ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return cands.find((m) => MediaRecorder.isTypeSupported(m)) || null;
}

const isSafari = () => /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);

// 「完整照片」版面：照片完整顯示（不裁切），背景是同一張照片的模糊放大版
function blurredCover(ctx, src, W, H, cheap = false) {
  const sw = src.videoWidth || src.width;
  const sh = src.videoHeight || src.height;
  if (!sw || !sh) return;
  ctx.save();
  if (!cheap && typeof ctx.filter === 'string') {
    // 支援 Canvas filter 的瀏覽器：直接高斯模糊
    const k = Math.max(W / sw, H / sh) * 1.12;
    ctx.filter = `blur(${Math.round(Math.min(W, H) * 0.035)}px)`;
    ctx.drawImage(src, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k);
    ctx.filter = 'none';
  } else {
    // 不支援時：縮小再分段放大，得到柔和的模糊
    const a = blurredCover.a || (blurredCover.a = document.createElement('canvas'));
    const b = blurredCover.b || (blurredCover.b = document.createElement('canvas'));
    a.width = 24;
    a.height = Math.max(1, Math.round((24 * H) / W));
    b.width = 96;
    b.height = Math.max(1, Math.round((96 * H) / W));
    const ac = a.getContext('2d');
    const k = Math.max(a.width / sw, a.height / sh);
    ac.drawImage(src, (a.width - sw * k) / 2, (a.height - sh * k) / 2, sw * k, sh * k);
    const bc = b.getContext('2d');
    bc.imageSmoothingEnabled = true;
    bc.drawImage(a, 0, 0, b.width, b.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(b, -W * 0.05, -H * 0.05, W * 1.1, H * 1.1);
  }
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// 完整照片的位置（保留下方字幕區，字幕不會蓋到照片）
export function fitBox(W, H, u, captionBand) {
  const m = Math.round(Math.min(W, H) * 0.045);
  return { x: m, y: m, w: W - m * 2, h: H - m * 2 - captionBand };
}

function drawContain(ctx, src, box, u) {
  const sw = src.videoWidth || src.width;
  const sh = src.videoHeight || src.height;
  if (!sw || !sh) return;
  const k = Math.min(box.w / sw, box.h / sh);
  const w = sw * k;
  const h = sh * k;
  const x = box.x + (box.w - w) / 2;
  const y = box.y + (box.h - h) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.3)';
  ctx.shadowBlur = 24 * u;
  ctx.shadowOffsetY = 6 * u;
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.drawImage(src, x, y, w, h);
}

export function buildTimeline(cfg) {
  const segs = [];
  const total = cfg.duration;
  const intro = cfg.introTitle ? Math.min(2.5, total * 0.15) : 0;
  const outro = cfg.outroText ? Math.min(2.5, total * 0.15) : 0;
  const clips = cfg.clips.length ? cfg.clips : [];
  const each = clips.length ? Math.max(0.8, (total - intro - outro) / clips.length) : 0;
  let t = 0;
  if (intro) segs.push({ kind: 'intro', start: t, dur: intro }), (t += intro);
  for (const c of clips) {
    segs.push({ kind: 'clip', clip: c, start: t, dur: each });
    t += each;
  }
  if (outro) segs.push({ kind: 'outro', start: t, dur: outro }), (t += outro);
  return { segs, total: t };
}

export class VideoEngine {
  constructor(canvas, cfg) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cfg = cfg;
    const size = VIDEO_RATIOS[cfg.ratio] || VIDEO_RATIOS['9:16'];
    const s = cfg.lowRes ? 2 / 3 : 1;
    canvas.width = Math.round(size.w * s);
    canvas.height = Math.round(size.h * s);
    this.W = canvas.width;
    this.H = canvas.height;
    this.u = Math.min(this.W, this.H) / 1080;
    this.tl = buildTimeline(cfg);
    this.prep = new Map(); // seg index -> canvas or video element
    this.running = false;
  }

  // 有字幕時在照片下方保留字幕區
  captionBand(seg) {
    if (this.cfg.layout === 'fill' || seg.kind !== 'clip' || !this.cfg.subtitles || !seg.clip.caption) return 0;
    return Math.round(150 * this.u);
  }

  async prepare(i) {
    const seg = this.tl.segs[i];
    if (!seg || this.prep.has(i)) return;
    this.prep.set(i, null);
    const id = seg.kind === 'clip' ? seg.clip.assetId : seg.kind === 'intro' ? this.cfg.clips[0]?.assetId : this.cfg.clips[this.cfg.clips.length - 1]?.assetId;
    const a = id ? assetById(id) : null;
    if (!a) return;
    if (seg.kind === 'clip' && a.kind === 'video') {
      const v = document.createElement('video');
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('muted', '');
      v.preload = 'auto';
      v.src = a.url;
      await new Promise((res) => {
        v.onloadeddata = res;
        v.onerror = res;
        setTimeout(res, 5000);
      });
      v.currentTime = seg.clip.trimStart || 0;
      this.prep.set(i, { video: v, asset: a });
      return;
    }
    const img = await getWorkImage(id);
    if (!img) return;
    if (this.cfg.layout !== 'fill') {
      // 完整照片：先合成「模糊背景＋完整照片」；片頭片尾只用模糊背景，不讓標題壓在照片上
      const c = document.createElement('canvas');
      c.width = this.W;
      c.height = this.H;
      const cx = c.getContext('2d');
      blurredCover(cx, img, this.W, this.H);
      if (seg.kind === 'clip') drawContain(cx, img, fitBox(this.W, this.H, this.u, this.captionBand(seg)), this.u);
      this.prep.set(i, { canvas: c, fit: true });
      return;
    }
    // 複製成輸出尺寸（略大於畫面，供 Ken Burns 推近效果），避免快取釋放
    const c = document.createElement('canvas');
    c.width = Math.round(this.W * 1.12);
    c.height = Math.round(this.H * 1.12);
    drawPhoto(c.getContext('2d'), img, 0, 0, c.width, c.height, {});
    this.prep.set(i, { canvas: c });
  }

  release(i) {
    const p = this.prep.get(i);
    if (p?.canvas) p.canvas.width = p.canvas.height = 0;
    if (p?.video) {
      p.video.pause();
      p.video.removeAttribute('src');
      p.video.load();
    }
    this.prep.delete(i);
  }

  async preloadStart() {
    await this.prepare(0);
    await this.prepare(1);
    await this.prepare(2);
  }

  segAt(t) {
    const s = this.tl.segs;
    for (let i = s.length - 1; i >= 0; i--) if (t >= s[i].start) return i;
    return 0;
  }

  drawSeg(i, t, alpha = 1, dx = 0) {
    const { ctx, W, H, cfg, u } = this;
    const seg = this.tl.segs[i];
    if (!seg) return;
    const lt = Math.max(0, t - seg.start);
    const p = this.prep.get(i);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(dx, 0);
    if (p?.video) {
      const v = p.video;
      if (v.paused && !this.paused) {
        v.currentTime = (seg.clip.trimStart || 0) + lt;
        v.play().catch(() => {});
      }
      if (cfg.layout !== 'fill' && v.videoWidth) {
        blurredCover(ctx, v, W, H, true); // 影片每一格都要畫，用較省效能的模糊
        drawContain(ctx, v, fitBox(W, H, u, this.captionBand(seg)), u);
      } else drawPhoto(ctx, v.videoWidth ? v : null, 0, 0, W, H, {});
    } else if (p?.fit) {
      // 完整照片：整張畫面非常緩慢地推近 3%，照片四周仍保留邊界，不會被裁到
      const k = cfg.transition === 'none' ? 0 : lt / seg.dur;
      const z = 1 + 0.03 * k;
      ctx.drawImage(p.canvas, (W - W * z) / 2, (H - H * z) / 2, W * z, H * z);
    } else if (p?.canvas) {
      const k = cfg.transition === 'none' ? 0 : lt / seg.dur; // Ken Burns 緩慢推近
      const z = 1 + 0.1 * k;
      const cw = p.canvas.width / 1.12;
      const ch = p.canvas.height / 1.12;
      const sw = cw / z;
      const sh = ch / z;
      ctx.drawImage(p.canvas, (p.canvas.width - sw) / 2, (p.canvas.height - sh) / 2, sw, sh, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, W, H);
    }
    if (seg.kind === 'intro' || seg.kind === 'outro') {
      ctx.fillStyle = cfg.layout === 'fill' ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.35)';
      ctx.fillRect(0, 0, W, H);
      const text = seg.kind === 'intro' ? cfg.introTitle : cfg.outroText;
      const sub = seg.kind === 'intro' ? cfg.introSub : '';
      const a = this.anim(lt);
      ctx.globalAlpha = alpha * a.alpha;
      drawText(ctx, this.typed(text, lt), W * 0.08, H * 0.42 + a.dy, W * 0.84, { font: `800 ${84 * u}px ${FONTS.sans}`, size: 84 * u, color: '#fff', align: 'center', lineHeight: 1.2, maxLines: 3, shadow: 'rgba(0,0,0,.6)' });
      if (sub) drawText(ctx, sub, W * 0.1, H * 0.42 + 200 * u + a.dy, W * 0.8, { font: `500 ${38 * u}px ${FONTS.sans}`, size: 38 * u, color: 'rgba(255,255,255,.88)', align: 'center', maxLines: 2 });
    } else if (cfg.subtitles && seg.clip.caption) {
      const a = this.anim(lt);
      ctx.globalAlpha = alpha * a.alpha;
      const size = 46 * u;
      ctx.font = `700 ${size}px ${FONTS.sans}`;
      const text = this.typed(seg.clip.caption, lt);
      const band = this.captionBand(seg);
      const y = band ? H - Math.round(Math.min(W, H) * 0.045) - band + 30 * u + a.dy : H - (cfg.ratio === '16:9' ? 120 : 300) * u + a.dy;
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      const tw = Math.min(W * 0.86, ctx.measureText(seg.clip.caption).width + 60 * u);
      ctx.fillRect((W - tw) / 2, y - 18 * u, tw, size * 1.6 + 10 * u);
      drawText(ctx, text, W * 0.08, y, W * 0.84, { font: `700 ${size}px ${FONTS.sans}`, size, color: '#fff', align: 'center', maxLines: 2 });
    }
    ctx.restore();
  }

  anim(lt) {
    if (this.cfg.textAnim === 'none') return { alpha: 1, dy: 0 };
    const k = Math.min(1, lt / 0.6);
    return { alpha: k, dy: this.cfg.textAnim === 'rise' ? (1 - k) * 40 * this.u : 0 };
  }

  typed(text, lt) {
    if (this.cfg.textAnim !== 'type') return text;
    const n = Math.floor(lt * 14);
    return [...text].slice(0, n).join('');
  }

  frame(t) {
    const { ctx, W, H, cfg } = this;
    const i = this.segAt(t);
    const seg = this.tl.segs[i];
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const trans = cfg.transition === 'none' ? 0 : 0.6;
    const lt = t - seg.start;
    if (i > 0 && lt < trans) {
      const k = lt / trans;
      if (cfg.transition === 'slide') {
        this.drawSeg(i - 1, t, 1, -k * W);
        this.drawSeg(i, t, 1, (1 - k) * W);
      } else {
        this.drawSeg(i - 1, t, 1);
        this.drawSeg(i, t, k);
      }
    } else this.drawSeg(i, t);
    // 預先準備下一段、釋放舊段落
    this.prepare(i + 1);
    this.prepare(i + 2);
    for (const k of [...this.prep.keys()]) if (k < i - 1) this.release(k);
    // 結尾淡出
    const end = this.tl.total;
    if (end - t < 0.6) {
      ctx.fillStyle = `rgba(0,0,0,${1 - (end - t) / 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  play({ onTick, onEnd, audio } = {}) {
    this.running = true;
    this.paused = false;
    const t0 = performance.now();
    const loop = () => {
      if (!this.running) return;
      const t = (performance.now() - t0) / 1000;
      if (t >= this.tl.total) {
        this.frame(this.tl.total - 0.001);
        this.stop();
        onEnd?.();
        return;
      }
      if (audio && this.tl.total - t < 1.5) audio.volume = Math.max(0, ((this.tl.total - t) / 1.5) * (this.cfg.musicVolume ?? 0.8));
      this.frame(t);
      onTick?.(t / this.tl.total, t);
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  stop() {
    this.running = false;
    this.paused = true;
    cancelAnimationFrame(this.raf);
    for (const p of this.prep.values()) p?.video?.pause();
  }

  dispose() {
    this.stop();
    for (const k of [...this.prep.keys()]) this.release(k);
  }
}

// 錄製：回傳 { blob, mime }
export async function recordVideo(canvas, cfg, { onProgress, musicFile } = {}) {
  const mime = pickMime(!!musicFile);
  if (!mime) throw new Error('這個瀏覽器不支援影片錄製（MediaRecorder）。請改用電腦版 Chrome、Edge 或 Safari 14.1 以上。');
  if (!canvas.captureStream) throw new Error('這個瀏覽器不支援畫布錄影（captureStream）。');
  const engine = new VideoEngine(canvas, cfg);
  await engine.preloadStart();
  const stream = canvas.captureStream(30);
  let audio = null;
  let actx = null;
  if (musicFile) {
    audio = new Audio(URL.createObjectURL(musicFile));
    audio.volume = cfg.musicVolume ?? 0.8;
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      const src = actx.createMediaElementSource(audio);
      const dest = actx.createMediaStreamDestination();
      src.connect(dest);
      src.connect(actx.destination);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch (e) {
      console.warn('audio mix failed', e);
    }
  }
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: cfg.lowRes ? 4_000_000 : 8_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
  const done = new Promise((res, rej) => {
    rec.onstop = res;
    rec.onerror = (e) => rej(e.error || new Error('錄製失敗'));
  });
  // Safari 用分段（timeslice）錄製時，部分版本會產生無法播放或空白的 MP4，所以一次錄完
  if (isSafari()) rec.start();
  else rec.start(1000);
  if (audio) audio.play().catch(() => {});
  await new Promise((res) => engine.play({ onTick: (p) => onProgress?.(p), onEnd: res, audio }));
  await new Promise((r) => setTimeout(r, 200));
  rec.stop();
  await done;
  engine.dispose();
  stream.getTracks().forEach((t) => t.stop());
  if (audio) {
    audio.pause();
    URL.revokeObjectURL(audio.src);
  }
  actx?.close();
  const type = mime.split(';')[0];
  const blob = new Blob(chunks, { type });
  if (!blob.size) throw new Error('錄製結果是空的影片。請保持此分頁在前景、不要切換 App 或鎖定螢幕，再試一次；也可以改用「省電 720p」。');
  return { blob, mime: type };
}
