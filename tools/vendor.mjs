// 將固定版本的第三方函式庫複製進 vendor/，讓 GitHub Pages 不需要任何 CDN 或 npm。
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
const pkg = JSON.parse(readFileSync('node_modules/jszip/package.json', 'utf8'));
mkdirSync('vendor/jszip', { recursive: true });
copyFileSync('node_modules/jszip/dist/jszip.min.js', 'vendor/jszip/jszip.min.js');
copyFileSync('node_modules/jszip/LICENSE.markdown', 'vendor/jszip/LICENSE.markdown');
console.log('vendored jszip', pkg.version);
