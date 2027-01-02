#!/usr/bin/env node
/* tools/harmony-lint.mjs — 鸿蒙外壳工程的静态自查（不需要 DevEco / SDK）
 *
 * 能查的：配置 JSON 语法、页面/Ability 引用是否落到真实文件、$string / $color / $media 资源是否都有定义、
 *         rawfile 里的网页包是否存在且版本与 dist 一致、两套版本号是否自洽、ArkTS 源码括号是否平衡。
 * 查不了的：ArkTS 编译、ArkWeb 运行时行为、签名——这些必须有 SDK 与真机，别把这个脚本当成编译通过。
 *
 * 用法：node tools/harmony-lint.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const H = path.join(ROOT, 'app', 'harmony');
let pass = 0, fail = 0;
const problems = [];

function ok(name, extra) {
  pass++;
  console.log('PASS  ' + name + (extra ? ' · ' + extra : ''));
}
function bad(name, why) {
  fail++;
  problems.push(name + ' — ' + why);
  console.log('FAIL  ' + name + ' · ' + why);
}
function check(name, cond, extra) {
  if (cond) ok(name, extra); else bad(name, extra || '不满足');
}
const read = p => fs.readFileSync(p, 'utf8');
const exists = p => fs.existsSync(p);

/* ---------- 1. 所有配置文件必须是合法 JSON（本工程刻意不写注释、不留尾逗号） ---------- */
const jsonFiles = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.json5?$/.test(e.name)) jsonFiles.push(p);
  }
})(H);
check('工程内 JSON 文件数量合理（≥8）', jsonFiles.length >= 8, 'n=' + jsonFiles.length);
for (const f of jsonFiles) {
  const rel = path.relative(H, f);
  try {
    JSON.parse(read(f));
    ok('JSON 可解析：' + rel);
  } catch (e) {
    bad('JSON 可解析：' + rel, e.message);
  }
}

/* ---------- 2. 页面与入口引用 ---------- */
const pagesProfile = JSON.parse(read(path.join(H, 'entry/src/main/resources/base/profile/main_pages.json')));
for (const src of pagesProfile.src) {
  const p = path.join(H, 'entry/src/main/ets', src + '.ets');
  check('页面存在：' + src, exists(p), p.replace(ROOT + '\\', ''));
}
const moduleJson = JSON.parse(read(path.join(H, 'entry/src/main/module.json5')));
const ab = moduleJson.module.abilities[0];
check('入口 Ability 名为 EntryAbility', moduleJson.module.mainElement === ab.name, ab.name);
check('mainElement 与 abilities[0].name 一致', moduleJson.module.mainElement === 'EntryAbility');
const srcEntry = path.join(H, 'entry/src/main', ab.srcEntry.replace(/^\.\//, ''));
check('Ability 源码存在（' + ab.srcEntry + '）', exists(srcEntry));
check('module pages 指向 $profile:main_pages', moduleJson.module.pages === '$profile:main_pages');
check('声明了 phone / tablet 两类设备',
  moduleJson.module.deviceTypes.includes('phone') && moduleJson.module.deviceTypes.includes('tablet'),
  moduleJson.module.deviceTypes.join('/'));

/* ---------- 3. 资源引用是否都有定义 ---------- */
const strSet = new Set();
for (const f of ['entry/src/main/resources/base/element/string.json', 'AppScope/resources/base/element/string.json']) {
  for (const s of JSON.parse(read(path.join(H, f))).string) strSet.add(s.name);
}
const colorSet = new Set(JSON.parse(read(path.join(H, 'entry/src/main/resources/base/element/color.json'))).color.map(c => c.name));
const mediaDir = path.join(H, 'entry/src/main/resources/base/media');
const appMediaDir = path.join(H, 'AppScope/resources/base/media');
const mediaSet = new Set([
  ...fs.readdirSync(mediaDir).map(n => n.replace(/\.[^.]+$/, '')),
  ...fs.readdirSync(appMediaDir).map(n => n.replace(/\.[^.]+$/, '')),
]);

const rawText = jsonFiles.map(f => read(f)).join('\n');
const refs = {
  string: [...new Set((rawText.match(/\$string:([A-Za-z0-9_]+)/g) || []).map(s => s.slice(8)))],
  color: [...new Set((rawText.match(/\$color:([A-Za-z0-9_]+)/g) || []).map(s => s.slice(7)))],
  media: [...new Set((rawText.match(/\$media:([A-Za-z0-9_]+)/g) || []).map(s => s.slice(7)))],
};
for (const n of refs.string) check('$string 有定义：' + n, strSet.has(n));
for (const n of refs.color) check('$color 有定义：' + n, colorSet.has(n));
for (const n of refs.media) check('$media 有图标：' + n, mediaSet.has(n), [...mediaSet].join(','));

/* 权限里的 reason 也必须是 string 资源 */
const perms = moduleJson.module.requestPermissions || [];
for (const pm of perms) {
  const r = (pm.reason || '').replace('$string:', '');
  check('权限 ' + pm.name + ' 的 reason 有定义', strSet.has(r), r);
}

/* ---------- 4. rawfile 网页包 ---------- */
const www = path.join(H, 'entry/src/main/resources/rawfile/www/index.html');
check('rawfile/www/index.html 已同步', exists(www), exists(www) ? (fs.statSync(www).size / 1024).toFixed(1) + ' KB' : '缺失，先跑 node tools/sync-harmony-www.mjs');
if (exists(www) && exists(path.join(ROOT, 'dist/物化实验室.html'))) {
  const a = read(www), b = read(path.join(ROOT, 'dist/物化实验室.html'));
  check('rawfile 网页包与 dist 逐字节一致', a === b, a === b ? '' : '不一致，重新跑同步脚本');
  const mv = a.match(/v(\d{8}-\d{6})/);
  ok('网页版本号', mv ? 'v' + mv[1] : '未识别');
}

/* ---------- 5. ArkTS 源码粗检 ---------- */
const etsFiles = ['entry/src/main/ets/pages/Index.ets', 'entry/src/main/ets/entryability/EntryAbility.ets'];
for (const f of etsFiles) {
  const code = read(path.join(H, f));
  const bal = (s, a, b) => (s.split(a).length - s.split(b).length);
  check(path.basename(f) + ' 大括号平衡', bal(code, '{', '}') === 0, 'diff=' + bal(code, '{', '}'));
  check(path.basename(f) + ' 圆括号平衡', bal(code, '(', ')') === 0, 'diff=' + bal(code, '(', ')'));
  check(path.basename(f) + ' 不含 CommonJS 语法', !/require\(|module\.exports/.test(code));
}
const idx = read(path.join(H, 'entry/src/main/ets/pages/Index.ets'));
check('Index.ets 用 $rawfile 加载本地网页', idx.indexOf("$rawfile('www/index.html')") > -1);
check('Index.ets 开了 domStorageAccess（闯关进度依赖 localStorage）', /domStorageAccess\(true\)/.test(idx));
check('Index.ets 开了 javaScriptAccess', /javaScriptAccess\(true\)/.test(idx));
check('Index.ets 实现了 onBackPress', /onBackPress\(\)\s*:\s*boolean/.test(idx));

/* ---------- 6. 两套版本号自洽 ---------- */
const appJson = JSON.parse(read(path.join(H, 'AppScope/app.json5')));
const codeTxt = Number(read(path.join(H, 'versionCode.txt')).trim());
const nameTxt = read(path.join(H, 'versionName.txt')).trim();
check('versionCode 与 app.json5 一致', appJson.app.versionCode === codeTxt, codeTxt + ' vs ' + appJson.app.versionCode);
check('versionName 与 app.json5 一致', appJson.app.versionName === nameTxt, nameTxt + ' vs ' + appJson.app.versionName);
check('versionCode 是整数且 ≥ 1000000', Number.isInteger(codeTxt) && codeTxt >= 1000000, String(codeTxt));
check('包名与安卓包名不同（避免同名冲突）', appJson.app.bundleName !== 'com.nblab.lab', appJson.app.bundleName);

console.log('\n合计 ' + (pass + fail) + ' 项，失败 ' + fail + ' 项');
if (fail) {
  console.log('\n需要处理：');
  problems.forEach(p => console.log('  · ' + p));
}
console.log('\n注意：本脚本只做静态检查，不代表 ArkTS 能编译通过；编译与真机行为需要 DevEco + HarmonyOS SDK。');
process.exit(fail ? 1 : 0);
