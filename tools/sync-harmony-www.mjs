#!/usr/bin/env node
/* tools/sync-harmony-www.mjs — 把打包好的网页单文件同步进鸿蒙工程的 rawfile
 *
 * 用法：
 *   node tools/sync-harmony-www.mjs            只同步网页与版本号
 *   node tools/sync-harmony-www.mjs --bump     先把 versionCode +1 再同步（发新版时用）
 *
 * 为什么需要这一步：dist 是构建产物、rawfile 里的拷贝也是产物，两者都不入库；
 * 而鸿蒙侧必须有一个确定文件名（index.html）才能用 $rawfile('www/index.html') 引用。
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const HARMONY = path.join(ROOT, 'app', 'harmony');
const DIST = path.join(ROOT, 'dist', '物化实验室.html');
const TARGET_DIR = path.join(HARMONY, 'entry', 'src', 'main', 'resources', 'rawfile', 'www');
const TARGET = path.join(TARGET_DIR, 'index.html');
const CODE_FILE = path.join(HARMONY, 'versionCode.txt');
const NAME_FILE = path.join(HARMONY, 'versionName.txt');
const APP_JSON = path.join(HARMONY, 'AppScope', 'app.json5');

function die(msg) {
  console.error('✗ ' + msg);
  process.exit(1);
}

if (!fs.existsSync(DIST)) die('找不到 ' + DIST + '，先跑 node tools/build.mjs');
const html = fs.readFileSync(DIST, 'utf8');
if (html.indexOf('window.NB') === -1 && html.indexOf('NB =') === -1) {
  die('dist 里没有 NB 运行时，包可能不完整');
}
const m = html.match(/v(\d{8}-\d{6})/);
const webVer = m ? 'v' + m[1] : '(未识别)';

fs.mkdirSync(TARGET_DIR, { recursive: true });
fs.writeFileSync(TARGET, html, 'utf8');

/* 版本号：鸿蒙 versionCode 是整数，单独维护，不复用安卓的 2027010102 这种时间戳编码 */
let code = Number((fs.existsSync(CODE_FILE) ? fs.readFileSync(CODE_FILE, 'utf8') : '1000000').trim());
if (!Number.isFinite(code)) code = 1000000;
if (process.argv.includes('--bump')) code += 1;
fs.writeFileSync(CODE_FILE, String(code) + '\n', 'utf8');
const name = (fs.existsSync(NAME_FILE) ? fs.readFileSync(NAME_FILE, 'utf8') : '1.0.0').trim() || '1.0.0';

if (fs.existsSync(APP_JSON)) {
  let app = fs.readFileSync(APP_JSON, 'utf8');
  app = app.replace(/"versionCode"\s*:\s*\d+/, '"versionCode": ' + code);
  app = app.replace(/"versionName"\s*:\s*"[^"]*"/, '"versionName": "' + name + '"');
  fs.writeFileSync(APP_JSON, app, 'utf8');
}

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log('✓ 网页已同步 → entry/src/main/resources/rawfile/www/index.html');
console.log('  网页版本 ' + webVer + '，' + kb + ' KB');
console.log('  鸿蒙包 versionCode=' + code + ' versionName=' + name);
