import fs from 'node:fs';
const p = 'src/exp/quiz.js';
const L = fs.readFileSync(p, 'utf8').split(/\r?\n/);
let n = 75;
for (let i = 86; i <= 102; i++) {
  const m = L[i].match(/id: 'c(\d+)'/);
  if (!m) { console.log('skip', i + 1); continue; }
  L[i] = L[i].replace(/id: 'c\d+'/, "id: 'c" + n + "'");
  console.log('line', i + 1, m[0], '-> c' + n); n++;
}
fs.writeFileSync(p, L.join('\r\n'));
const t = fs.readFileSync(p, 'utf8');
const ids = [...t.matchAll(/id: '([a-z])(\d+)'/g)].map(x => x[1] + x[2]);
const s = new Set(), dup = [];
ids.forEach(i => { if (s.has(i)) dup.push(i); s.add(i); });
console.log('ids', ids.length, 'dup', dup.length, dup.join(','));
