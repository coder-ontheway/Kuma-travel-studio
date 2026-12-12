import { h } from '../core/ui.js';
import { RATIOS } from '../core/state.js';

export function helpView(main) {
  main.append(
    h('div', { class: 'page-head' }, h('p', { class: 'eyebrow' }, 'GUIDE'), h('h1', {}, '成品下載說明')),
    h(
      'div',
      { class: 'help-grid' },
      h('div', { class: 'card' }, h('h3', {}, '可以下載什麼？'), h('ul', { class: 'list' }, h('li', {}, '單張圖片：編輯器上方「本頁 JPG／PNG」。'), h('li', {}, '整組圖片：編輯器「整組 ZIP」，或下載頁「逐張下載」。'), h('li', {}, '短影音：短影音工作室錄製完成後下載（MP4 或 WebM，依瀏覽器支援）。'), h('li', {}, '文案：FB 文案中心「下載 TXT」。'), h('li', {}, 'ZIP 完整素材包：下載頁「一鍵下載 ZIP」，包含所有圖片、影片、文案與素材說明。'))),
      h('div', { class: 'card' }, h('h3', {}, 'Facebook 尺寸'), h('ul', { class: 'list' }, Object.entries(RATIOS).map(([k, v]) => h('li', {}, `${k}：${v.name}`))), h('p', { class: 'muted' }, '所有作品都可以在編輯器切換比例，每一頁也能單獨設定。')),
      h('div', { class: 'card' }, h('h3', {}, 'iPhone／iPad 小技巧'), h('ul', { class: 'list' }, h('li', {}, '建議使用 Safari。HEIC 照片在 Safari 可直接讀取；其他瀏覽器請改用「最相容」格式或 JPG。'), h('li', {}, '按「分享／存相簿」可直接把圖片存到「照片」App。'), h('li', {}, 'ZIP 會存到「檔案」App 的下載項目，點一下即可解壓縮。'), h('li', {}, '短影音要先到「旅行短影音」按「錄製並輸出影片」（不會自動產生）。完成後按「儲存到相簿／分享」→「儲存影片」即可存到照片 App；錄製時請勿切換 App 或鎖定螢幕。'), h('li', {}, '一次處理太多照片可能讓手機變慢，建議每次 30–50 張。'))),
      h('div', { class: 'card' }, h('h3', {}, '一次性使用與隱私'), h('ul', { class: 'list' }, h('li', {}, '所有素材只在瀏覽器記憶體中，不上傳、不保存。'), h('li', {}, '重新整理或關閉頁面後，尚未下載的作品不保證保留；離開前會提醒你。'), h('li', {}, '完成後請到下載頁按「清除全部素材與作品」。'))),
      h('div', { class: 'card' }, h('h3', {}, '作品標示'), h('ul', { class: 'list' }, h('li', {}, '「非 AI 生成」：以程式濾鏡、圖層與版面設計製作。'), h('li', {}, '「AI 生成」：使用你設定的外部 AI 服務生成。'), h('li', {}, '所有中文字都由程式字型排版，不是 AI 繪製，不會出現亂碼字。'))),
    ),
  );
}
