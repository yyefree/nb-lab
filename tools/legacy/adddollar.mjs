/* 给缺少 $ / $$ 的模块补 import（一次性修脚本） */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const targets = [
  'src/chem/heat.js', 'src/chem/interact.js', 'src/chem/library.js', 'src/chem/view.js',
  'src/exp/catalog.js', 'src/exp/runner.js', 'src/phy/core.js', 'src/phy/ui.js', 'src/ui/ref.js'
];

for (const rel of targets) {
  const p = path.join(root, rel);
  let code = fs.readFileSync(p, 'utf8');
  const has$ = /^import\s*\{[^}]*?(^|[\s,{])\$[\s,}]/m.test(code) || /\$\s*,/.test(code.split('\n').filter(l => l.startsWith('import')).join(' '));
  const has$$ = /\$\$/.test(code.split('\n').filter(l => l.startsWith('import')).join(' '));
  const needs = [];
  if (!has$) needs.push('$');
  if (!has$$ && /\$\$\(/.test(code)) needs.push('$$');
  if (!needs.length) { console.log(`skip ${rel}`); continue; }
  const line = `import { ${needs.join(', ')} } from '../core/util.js';\n`;
  const lines = code.split('\n');
  let last = -1;
  lines.forEach((l, i) => { if (/^import\s/.test(l)) last = i; });
  if (last < 0) lines.unshift(line.trimEnd());
  else lines.splice(last + 1, 0, line.trimEnd());
  fs.writeFileSync(p, lines.join('\n'));
  console.log(`fixed ${rel} += ${needs.join(',')}`);
}
