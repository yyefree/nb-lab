/* audit2 — DOM/选择器/样式/规模/数值的检查
   node tools/audit2.mjs */
import fs from 'fs';
import path from 'path';

const html = fs.readFileSync('index.html', 'utf8');
const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
const dupId = ids.filter((x, i) => ids.indexOf(x) !== i);

/* src 里所有 $('#x') / getElementById('x') 的目标 */
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f).replace(/\\/g, '/'); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js')) files.push(p); } })('src');
const refs = [];
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/\$\('#([\w-]+)'\)/g)) refs.push({ id: m[1], f, line: s.slice(0, m.index).split('\n').length });
  for (const m of s.matchAll(/getElementById\('([\w-]+)'\)/g)) refs.push({ id: m[1], f, line: s.slice(0, m.index).split('\n').length });
}
const missing = refs.filter(r => ids.indexOf(r.id) < 0);

/* CSS：重复选择器 + 体积 */
const cssFiles = fs.readdirSync('styles').filter(f => f.endsWith('.css'));
const selCount = new Map();
let cssBytes = 0;
for (const f of cssFiles) {
  const s = fs.readFileSync(path.join('styles', f), 'utf8');
  cssBytes += Buffer.byteLength(s);
  for (const m of s.matchAll(/(^|\})\s*([^{}@]+)\{/g)) {
    m[2].split(',').map(x => x.trim()).filter(Boolean).forEach(sel => {
      const k = sel.replace(/\s+/g, ' ');
      const rec = selCount.get(k) || [];
      rec.push(f);
      selCount.set(k, rec);
    });
  }
}
const dupSel = [...selCount.entries()].filter(([, v]) => v.length > 1)
  .map(([k, v]) => `${k} ×${v.length}（${[...new Set(v)].join(',')}）`);

/* 规模：函数长度前 12 */
const funcs = [];
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  const lines = s.split('\n');
  lines.forEach((ln, i) => {
    const m = ln.match(/^(?:export\s+)?(?:async\s+)?function\s+([\w$]+)/);
    if (m) funcs.push({ name: m[1], f, start: i });
  });
}
const fsize = funcs.map((f, i) => ({ ...f, len: (i + 1 < funcs.length ? funcs[i + 1].start : 1e9) - f.start }));
fsize.sort((a, b) => b.len - a.len);

/* 数值风险：除以可能为 0 的表达式 */
const risk = [];
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  s.split('\n').forEach((ln, i) => {
    if (/\/\s*(br|out|x|t|dt|sum|n|l|total|I|U|R)\.?\w*\s*[;,)]/.test(ln) && !/Math\.max|\|\|\s*1|guard|if\s*\(/.test(ln)) {
      risk.push(`${f}:${i + 1} ${ln.trim().slice(0, 100)}`);
    }
  });
}
const say = (t, arr, cap = 40) => { console.log(`\n## ${t}（${arr.length}）`); arr.slice(0, cap).forEach(x => console.log('  ' + x)); if (arr.length > cap) console.log(`  … 另有 ${arr.length - cap} 条`); };
console.log(`src 模块 ${files.length} 个 · CSS ${cssFiles.length} 个 ${(cssBytes / 1024).toFixed(1)} KB · index.html ${(Buffer.byteLength(html) / 1024).toFixed(1)} KB`);
say('重复的 HTML id', dupId);
say('JS 引用了不存在的 id', missing.map(m => `${m.f}:${m.line} #${m.id}`));
say('重复的 CSS 选择器', dupSel, 30);
say('最长的函数（行）', fsize.slice(0, 12).map(f => `${f.len.toString().padStart(5)}  ${f.name}()  ${f.f}:${f.start + 1}`));
say('可疑除零', risk, 20);
