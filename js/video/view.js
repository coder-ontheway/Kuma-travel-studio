// 模組 8：旅行短影音製作（實驗功能）
import { state } from '../core/state.js';
import { h, toast, downloadBlob, progressBar, isAppleMobile, shareFile } from '../core/ui.js';
import { VideoEngine, VIDEO_RATIOS, recordVideo, pickMime, buildTimeline } from './engine.js';
import { formatBytes } from '../core/assets.js';

const cfg = {
  ratio: '9:16',
  layout: 'fit', // fit：照片完整顯示＋模糊背景；fill：滿版裁切
  duration: 15,
  transition: 'fade',
  textAnim: 'rise',
  introTitle: '',
  introSub: '',
  outroText: '下一站，見！',
  subtitles: true,
  musicVolume: 0.8,
  lowRes: /iPhone|Android/i.test(navigator.userAgent) || isAppleMobile(),
  clips: [],
};
let musicFile = null;
const seenAssets = new Set(); // 已經出現過的素材，用來判斷哪些是新上傳的

export function videoView(main) {
  const usable = state.assets.filter((a) => !a.error);
  if (!cfg.introTitle) cfg.introTitle = state.info.title || '';
  if (!cfg.introSub) cfg.introSub = [state.info.country, state.info.city].filter(Boolean).join(' · ');
  // 預設選取前 10 個素材
  cfg.clips = cfg.clips.filter((c) => usable.some((a) => a.id === c.assetId));
  const clipOf = (a) => ({ assetId: a.id, caption: a.caption || a.place || '', trimStart: 0 });
  if (!cfg.clips.length) {
    // 預設選取前 12 個素材（影片一定放進去）
    const vids = usable.filter((a) => a.kind === 'video');
    const pics = usable.filter((a) => a.kind !== 'video');
    const pick = new Set([...vids, ...pics].slice(0, 12).map((a) => a.id));
    cfg.clips = usable.filter((a) => pick.has(a.id)).map(clipOf);
  } else {
    // 之後才上傳的素材（例如影片）自動加到最後
    for (const a of usable) if (!seenAssets.has(a.id) && !cfg.clips.some((c) => c.assetId === a.id)) cfg.clips.push(clipOf(a));
  }
  usable.forEach((a) => seenAssets.add(a.id));

  const mime = pickMime();
  const canvas = h('canvas', { class: 'video-canvas', 'aria-label': '短影音預覽' });
  let engine = null;
  const info = h('p', { class: 'muted' });
  const out = h('div', { class: 'stack' }, ...(state.generatedVideos || []).slice().reverse().map(videoCard));

  const refreshInfo = () => {
    const tl = buildTimeline(cfg);
    const size = VIDEO_RATIOS[cfg.ratio];
    const s = cfg.lowRes ? 2 / 3 : 1;
    info.textContent = `${cfg.clips.length} 段素材・總長 ${tl.total.toFixed(1)} 秒・輸出 ${Math.round(size.w * s)}×${Math.round(size.h * s)}・格式：${mime ? (mime.startsWith('video/mp4') ? 'MP4' : 'WebM（此瀏覽器不支援直接輸出 MP4）') : '此瀏覽器無法錄製'}`;
  };

  const previewOnce = async () => {
    engine?.dispose();
    engine = new VideoEngine(canvas, cfg);
    await engine.preloadStart();
    engine.frame(0.8);
  };

  const play = async () => {
    engine?.dispose();
    engine = new VideoEngine(canvas, cfg);
    await engine.preloadStart();
    let audio = null;
    if (musicFile) {
      audio = new Audio(URL.createObjectURL(musicFile));
      audio.volume = cfg.musicVolume;
      audio.play().catch(() => {});
    }
    engine.play({ audio, onEnd: () => audio && (audio.pause(), URL.revokeObjectURL(audio.src)) });
    stopBtn.onclick = () => (engine.stop(), audio && audio.pause());
  };

  const exportVideo = async () => {
    if (!cfg.clips.length) return toast('請先選擇素材', 'warn');
    engine?.dispose();
    const pb = progressBar();
    out.prepend(pb.el);
    exportBtn.disabled = true;
    try {
      pb.set(0, '準備素材…（錄製期間請保持此分頁在前景）');
      const { blob, mime: m } = await recordVideo(canvas, cfg, { musicFile, onProgress: (p) => pb.set(p, `錄製中 ${Math.round(p * 100)}%`) });
      const ext = m.includes('mp4') ? 'mp4' : 'webm';
      const name = `KUMA_video_${cfg.ratio.replace(':', 'x')}_${Math.round(buildTimeline(cfg).total)}s.${ext}`;
      const url = URL.createObjectURL(blob);
      state.generatedVideos.push({ name, blob, url });
      pb.el.remove();
      const card = videoCard({ name, blob, url });
      out.prepend(card);
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast(isAppleMobile() ? '短影音已完成！按「儲存到相簿」即可存到照片 App，也會一併放入 ZIP' : '短影音已完成，也會一併放入 ZIP 素材包', 'ok', 6000);
    } catch (e) {
      pb.el.remove();
      toast(e.message || '錄製失敗', 'error', 8000);
    } finally {
      exportBtn.disabled = false;
    }
  };

  const clipList = h('ol', { class: 'clip-list' });
  const renderClips = () => {
    clipList.replaceChildren(
      ...cfg.clips.map((c, i) => {
        const a = usable.find((x) => x.id === c.assetId);
        return h(
          'li',
          { class: 'clip' },
          h('img', { src: a?.thumbUrl || '', alt: '' }),
          h('div', { class: 'clip-body' }, h('small', {}, `${i + 1}. ${a?.kind === 'video' ? '🎬 影片' : '🖼️ 照片'}`), h('input', { class: 'input input-sm', placeholder: '字幕', value: c.caption, oninput: (e) => (c.caption = e.target.value) }), a?.kind === 'video' ? h('label', { class: 'small' }, '從第 ', h('input', { class: 'input input-xs', type: 'number', min: 0, max: Math.floor(a.duration || 0), step: 0.5, value: c.trimStart, oninput: (e) => (c.trimStart = +e.target.value || 0) }), ' 秒開始') : null),
          h('div', { class: 'clip-tools' }, h('button', { class: 'icon-btn', 'aria-label': '上移', onclick: () => (i > 0 && ([cfg.clips[i - 1], cfg.clips[i]] = [cfg.clips[i], cfg.clips[i - 1]]), renderClips()) }, '↑'), h('button', { class: 'icon-btn', 'aria-label': '下移', onclick: () => (i < cfg.clips.length - 1 && ([cfg.clips[i + 1], cfg.clips[i]] = [cfg.clips[i], cfg.clips[i + 1]]), renderClips()) }, '↓'), h('button', { class: 'icon-btn danger', 'aria-label': '移除', onclick: () => (cfg.clips.splice(i, 1), renderClips()) }, '✕')),
        );
      }),
    );
    refreshInfo();
    renderPicker();
  };

  // 用縮圖點選加入素材（照片或影片都可以，同一個素材可以加入多次）
  const addGrid = h('div', { class: 'clip-picker' });
  const renderPicker = () =>
    addGrid.replaceChildren(
      ...usable.map((a, i) => {
        const n = cfg.clips.filter((c) => c.assetId === a.id).length;
        return h(
          'button',
          { class: `pick ${n ? 'picked' : ''}`, title: a.place || a.name, 'aria-label': `加入 ${a.kind === 'video' ? '影片' : '照片'} ${i + 1}`, onclick: () => (cfg.clips.push(clipOf(a)), renderClips()) },
          h('img', { src: a.thumbUrl || '', alt: '' }),
          a.kind === 'video' ? h('span', { class: 'pick-badge' }, `🎬 ${a.duration ? Math.round(a.duration) + 's' : ''}`) : null,
          n ? h('span', { class: 'pick-count' }, `×${n}`) : null,
        );
      }),
    );
  const addSel = h('div', {}, h('p', { class: 'small muted' }, '＋ 點縮圖加入素材（照片、影片都可以）'), addGrid);

  const sel = (key, opts, cast = (v) => v) => h('select', { class: 'input', onchange: (e) => ((cfg[key] = cast(e.target.value)), refreshInfo(), previewOnce()) }, opts.map(([v, l]) => h('option', { value: v, selected: String(cfg[key]) === String(v) }, l)));
  const stopBtn = h('button', { class: 'btn' }, '■ 停止');
  const exportBtn = h('button', { class: 'btn btn-primary', onclick: exportVideo, disabled: !mime }, mime ? '⏺ 錄製並輸出影片' : '此瀏覽器不支援錄製');
  const customDur = h('input', { class: 'input input-xs', type: 'number', min: 5, max: 180, value: cfg.duration, oninput: (e) => ((cfg.duration = Math.max(5, Math.min(180, +e.target.value || 15))), refreshInfo()) });

  main.append(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'MODULE 08・實驗功能'), h('h1', {}, '🎞️ 旅行短影音製作'), h('p', {}, '在瀏覽器中把照片與影片串接成短影音。錄製以即時方式進行（影片多長就需要錄多久），請保持分頁在前景。手機預設使用省電 720p。')),
    !usable.length ? h('div', { class: 'banner' }, '還沒有素材。', h('a', { href: '#/upload' }, '去上傳照片或影片 →')) : '',
    h(
      'div',
      { class: 'video-layout' },
      h('div', { class: 'card' }, h('h3', {}, '素材順序'), clipList, addSel),
      h('div', { class: 'video-stage' }, canvas, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: play }, '▶ 預覽播放'), stopBtn, exportBtn), info, out),
      h(
        'div',
        { class: 'card' },
        h('h3', {}, '影片設定'),
        h('label', { class: 'field' }, h('span', {}, '比例'), sel('ratio', Object.entries(VIDEO_RATIOS).map(([k, v]) => [k, v.name]))),
        h('label', { class: 'field' }, h('span', {}, '長度（秒）'), h('div', { class: 'row' }, ...[15, 30, 60].map((n) => h('button', { class: 'chip', onclick: () => ((cfg.duration = n), (customDur.value = n), refreshInfo()) }, `${n}s`)), customDur)),
        h('label', { class: 'field' }, h('span', {}, '照片顯示'), sel('layout', [['fit', '完整照片（不裁切，模糊背景）'], ['fill', '滿版（會裁掉邊緣）']])),
        h('label', { class: 'field' }, h('span', {}, '轉場'), sel('transition', [['fade', '淡入淡出＋緩慢推近'], ['slide', '左右滑動'], ['none', '無']])),
        h('label', { class: 'field' }, h('span', {}, '文字動畫'), sel('textAnim', [['rise', '淡入上升'], ['type', '打字機'], ['none', '無']])),
        h('label', { class: 'field' }, h('span', {}, '片頭標題'), h('input', { class: 'input', value: cfg.introTitle, oninput: (e) => ((cfg.introTitle = e.target.value), refreshInfo()) })),
        h('label', { class: 'field' }, h('span', {}, '片頭副標'), h('input', { class: 'input', value: cfg.introSub, oninput: (e) => (cfg.introSub = e.target.value) })),
        h('label', { class: 'field' }, h('span', {}, '片尾文字'), h('input', { class: 'input', value: cfg.outroText, oninput: (e) => ((cfg.outroText = e.target.value), refreshInfo()) })),
        h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: cfg.subtitles, onchange: (e) => (cfg.subtitles = e.target.checked) }), h('span', {}, '顯示字幕')),
        h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: cfg.lowRes, onchange: (e) => ((cfg.lowRes = e.target.checked), refreshInfo(), previewOnce()) }), h('span', {}, '省電模式（720p，手機建議開啟）')),
        h('label', { class: 'field' }, h('span', {}, '背景音樂（使用你有授權的音樂檔）'), h('input', { type: 'file', accept: 'audio/*', onchange: (e) => ((musicFile = e.target.files[0] || null), toast(musicFile ? `已選擇音樂：${musicFile.name}` : '已移除音樂', 'ok')) })),
        h('label', { class: 'range' }, h('span', {}, '音樂音量'), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: cfg.musicVolume, oninput: (e) => (cfg.musicVolume = +e.target.value) })),
        h('p', { class: 'note' }, '本工具不附帶音樂，以避免版權問題。影片原聲目前不會被保留（尚未實作）。'),
      ),
    ),
  );
  renderClips();
  if (cfg.clips.length) previewOnce();
  return () => engine?.dispose();
}

// 影片的儲存按鈕：iPhone／iPad 優先用分享面板（可「儲存影片」到照片 App），其他裝置直接下載
export function videoSaveButtons(v) {
  const canShare = (() => {
    try {
      return !!navigator.canShare?.({ files: [new File([v.blob], v.name, { type: v.blob.type })] });
    } catch {
      return false;
    }
  })();
  const download = () => {
    downloadBlob(v.blob, v.name);
    if (isAppleMobile()) toast('影片會存到「檔案」App 的「下載項目」。想存到照片 App，請改按「儲存到相簿」。', 'info', 7000);
  };
  const share = async () => {
    const ok = await shareFile(v.blob, v.name, v.name);
    if (!ok) download();
  };
  return h(
    'div',
    { class: 'row' },
    canShare ? h('button', { class: `btn ${isAppleMobile() ? 'btn-primary' : ''} btn-sm`, onclick: share }, isAppleMobile() ? '📲 儲存到相簿／分享' : '↗ 分享') : null,
    h('button', { class: `btn ${canShare && isAppleMobile() ? '' : 'btn-primary'} btn-sm`, onclick: download }, '⬇ 下載影片'),
  );
}

export function videoCard(v) {
  const ext = v.name.split('.').pop();
  return h(
    'div',
    { class: 'card' },
    h('video', { src: v.url, controls: true, playsInline: true, class: 'video-result' }),
    h('div', { class: 'row between' }, h('span', {}, `${v.name}（${formatBytes(v.blob.size)}）`), videoSaveButtons(v)),
    ext === 'webm' ? h('p', { class: 'note' }, '此瀏覽器只能輸出 WebM。建議改用 Safari 或新版 Chrome 以取得 MP4，或先轉檔成 MP4 再上傳 Facebook。') : null,
  );
}
