// 八大創意製作模組登錄表。新增模組只要在這裡加入即可。
import { magazine } from './magazine.js';
import { miniature } from './miniature.js';
import { infographic } from './infographic.js';
import { storyboard } from './storyboard.js';
import { artcard } from './artcard.js';
import { collectible } from './collectible.js';
import { quiz } from './quiz.js';

export const video = {
  id: 'video',
  name: '旅行短影音製作',
  en: 'Short Video',
  desc: '照片與影片串接、字幕、轉場、片頭片尾、背景音樂，輸出 9:16／1:1／16:9（實驗功能，依瀏覽器支援）。',
  icon: '🎞️',
  special: true,
  templates: [],
};

export const MODULES = [magazine, miniature, infographic, storyboard, artcard, collectible, quiz, video];

export function getModule(id) {
  return MODULES.find((m) => m.id === id) || magazine;
}
