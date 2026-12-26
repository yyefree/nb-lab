/* audit — 全量静态审查：导入导出一致性 / 顶层重名 / 未用导入导出 / 调试残留 / 危险 API
   node tools/audit.mjs  */
import fs from 'fs';
import path from 'path';

const SRC = 'src';
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else if (f.endsWith('.js')) files.push(p.replace(/\\/g, '/'));
  }
})(SRC);
files.sort();

const mods = new Map();
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  const exp = new Set();
  const re1 = /export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g;
  let m;
  while ((m = re1.exec(s))) exp.add(m[1]);
  const re2 = /export\s*\{([^}]*)\}/g;
  while ((m = re2.exec(s))) {
    m[1].split(',').forEach(x => {
      const n = x.trim().split(/\s+as\s+/).pop().trim();
      if (n) exp.add(n);
    });
  }
  const imp = [];
  const re3 = /import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g;
  while ((m = re3.exec(s))) {
    const names = m[1].split(',').map(x => x.trim().split(/\s+as\s+/)[0].trim()).filter(Boolean);
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[2]));
    names.forEach(n => imp.push({ name: n, from: target, line: s.slice(0, m.index).split('\n').length }));
  }
  const decl = [];
  const re4 = /^(?:export\s+)?(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
  while ((m = re4.exec(s))) decl.push({ name: m[1], line: s.slice(0, m.index).split('\n').length });
  mods.set(f, { s, exp, imp, decl });
}

const problems = { missing: [], dupTop: [], unusedImport: [], unusedExport: [], danger: [], lines: files.length };
const importedSomewhere = new Set();
for (const [f, M] of mods) {
  M.imp.forEach(im => {
    importedSomewhere.add(im.name);
    const T = mods.get(im.from);
    if (!T) { problems.missing.push(`${f}:${im.line} 找不到模块 ${im.from}`); return; }
    if (!T.exp.has(im.name)) problems.missing.push(`${f}:${im.line} ${im.from} 未导出 ${im.name}`);
  });
}
/* 顶层重名（单文件打包会把所有模块放同一作用域） */
const seen = new Map();
for (const [f, M] of mods) {
  M.decl.forEach(d => {
    if (seen.has(d.name)) problems.dupTop.push(`${d.name} 同时出现在 ${seen.get(d.name)} 与 ${f}:${d.line}`);
    else seen.set(d.name, `${f}:${d.line}`);
  });
}
/* 未使用的导入（本文件内除导入行外是否再出现） */
for (const [f, M] of mods) {
  M.imp.forEach(im => {
    const body = M.s.replace(/^import[\s\S]*?;$/gm, '');
    const hit = new RegExp('(^|[^\\w$.])' + im.name.replace(/\$/g, '\\$') + '(?![\\w$])').test(body);
    if (!hit) problems.unusedImport.push(`${f}:${im.line} 未使用 ${im.name}`);
  });
}
/* 未被任何模块导入的导出（API 外露的会在 main.js 里出现，已计入 importedSomewhere） */
for (const [f, M] of mods) {
  M.exp.forEach(n => { if (!importedSomewhere.has(n) && f !== 'src/main.js') problems.unusedExport.push(`${f} 导出但无人导入: ${n}`); });
}
/* 危险/调试残留 */
const danger = [
  [/console\.(log|debug|warn|error)\s*\(/g, '控制台输出'],
  [/[^.\w]debugger\b/g, 'debugger'],
  [/\balert\s*\(/g, 'alert 阻塞弹窗'],
  [/\beval\s*\(/g, 'eval'],
  [/new\s+Function\s*\(/g, 'new Function'],
  [/\bTODO\b|\bFIXME\b|\bXXX\b/g, 'TODO/FIXME'],
  [/innerHTML\s*=\s*`[^`]*\$\{/g, 'innerHTML 拼接变量（需确认已转义）'],
  [/catch\s*\([^)]*\)\s*\{\s*\}/g, '空 catch（静默吞错）']
];
for (const [f, M] of mods) {
  M.s.split('\n').forEach((ln, i) => {
    danger.forEach(([re, tag]) => { if (re.test(ln)) problems.danger.push(`${f}:${i + 1} [${tag}] ${ln.trim().slice(0, 110)}`); re.lastIndex = 0; });
  });
}
const say = (t, arr) => { console.log(`\n## ${t}（${arr.length}）`); arr.slice(0, 60).forEach(x => console.log('  ' + x)); if (arr.length > 60) console.log(`  … 另有 ${arr.length - 60} 条`); };
console.log(`模块 ${files.length} 个`);
say('导入导出一致性', problems.missing);
say('顶层重名（打包风险）', problems.dupTop);
say('未使用导入', problems.unusedImport);
say('无人导入的导出', problems.unusedExport);
say('危险/调试残留', problems.danger);
