// 自動更新：GitHub Pages 會讓瀏覽器快取程式檔約 10 分鐘，iPad／iPhone 的 Safari 有時更久。
// 網站開啟時比對伺服器上的 version.json（不使用快取），如果發現新版本：
//   1. 用 cache: 'reload' 重新下載每個程式檔，更新瀏覽器快取
//   2. 重新載入頁面（剛開啟時還沒有素材，不會遺失任何東西）
// 已經在創作中（有素材）時不會自動重新載入，只提示使用者。
import { APP_VERSION } from '../version.js';

const FLAG = 'kuma.updatedTo';

async function fetchRemote() {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null; // 離線或本機開啟時略過
  }
}

async function refreshCache(remote) {
  const files = ['index.html', ...(remote.files || [])];
  await Promise.all(files.map((f) => fetch(f, { cache: 'reload' }).catch(() => {})));
}

// 開啟網站時呼叫。回傳 true 表示即將重新載入。
export async function checkForUpdateOnStart() {
  const remote = await fetchRemote();
  if (!remote?.version || remote.version === APP_VERSION) return false;
  if (sessionStorage.getItem(FLAG) === remote.version) return false; // 已嘗試過一次，避免無限重新載入
  sessionStorage.setItem(FLAG, remote.version);
  await refreshCache(remote);
  location.reload();
  return true;
}

// 創作中定期檢查（切回此分頁時），有新版本只提示，不打斷工作。
export async function checkForUpdateLater(notify) {
  const remote = await fetchRemote();
  if (!remote?.version || remote.version === APP_VERSION) return;
  await refreshCache(remote);
  notify();
}

export { APP_VERSION };
