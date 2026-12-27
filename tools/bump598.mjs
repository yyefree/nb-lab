/* bump598.mjs — v5.79 版本号同步（网页时间戳四处 + Android vc/versionName） */
import fs from 'fs';
const V = 'v20261227-115159';
const SEM = '2026.1227.115159';
const OLD = 'v20261227-113713';
const OSEM = '2026.1227.113713';
const jobs = [
  ['index.html', [[OLD, V]]],
  ['src/main.js', [[OLD, V]]],
  ['package.json', [[OSEM, SEM]]],
  ['README.md', [['# 物化实验室 · ' + OLD, '# 物化实验室 · ' + V]]],
];
for (const [f, pairs] of jobs) {
  let t = fs.readFileSync(f, 'utf8');
  let hit = 0;
  for (const [a, b] of pairs) { const n = t.split(a).length - 1; hit += n; t = t.split(a).join(b); }
  fs.writeFileSync(f, t);
  console.log(f, '替换', hit, '处');
}
// Android: vc 自增，versionName 次版本 +1
const vc = +(fs.readFileSync('app/android/versionCode.txt', 'utf8').trim() || '21');
fs.writeFileSync('app/android/versionCode.txt', String(vc + 1));
fs.writeFileSync('app/android/versionName.txt', '3.1');
console.log('android vc', vc, '->', vc + 1, '| versionName 3.1');
