/* 把"加入某物质"类步骤判定从 has（当前剩余量）改为 everHad（曾加入过），避免反应消耗后步骤卡死 */
import fs from 'node:fs';

const p = 'src/exp/catalog.js';
let lines = fs.readFileSync(p, 'utf8').split('\n');
const targets = [28, 29, 44, 45, 55, 56, 74, 75, 77, 91, 92, 102, 103, 113, 114, 132, 133];
let n = 0;
for (const ln of targets) {
  const i = ln - 1;
  if (!/t:'/.test(lines[i])) { console.log('跳过（不是步骤行）' + ln + ': ' + lines[i]); continue; }
  const before = lines[i];
  lines[i] = lines[i].replace(/\bhas\(/g, 'everHad(');
  if (lines[i] !== before) n++;
}
// 注入 everHad 定义
const idx = lines.findIndex(l => /^const anyV =/.test(l));
lines.splice(idx + 1, 0, "const everHad = (v, id) => ((v.order || []).indexOf(id) >= 0) || has(v, id);");
fs.writeFileSync(p, lines.join('\n'));
console.log(`已替换 ${n} 处步骤条件，并在 anyV 后注入 everHad`);
