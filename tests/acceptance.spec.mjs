// 驗收測試（桌面）：A. 沒有 AI Key　B. 沒有 Claude　C. 沒有資料庫　D. 只用靜態網站
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import JSZip from 'jszip';
import { makeImages, collectErrors } from './helpers.mjs';
import { imageSize } from './imgsize.mjs';

test.describe.configure({ mode: 'serial' });

let page;
let errors;
const external = [];

const S = (fn, arg) => page.evaluate(fn, arg);
const appState = () => S(async () => { const { state } = await import('/js/core/state.js'); return { assets: state.assets.map((a) => ({ id: a.id, name: a.name, kind: a.kind, error: a.error || null })), works: Object.fromEntries(Object.entries(state.works).map(([k, w]) => [k, w.pages.length])), copy: !!state.copy }; });

async function download(trigger) {
  const [dl] = await Promise.all([page.waitForEvent('download'), trigger()]);
  const path = await dl.path();
  return { name: dl.suggestedFilename(), buf: readFileSync(path), path };
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  errors = collectErrors(page);
  // 封鎖所有外部網路，證明網站完全不依賴 CDN、AI、資料庫
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (['localhost', '127.0.0.1'].includes(u.hostname) || u.protocol === 'blob:' || u.protocol === 'data:') return route.continue();
    external.push(u.href);
    return route.abort();
  });
});

test('01 開啟網站：首頁、八大模組、無錯誤、無外部請求', async () => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('把旅行照片');
  await expect(page.locator('.module-card')).toHaveCount(8);
  for (const t of ['開始新創作', '上傳旅行素材', '創意製作中心', '成品下載說明']) await expect(page.getByText(t, { exact: false }).first()).toBeVisible();
  await expect(page.locator('.fb-card')).toBeVisible();
  await expect(page.getByRole('button', { name: '清除本次所有素材' })).toBeVisible();
  const ai = await S(() => localStorage.getItem('kuma.ai.config'));
  expect(ai).toBeNull();
  expect(external).toEqual([]);
});

test('02 批次上傳照片（JPG/PNG）＋HEIC 無法解碼時顯示轉換提示', async () => {
  await page.goto('/#/upload');
  const jpgs = await makeImages(page, 10, { w: 2400, h: 1600 });
  const pngs = await makeImages(page, 2, { w: 1200, h: 1500, prefix: 'png', type: 'png' });
  const fakeHeic = { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: Buffer.from('not-a-real-heic-file') };
  await page.setInputFiles('#file-input', [...jpgs, ...pngs]);
  await expect(page.locator('.asset')).toHaveCount(12, { timeout: 60_000 });
  await page.setInputFiles('#file-input', [fakeHeic]);
  await expect(page.locator('.asset')).toHaveCount(13);
  await expect(page.locator('.asset-error').last()).toContainText('HEIC');
  const st = await appState();
  expect(st.assets.filter((a) => !a.error).length).toBe(12);
  // 移除 HEIC 測試檔
  await page.locator('.asset').last().getByRole('button', { name: '刪除素材' }).click();
  await expect(page.locator('.asset')).toHaveCount(12);
  // 旅行資訊（中文）
  await page.fill('[data-key=title]', '冬天的北海道');
  await page.fill('[data-key=country]', '日本');
  await page.fill('[data-key=city]', '札幌');
  await page.fill('[data-key=dateFrom]', '2026-01-10');
  await page.fill('[data-key=dateTo]', '2026-01-15');
  await page.fill('[data-key=places]', '小樽運河、白色戀人公園、二條市場、定山溪溫泉');
  await page.fill('[data-key=story]', '第一次在零下十度散步，雪踩起來咯吱咯吱響。');
});

test('03 影片上傳及預覽', async () => {
  // 在瀏覽器內錄一段 2 秒測試影片（MP4 或 WebM，依瀏覽器支援）
  const vid = await S(async () => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 360;
    const x = c.getContext('2d');
    const mime = ['video/mp4', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: mime });
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.start(200);
    const t0 = performance.now();
    await new Promise((res) => {
      const draw = () => {
        const t = performance.now() - t0;
        x.fillStyle = `hsl(${t / 10},70%,50%)`;
        x.fillRect(0, 0, 640, 360);
        x.fillStyle = '#fff';
        x.font = '48px sans-serif';
        x.fillText('測試影片 ' + (t / 1000).toFixed(1), 40, 200);
        t < 2000 ? requestAnimationFrame(draw) : res();
      };
      draw();
    });
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    const blob = new Blob(chunks, { type: mime });
    const b64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
    return { b64, mime };
  });
  const ext = vid.mime.includes('mp4') ? 'mp4' : 'webm';
  await page.setInputFiles('#file-input', [{ name: `clip.${ext}`, mimeType: vid.mime, buffer: Buffer.from(vid.b64, 'base64') }]);
  await expect(page.locator('.asset')).toHaveCount(13, { timeout: 30_000 });
  const card = page.locator('.asset').last();
  await expect(card.locator('.asset-badge')).toContainText('▶');
  await expect(card.locator('img')).toBeVisible();
  await card.locator('.asset-thumb').click();
  const v = page.locator('.modal video');
  await expect(v).toBeVisible();
  await expect.poll(() => v.evaluate((el) => el.readyState)).toBeGreaterThanOrEqual(2);
  await page.getByRole('button', { name: '關閉' }).click();
  test.info().annotations.push({ type: 'video-format', description: ext });
});

test('04 拖曳排序、按鈕排序、替換、刪除素材', async () => {
  const before = (await appState()).assets.map((a) => a.name);
  await page.locator('.asset').nth(0).dragTo(page.locator('.asset').nth(3));
  let after = (await appState()).assets.map((a) => a.name);
  expect(after).not.toEqual(before);
  expect(after.indexOf(before[0])).toBe(3);
  // 按鈕排序（觸控裝置用）
  const n1 = after[1];
  await page.locator('.asset').nth(1).getByRole('button', { name: '往前移' }).click();
  after = (await appState()).assets.map((a) => a.name);
  expect(after[0]).toBe(n1);
  // 替換
  const [rep] = await makeImages(page, 1, { prefix: 'replace' });
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.asset').nth(2).getByRole('button', { name: '替換素材' }).click()]);
  await chooser.setFiles(rep);
  await expect.poll(async () => (await appState()).assets[2].name).toBe('replace_001.jpg');
  // 刪除
  await page.locator('.asset').nth(2).getByRole('button', { name: '刪除素材' }).click();
  await expect(page.locator('.asset')).toHaveCount(12);
});

const previewHash = () => page.locator('.preview-canvas').evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) >>> 0; return h; });
const waitPreview = async () => { await page.waitForTimeout(400); await expect(page.locator('.preview-status')).not.toContainText('更新預覽'); };

test('05 製作電子雜誌：8 種頁面、修改文字、編輯照片（縮放／位移／旋轉）', async () => {
  await page.goto('/#/editor/magazine');
  await expect(page.locator('.page-item')).toHaveCount(8);
  await waitPreview();
  const h0 = await previewHash();
  const title = page.locator('.panel .field', { hasText: '封面主標' }).locator('input');
  await expect(title).toHaveValue('冬天的北海道');
  await title.fill('雪國五日｜北海道');
  await waitPreview();
  const h1 = await previewHash();
  expect(h1).not.toBe(h0);
  const zoom = page.locator('.slot-ctrl input[type=range]').first();
  await zoom.fill('2');
  await waitPreview();
  const h2 = await previewHash();
  expect(h2).not.toBe(h1);
  await page.getByRole('button', { name: '⟳ 旋轉 90°' }).click();
  await waitPreview();
  expect(await previewHash()).not.toBe(h2);
  // 更換照片
  await page.locator('.slot .btn', { hasText: '更換' }).first().click();
  await page.locator('.modal .pick').nth(5).click();
  await waitPreview();
  // 新增／複製／排序／刪除頁面
  await page.locator('.editor-actions select').selectOption('essay');
  await expect(page.locator('.page-item')).toHaveCount(9);
  await page.locator('.page-item.on').getByRole('button', { name: '複製此頁' }).click();
  await expect(page.locator('.page-item')).toHaveCount(10);
  await page.locator('.page-item.on').getByRole('button', { name: '刪除此頁' }).click();
  await page.getByRole('button', { name: '刪除', exact: true }).click();
  await expect(page.locator('.page-item')).toHaveCount(9);
});

async function downloadPage(fmt) {
  const r = await download(() => page.getByRole('button', { name: `⬇ 本頁 ${fmt.toUpperCase()}` }).click());
  return { ...r, size: imageSize(r.buf) };
}

test('06 圖片輸出解析度：JPG／PNG 四種 FB 尺寸', async () => {
  await page.goto('/#/editor/magazine');
  await waitPreview();
  const sizes = {};
  for (const [ratio, w, h] of [['4:5', 1080, 1350], ['1:1', 1080, 1080], ['9:16', 1080, 1920], ['16:9', 1920, 1080]]) {
    await S(async (r) => { const { state, emit } = await import('/js/core/state.js'); state.style.ratio = r; emit('style'); }, ratio);
    const jpg = await downloadPage('jpg');
    expect(jpg.size).toEqual({ type: 'jpg', w, h });
    sizes[ratio] = `${jpg.size.w}x${jpg.size.h} (${Math.round(jpg.buf.length / 1024)} KB)`;
  }
  await S(async () => { const { state, emit } = await import('/js/core/state.js'); state.style.ratio = '4:5'; emit('style'); });
  const png = await downloadPage('png');
  expect(png.size).toEqual({ type: 'png', w: 1080, h: 1350 });
  test.info().annotations.push({ type: 'sizes', description: JSON.stringify(sizes) });
});

for (const [mod, minPages, label] of [['miniature', 3, '3D 微縮'], ['infographic', 5, '資訊圖'], ['storyboard', 4, '分鏡'], ['collectible', 6, '收藏卡'], ['artcard', 2, '藝術明信片（非 AI）'], ['quiz', 4, '互動內容']]) {
  test(`07 製作${label}：自動產生、切換版型、下載`, async () => {
    await page.goto(`/#/editor/${mod}`);
    await expect(page.locator('.page-item').first()).toBeVisible();
    expect(await page.locator('.page-item').count()).toBeGreaterThanOrEqual(minPages);
    await waitPreview();
    // 每種版型都切換一次並確認可渲染
    const opts = await page.locator('.panel select').first().locator('option').evaluateAll((os) => os.map((o) => o.value));
    for (const v of opts) {
      await page.locator('.panel select').first().selectOption(v);
      await waitPreview();
      await expect(page.locator('.preview-status')).not.toContainText('⚠');
    }
    const r = await download(() => page.getByRole('button', { name: '⬇ 本頁 JPG' }).click());
    expect(imageSize(r.buf)?.type).toBe('jpg');
    if (mod === 'quiz') {
      // 互動內容：題目圖＋答案圖兩張
      await expect(page.locator('.variant-bar .chip')).toHaveCount(2);
    }
    if (mod === 'artcard') {
      await expect(page.locator('.ai-box')).toContainText('AI 尚未設定');
    }
  });
}

test('08 中文文字顯示：字型可正常繪製（非豆腐字）且斷行禁則正確', async () => {
  const r = await S(async () => {
    const { wrapText, FONTS } = await import('/js/core/canvas.js');
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 100;
    const x = c.getContext('2d');
    x.font = `40px ${FONTS.sans}`;
    const draw = (t) => { x.clearRect(0, 0, 400, 100); x.fillText(t, 0, 60); return Array.from(x.getImageData(0, 0, 400, 100).data).join(','); };
    const tofu = draw('\u{10FFFD}');
    const chars = '旅行雜誌溫泉繁體字測試';
    const bad = [...chars].filter((ch) => draw(ch) === tofu);
    x.font = `30px ${FONTS.sans}`;
    const lines = wrapText(x, '今天去了小樽運河，看到很美的夜景。「好想再來！」', 150);
    return { bad, lines, startsWithPunct: lines.some((l) => /^[，。、！？」』]/.test(l)) };
  });
  expect(r.bad).toEqual([]);
  expect(r.startsWithPunct).toBe(false);
  test.info().annotations.push({ type: 'wrap', description: r.lines.join(' / ') });
});

test('09 FB 文案中心：版本挑選、編輯、複製、TXT 下載', async () => {
  await page.goto('/#/copy/magazine');
  await expect(page.locator('.variant')).toHaveCount(3);
  await page.locator('.variant').nth(1).click();
  const hook = page.locator('textarea[data-part=hook]');
  await hook.fill('先說結論：雪國的夜晚太美了。');
  await expect(page.locator('.copy-preview .fb-text')).toContainText('先說結論：雪國的夜晚太美了。');
  await expect(page.locator('textarea[data-part=hashtags]')).toHaveValue(/#小樽運河/);
  // 不可出現捏造的價格或營業時間
  const all = await page.locator('.copy-preview .fb-text').innerText();
  expect(all).not.toMatch(/營業時間|NT\$|¥|円/);
  await page.getByRole('button', { name: '🔄 換一批版本' }).click();
  await expect(page.getByRole('button', { name: '✨ AI 文案（尚未設定）' })).toBeDisabled();
  const r = await download(() => page.getByRole('button', { name: '⬇ 下載 TXT' }).click());
  const txt = r.buf.toString('utf8');
  expect(txt).toContain('先說結論：雪國的夜晚太美了。');
  expect(txt).toContain('【Hashtag】');
});

test('10 ZIP 打包下載與完整性檢查', async () => {
  await page.goto('/#/export');
  await expect(page.locator('.check')).toHaveCount(7);
  const r = await download(() => page.locator('#zip-btn').click());
  expect(r.name).toMatch(/^KUMA_travel_pack_\d{8}\.zip$/);
  // 1) 系統 unzip 完整性測試
  const t = execFileSync('unzip', ['-t', r.path]).toString();
  expect(t).toContain('No errors detected');
  // 2) 逐檔解析
  const zip = await JSZip.loadAsync(r.buf);
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
  const imgs = names.filter((n) => /\.(jpg|png)$/.test(n));
  for (const n of imgs) {
    const s = imageSize(Buffer.from(await zip.file(n).async('uint8array')));
    expect(s, n).not.toBeNull();
    expect(Math.min(s.w, s.h), n).toBeGreaterThanOrEqual(1080);
  }
  expect(names.some((n) => n.endsWith('文案/FB貼文文案.txt'))).toBe(true);
  expect(names.some((n) => n.endsWith('素材說明.txt'))).toBe(true);
  expect(names.some((n) => n.includes('/影片/原始_clip.'))).toBe(true);
  const readme = await zip.file(names.find((n) => n.endsWith('素材說明.txt'))).async('string');
  expect(readme).toContain('KUMA AI 旅行創作工廠');
  const st = await appState();
  const expected = await S(async () => { const { state } = await import('/js/core/state.js'); const { variantsOf } = await import('/js/core/export.js'); return Object.values(state.works).reduce((s, w) => s + w.pages.reduce((a, p) => a + variantsOf(p).length, 0), 0); });
  expect(imgs.length).toBe(expected);
  test.info().annotations.push({ type: 'zip', description: `${names.length} files, ${imgs.length} images, ${Math.round(r.buf.length / 1024 / 1024 * 10) / 10} MB, modules ${JSON.stringify(st.works)}` });
});

test('11 記憶體不足時的錯誤處理（模擬 toBlob 失敗與畫布建立失敗）', async () => {
  await page.goto('/#/editor/magazine');
  await waitPreview();
  await S(() => { window.__origToBlob = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (cb) { cb(null); }; });
  await page.getByRole('button', { name: '⬇ 本頁 JPG' }).click();
  await expect(page.locator('.toast-error').last()).toContainText('記憶體不足');
  await S(() => { HTMLCanvasElement.prototype.toBlob = window.__origToBlob; window.__origGetContext = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return this.width > 1900 || this.height > 1900 ? null : window.__origGetContext.call(this, t, o); }; });
  await S(async () => { const { state, emit } = await import('/js/core/state.js'); state.style.ratio = '9:16'; emit('style'); });
  await page.getByRole('button', { name: '⬇ 本頁 JPG' }).click();
  await expect(page.locator('.toast-error').last()).toContainText('記憶體不足');
  await S(async () => { HTMLCanvasElement.prototype.getContext = window.__origGetContext; const { state, emit } = await import('/js/core/state.js'); state.style.ratio = '4:5'; emit('style'); });
  // 網站仍可繼續使用
  const r = await download(() => page.getByRole('button', { name: '⬇ 本頁 JPG' }).click());
  expect(imageSize(r.buf)).toEqual({ type: 'jpg', w: 1080, h: 1350 });
});

test('12 AI 未設定時不影響基本功能；設定（模擬）代理後可用並先徵求同意', async () => {
  await page.goto('/#/settings');
  await expect(page.locator('#ai-status')).toContainText('未設定');
  // 模擬一個 AI 代理伺服器（測試用，非真實供應商）
  await page.route('https://mock-ai.test/**', async (route) => {
    const u = new URL(route.request().url());
    const json = (o) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(o) });
    if (u.pathname === '/v1/health') return json({ ok: true, provider: 'MockAI', capabilities: { text: true, image: true, video: false } });
    if (u.pathname === '/v1/text') return json({ provider: 'MockAI', text: JSON.stringify({ title: 'AI 標題', hook: 'AI 開場', short: 'AI 短文', story: '', features: '', question: 'AI 問題？', hashtags: '#AI' }) });
    if (u.pathname === '/v1/image') {
      const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#39c'; x.fillRect(0, 0, 512, 512); return c.toDataURL('image/png').split(',')[1]; });
      return json({ provider: 'MockAI', image: png, mime: 'image/png' });
    }
    return route.fulfill({ status: 404 });
  });
  await page.fill('#ai-endpoint', 'https://mock-ai.test');
  await page.getByRole('button', { name: '儲存並測試連線' }).click();
  await expect(page.locator('#ai-status')).toContainText('連線成功');
  const saved = await S(() => localStorage.getItem('kuma.ai.config'));
  expect(saved).not.toMatch(/key|sk-/i);
  // AI 文案
  await page.goto('/#/copy/magazine');
  await page.getByRole('button', { name: '✨ AI 產生文案' }).click();
  await expect(page.locator('.modal')).toContainText('不會傳送任何照片');
  await page.getByRole('button', { name: '同意並傳送' }).click();
  await expect(page.locator('.variant').last()).toContainText('AI 版本（MockAI）');
  // AI 圖片
  await page.goto('/#/editor/artcard');
  await waitPreview();
  await page.getByRole('button', { name: 'AI 重新繪製這張' }).click();
  await expect(page.locator('.modal')).toContainText('縮小至 1024px');
  await page.getByRole('button', { name: '同意並傳送' }).click();
  await expect(page.locator('.slot .tag')).toContainText('AI 生成');
  // 清除設定，回到免 AI 模式
  await page.goto('/#/settings');
  await page.getByRole('button', { name: '移除 AI 設定' }).click();
  expect(await S(() => localStorage.getItem('kuma.ai.config'))).toBeNull();
});

test('13 短影音（實驗）：3 張照片錄製 5 秒 720p 影片', async () => {
  await page.goto('/#/video');
  await S(async () => {});
  // 預設「完整照片」：照片不裁切、字幕不蓋照片
  await expect(page.locator('.field', { hasText: '照片顯示' }).locator('select')).toHaveValue('fit');
  // 只保留 3 段、長度 5 秒、省電模式
  while ((await page.locator('.clip').count()) > 3) await page.locator('.clip').last().getByRole('button', { name: '移除' }).click();
  await page.locator('.video-layout input[type=number]').first().fill('5');
  const low = page.locator('.switch', { hasText: '省電模式' }).locator('input');
  if (!(await low.isChecked())) await low.check();
  await page.getByRole('button', { name: '⏺ 錄製並輸出影片' }).click();
  await expect(page.locator('.video-result')).toBeVisible({ timeout: 40_000 });
  const info = await S(async () => { const { state } = await import('/js/core/state.js'); const v = state.generatedVideos.at(-1); return { name: v.name, type: v.blob.type, size: v.blob.size }; });
  expect(info.size).toBeGreaterThan(10_000);
  const dur = await page.locator('.video-result').evaluate(async (v) => { if (!isFinite(v.duration)) { v.currentTime = 1e6; await new Promise((r) => (v.ondurationchange = r)); } return v.duration; });
  expect(dur).toBeGreaterThan(3.5);
  // 影片卡片上的下載按鈕
  const dl = await download(() => page.locator('.card', { has: page.locator('.video-result') }).getByRole('button', { name: '⬇ 下載影片' }).click());
  expect(dl.name).toBe(info.name);
  expect(dl.buf.length).toBe(info.size);
  // 下載頁也列出短影音，且可單獨下載、會放進 ZIP
  await page.goto('/#/export');
  await expect(page.locator('#video-card')).toContainText(info.name);
  const dl2 = await download(() => page.locator('#video-card').getByRole('button', { name: '⬇ 下載影片' }).click());
  expect(dl2.buf.length).toBe(info.size);
  const zr = await download(() => page.locator('#zip-btn').click());
  const zip = await JSZip.loadAsync(zr.buf);
  const vfile = Object.keys(zip.files).find((f) => f.endsWith(`影片/${info.name}`));
  expect(vfile).toBeTruthy();
  expect((await zip.file(vfile).async('uint8array')).length).toBe(info.size);
  test.info().annotations.push({ type: 'video', description: `${info.name} ${info.type} ${Math.round(info.size / 1024)}KB ${dur.toFixed(1)}s; 卡片下載、下載頁下載、ZIP 內含皆通過` });
});

test('13b 短影音可以加入影片素材（點縮圖加入）並錄製', async () => {
  await page.goto('/#/video');
  // 上傳的影片會出現在可加入的素材裡
  const vidPick = page.locator('.clip-picker .pick', { has: page.locator('.pick-badge') });
  await expect(vidPick).toHaveCount(1);
  // 清空後只放「影片＋1 張照片」
  while ((await page.locator('.clip').count()) > 0) await page.locator('.clip').last().getByRole('button', { name: '移除' }).click();
  await vidPick.click();
  await page.locator('.clip-picker .pick:not(:has(.pick-badge))').first().click();
  await expect(page.locator('.clip')).toHaveCount(2);
  await expect(page.locator('.clip').first()).toContainText('影片');
  await page.locator('.video-layout input[type=number]').first().fill('5');
  await page.getByRole('button', { name: '⏺ 錄製並輸出影片' }).click();
  await expect(page.locator('.video-result')).toHaveCount(2, { timeout: 40_000 });
  const v = page.locator('.video-result').first();
  const dur = await v.evaluate(async (el) => { if (!isFinite(el.duration)) { el.currentTime = 1e6; await new Promise((r) => (el.ondurationchange = r)); } return el.duration; });
  expect(dur).toBeGreaterThan(3.5);
});

test('14 清除本次所有素材與暫存', async () => {
  await page.goto('/');
  await page.getByRole('button', { name: '清除本次', exact: true }).click();
  await page.getByRole('button', { name: '全部清除' }).click();
  await expect(page.locator('.toast-ok').last()).toContainText('已清除');
  const st = await appState();
  expect(st.assets.length).toBe(0);
  expect(Object.keys(st.works).length).toBe(0);
  expect(st.copy).toBe(false);
  const vids = await S(async () => (await import('/js/core/state.js')).state.generatedVideos.length);
  expect(vids).toBe(0);
});

test('15 全程沒有外部網路請求、沒有未處理錯誤', async () => {
  expect(external).toEqual([]);
  const real = errors.filter((e) => !/Failed to load resource/.test(e));
  expect(real).toEqual([]);
});
