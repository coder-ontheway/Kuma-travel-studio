// 產生版本戳記：網站檔案一有變動，version.json 與 js/version.js 就會換新版本號。
// 網站開啟時會比對 version.json（不使用快取）和目前載入的程式版本，
// 不同就先強制更新瀏覽器快取再重新載入，避免 iPad／iPhone 一直用到舊程式。
// 用法：node tools/stamp.mjs          產生
//       node tools/stamp.mjs --check  只檢查是否需要重新產生（測試用）
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = new Set(['js/version.js']);
function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

export function computeStamp(root = '.') {
  const files = ['index.html', ...walk(join(root, 'css')).map((p) => p.slice(root === '.' ? 0 : root.length + 1)), ...walk(join(root, 'js')).map((p) => p.slice(root === '.' ? 0 : root.length + 1))]
    .map((p) => p.split('\\').join('/'))
    .filter((p) => !SKIP.has(p) && /\.(html|css|js)$/.test(p))
    .sort();
  const hash = createHash('sha256');
  for (const f of files) hash.update(f + '\0' + readFileSync(join(root, f)));
  return { version: hash.digest('hex').slice(0, 12), files: files.filter((f) => f !== 'index.html') };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const st = computeStamp();
  const cur = (() => {
    try {
      return JSON.parse(readFileSync('version.json', 'utf8')).version;
    } catch {
      return null;
    }
  })();
  if (process.argv.includes('--check')) {
    if (cur !== st.version) {
      console.error(`version.json 過期（${cur} → ${st.version}），請執行 npm run stamp`);
      process.exit(1);
    }
    console.log('version.json 已是最新：', st.version);
  } else {
    writeFileSync('version.json', JSON.stringify(st, null, 2) + '\n');
    writeFileSync('js/version.js', `// 由 tools/stamp.mjs 自動產生，請勿手動修改\nexport const APP_VERSION = '${st.version}';\n`);
    console.log('版本：', st.version);
  }
}
