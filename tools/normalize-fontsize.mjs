// tools/normalize-fontsize.mjs —— 一次性把 styles/*.css 里 <12px 的字号换成 var(--fs-xs)
// 排除：SVG 画布内的文字（text 元素，随 viewBox 缩放，单位不是 CSS px）
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd(), 'styles');
const SKIP_SEL = /(^|[\s,>+~])text\b|\.wire-read|\.meas-layer|\.gbox-layer|\.ctl-spring text|\.ctl-pin text|\.ctl text/;
const files = fs.readdirSync(ROOT).filter(f => f.endsWith('.css'));
let total = 0, skipped = 0;
const report = [];

for (const f of files) {
  const p = path.join(ROOT, f);
  const src = fs.readFileSync(p, 'utf8');
  const lines = src.split(/\r?\n/);
  let buf = '', n = 0, s = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(/font-size:\s*([0-9.]+)px/);
    if (m) {
      const v = parseFloat(m[1]);
      if (v < 12) {
        if (SKIP_SEL.test(buf)) { s++; buf = ''; }
        else {
          lines[i] = line.replace(/font-size:\s*[0-9.]+px/, 'font-size:var(--fs-xs)');
          n++; buf = '';
        }
        continue;
      }
    }
    // 累积选择器文本：遇到 { 视为选择器结束，遇到 } 清空
    if (line.includes('{')) buf = line.split('{')[0];
    else if (line.includes('}')) buf = '';
    else buf += ' ' + line.replace(/\/\*[\s\S]*?\*\//g, '');
  }
  if (n) fs.writeFileSync(p, lines.join('\n'), 'utf8');
  total += n; skipped += s;
  report.push(`${f.padEnd(16)} 改 ${n} 处${s ? `，跳过 SVG 文字 ${s} 处` : ''}`);
}
console.log(report.join('\n'));
console.log(`合计改写 ${total} 处，跳过 ${skipped} 处（SVG 文字）`);
