import fs from 'node:fs';
const L = fs.readFileSync('README.md', 'utf8').split(/\r?\n/);
const i79 = L.findIndex(l => l.startsWith('## 更新 · v5.79'));
const i80 = L.findIndex(l => l.startsWith('## 更新 · v5.80'));
const i1 = L.findIndex((l, k) => k > i80 && l.startsWith('## 一、'));
if (i79 < 0 || i80 < 0 || i1 < 0) { console.log('定位失败', i79, i80, i1); process.exit(1); }
const seg79 = L.slice(i79, i80);
const seg80 = L.slice(i80, i1);
const out = [...L.slice(0, i79), ...seg80, ...seg79, ...L.slice(i1)];
fs.writeFileSync('README.md', out.join('\n'));
