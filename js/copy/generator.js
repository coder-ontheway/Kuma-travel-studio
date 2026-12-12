// Facebook 文案模板產生器（不需要 AI）
// 只使用使用者輸入的地點、日期、故事與作品欄位，不自行編造價格、營業時間、交通等事實。

import { state, placeList, tripDateText } from '../core/state.js';
import { getModule } from '../modules/index.js';

export const COPY_PARTS = [
  ['title', '吸睛標題'],
  ['hook', '前三秒爆點開場'],
  ['short', '精簡貼文'],
  ['story', '旅行故事'],
  ['features', '景點特色'],
  ['question', '粉絲互動問題'],
  ['hashtags', 'Hashtag'],
];

const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];

function tagify(s) {
  return '#' + String(s).replace(/[\s#,，、。.!！?？·・\-]/g, '');
}

function collectFacts(moduleId) {
  const work = state.works[moduleId];
  const facts = [];
  if (!work) return facts;
  for (const p of work.pages) {
    const f = p.fields || {};
    for (const k of ['rows', 'items']) {
      if (f[k]) for (const ln of String(f[k]).split('\n')) {
        const [a, b] = ln.split(/[|｜]/).map((s) => (s || '').trim());
        if (a && b && facts.length < 5) facts.push(`${a}：${b}`);
        else if (a && facts.length < 5 && moduleId !== 'infographic') facts.push(a);
      }
    }
    if (f.feature && facts.length < 5) facts.push(`${f.name ? f.name + '：' : ''}${f.feature}`);
  }
  return [...new Set(facts)];
}

function quizPart(moduleId) {
  if (moduleId !== 'quiz') return null;
  const p = state.works.quiz?.pages?.[0];
  if (!p) return null;
  const f = p.fields;
  const q = f.question || '';
  if (p.template === 'choice3') return { q, opts: `A. ${f.a || '？'}\nB. ${f.b || '？'}\nC. ${f.c || '？'}`, ask: f.cta || '留言 A、B 或 C！' };
  if (p.template === 'thisorthat') return { q, opts: `A. ${f.a || '？'}\nB. ${f.b || '？'}`, ask: f.cta || '留言 A 或 B！' };
  return { q, opts: '', ask: f.cta || '答案留言告訴我！' };
}

export function generateCopy(moduleId = 'magazine', seed = 0) {
  const info = state.info;
  const places = placeList();
  const where = places[0] || info.city || info.country || '這趟旅程';
  const area = [info.country, info.city].filter(Boolean).join('・');
  const date = tripDateText();
  const story = (info.story || '').trim();
  const mod = getModule(moduleId);
  const facts = collectFacts(moduleId);
  const quiz = quizPart(moduleId);

  const tagSet = [...places.slice(0, 4), info.city, info.country].filter(Boolean).map(tagify);
  const modTag = { magazine: '#旅行雜誌', miniature: '#微縮世界', infographic: '#旅行懶人包', storyboard: '#旅行電影感', artcard: '#旅行明信片', collectible: '#旅行收藏卡', quiz: '#猜猜這是哪裡', video: '#旅行短片' }[moduleId] || '';
  const hashtags = [...new Set([...tagSet, modTag, '#旅行日記', '#KUMA旅行'].filter(Boolean))].join(' ');

  const featuresText = facts.length ? facts.map((f) => `✔ ${f}`).join('\n') : places.length ? places.slice(0, 5).map((p) => `📍 ${p}`).join('\n') : '';

  const variants = [
    {
      name: '輕鬆有梗',
      title: pick([`${where}，比照片還好看的那種`, `把${where}做成一本${mod.id === 'magazine' ? '雜誌' : '作品'}了`, `存檔：${where}`], seed),
      hook: pick([`先說結論：${where}值得再去一次。`, `這組圖我做了好久，請慢慢滑 👉`, `如果只能留一張，你會留哪張？`], seed + 1),
      short: [`${area ? `📍${area}` : ''}${date ? `｜${date}` : ''}`.replace(/^｜/, ''), `把這趟${where}的回憶整理成${mod.name}，一張一張慢慢看。`].filter(Boolean).join('\n'),
    },
    {
      name: '故事感',
      title: pick([`那天在${where}`, `關於${where}的幾個瞬間`, `${where}，慢慢走`], seed),
      hook: pick([`有些地方，去過之後就一直記得。`, `本來只是路過，結果停了好久。`, `這是我這趟最想分享的一段。`], seed + 2),
      short: [`${where}的這幾個畫面，我想留下來。`, date ? `—— ${date}` : ''].filter(Boolean).join('\n'),
    },
    {
      name: '互動型',
      title: quiz?.q || pick([`${where}，你去過了嗎？`, `考考你：這是哪裡？`, `${where}行程，你會怎麼排？`], seed),
      hook: quiz ? '眼力和記憶力大考驗，先別偷看答案！' : pick([`滑到最後有個問題要問你 👀`, `這組圖裡藏了一個小問題。`], seed),
      short: [quiz?.opts, quiz ? '' : `整理了${where}的${mod.name}，給正在排行程的你。`].filter(Boolean).join('\n'),
    },
  ];

  return variants.map((v) => ({
    name: v.name,
    title: v.title,
    hook: v.hook,
    short: v.short,
    story: story || '',
    features: featuresText,
    question: quiz?.ask || pick([`你最想去${where}的哪個地方？留言告訴我！`, `如果是你，會在${where}待幾天？`, `下一站你想看哪裡？留言許願 👇`], seed + v.name.length),
    hashtags,
  }));
}

export function composePost(c, parts = COPY_PARTS.map((p) => p[0])) {
  const blocks = [];
  if (parts.includes('title') && c.title) blocks.push(`【${c.title}】`);
  if (parts.includes('hook') && c.hook) blocks.push(c.hook);
  if (parts.includes('short') && c.short) blocks.push(c.short);
  if (parts.includes('story') && c.story) blocks.push(c.story);
  if (parts.includes('features') && c.features) blocks.push(c.features);
  if (parts.includes('question') && c.question) blocks.push(c.question);
  if (parts.includes('hashtags') && c.hashtags) blocks.push(c.hashtags);
  return blocks.join('\n\n');
}
