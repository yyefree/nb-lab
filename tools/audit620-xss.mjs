// tools/audit620-xss.mjs — 静态扫 innerHTML 模板里未经转义的插值
// 规则：取每一处 `x.innerHTML = ` + 反引号模板` 里的每一段 ${ ... }，
// 若表达式内没有 escHTML/escapeHtml/fmtI/num/clamp/encodeURI 等白名单函数，
// 且也不是纯数字/长度/常量运算，则列为「待人工确认」。
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.');
const walk = (d, acc = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (/\.js$/.test(e.name)) acc.push(p);
  }
  return acc;
};
const files = walk(path.join(ROOT, 'src'));
const SAFE = /(escHTML|esc\(|fmtI|num\(|clamp\(|encodeURI|\bMath\.|\.length\b|_esc|sanitize)/;
const flagged = [];
let total = 0;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const lines = src.split('\n');
  lines.forEach((ln, i) => {
    if (!/innerHTML\s*=/.test(ln)) return;
    // 收集该行及其后 6 行内的模板（模板常跨行）
    const chunk = lines.slice(i, i + 7).join('\n');
    const tpl = chunk.match(/innerHTML\s*=\s*`([\s\S]*?)`/);
    if (!tpl) return;
    const body = tpl[1];
    const it = [...body.matchAll(/\$\{([^}]*)\}/g)].map((m) => m[1].trim());
    for (const expr of it) {
      total++;
      if (SAFE.test(expr)) continue;
      if (/^-?\d|^\d/.test(expr)) continue;
      flagged.push({ f: path.relative(ROOT, f), line: i + 1, expr, ctx: ln.trim().slice(0, 110) });
    }
  });
}
console.log(`扫描 ${files.length} 个模块，innerHTML 模板插值 ${total} 处，待确认 ${flagged.length} 处`);
const byFile = {};
for (const x of flagged) (byFile[x.f] ||= []).push(x);
for (const [f, arr] of Object.entries(byFile)) {
  console.log(`\n${f} (${arr.length})`);
  for (const x of arr.slice(0, 12)) console.log(`  L${x.line}  \${${x.expr}}   ← ${x.ctx}`);
}
