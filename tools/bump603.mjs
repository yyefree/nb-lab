/* bump603.mjs — 版本四处同步（v5.83）
   node tools/bump603.mjs v20261227-143832 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const V = (process.argv[2] || 'v20261227-143832').replace(/^v/, '');
const web = 'v' + V;
const m = V.match(/^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/);
if (!m) { console.error('版本号格式应为 vYYYYMMDD-HHMMSS'); process.exit(1); }
const sem = `${m[1]}.${m[2]}${m[3]}.${m[4]}${m[5]}${m[6]}`;

function sub(file, re, rep, must) {
  const p = path.join(root, file);
  let s = fs.readFileSync(p, 'utf8');
  const before = s;
  s = s.replace(re, rep);
  if (s === before) console.log('  （已是最新）');
  fs.writeFileSync(p, s);
  console.log('已更新 ' + file);
}

sub('index.html', /<p>网页版 · v\d{8}-\d{6}<\/p>/, `<p>网页版 · ${web}</p>`, true);
sub('src/main.js', /version: 'v\d{8}-\d{6}'/, `version: '${web}'`, true);
sub('package.json', /"version":\s*"[^"]+"/, `"version": "${sem}"`, true);
sub('README.md', /^# 物化实验室 · v\d{8}-\d{6}/m, `# 物化实验室 · ${web}`, true);
console.log(`网页版本 ${web} / package.json ${sem}`);


