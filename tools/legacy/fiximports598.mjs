/* fiximports598.mjs — 一次性补齐 ES Module 缺导入 */
import fs from 'fs';
const jobs = [
  ['src/chem/massfrac.js', [["import { suAt, suFrac } from './solub.js';", "import { suAt, suFrac } from './solub.js';\nimport { omegaOf, satInfo } from './engine.js';"]]],
  ['src/chem/view.js', [['igniteAir, layerSummary, liquidStyle', 'igniteAir, has, layerSummary, liquidStyle']]],
  ['src/phy/ui.js', [['wireHopSide, wirePathRich, wireBranchAt', 'wireHopSide, wirePathRich, wireLenOf, wireBranchAt']]],
];
for (const [f, pairs] of jobs) {
  let t = fs.readFileSync(f, 'utf8');
  for (const [a, b] of pairs) {
    if (!t.includes(a)) { console.log('MISS', f, a.slice(0, 40)); continue; }
    t = t.replace(a, b);
  }
  fs.writeFileSync(f, t);
  console.log('patched', f);
}
