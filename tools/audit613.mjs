/* 架构体检：node tools/audit613.mjs
   输出 ESM 依赖图、循环依赖、层级越界、未使用导出、孤儿模块、扇入扇出、大文件、重复函数体。
   问题数 > 0 退出码 1；仅提示不退出。 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const SRC = path.join(root, 'src');
const entryRel = 'src/main.js';

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(path.relative(root, p).replace(/\\/g, '/'));
  }
})(SRC);
files.sort();

const code = new Map(files.map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]));

function stripComments(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

/* ---------- 1. 依赖图 ---------- */
const imports = new Map();     /* file -> [dep] */
const imported = new Map();    /* file -> [{from, names}] */
const exportNames = new Map(); /* file -> [name] */
for (const f of files) {
  const raw = stripComments(code.get(f));
  const deps = [];
  /* 副作用 import（import './x.js';）同样构成依赖边 */
  for (const m of raw.matchAll(/^import\s+'([^']+)';/gm)) {
    const dep = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1]));
    deps.push(dep);
    if (!imported.has(dep)) imported.set(dep, []);
    imported.get(dep).push({ from: f, names: [] });
  }
  for (const m of raw.matchAll(/^import\s+([\s\S]*?)\s+from\s+'([^']+)';/gm)) {
    const dep = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[2]));
    deps.push(dep);
    const names = [...m[1].matchAll(/([A-Za-z_$][\w$]*)/g)].map((x) => x[1]).filter((n) => n !== 'as' && n !== 'from');
    if (!imported.has(dep)) imported.set(dep, []);
    imported.get(dep).push({ from: f, names });
  }
  /* 转发导出（export { a, b } from 'x.js'，允许多行、允许换行）：
     既构成依赖边，也说明 x.js 的这些名字确有人在用，不能算「未使用导出」 */
  for (const m of raw.matchAll(/^export\s*\{([\s\S]*?)\}\s*from\s*'([^']+)';/gm)) {
    const dep = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[2]));
    deps.push(dep);
    const names = [...m[1].matchAll(/([A-Za-z_$][\w$]*)/g)].map((x) => x[1]).filter((n) => n !== 'as');
    if (!imported.has(dep)) imported.set(dep, []);
    imported.get(dep).push({ from: f, names });
  }
  imports.set(f, [...new Set(deps)]);
  const names = [];
  /* 本地 export { … };（不带 from 的才是本文件对外名单）：
     先剥掉所有转发导出语句，否则多行 export { 会被吃到后面某一个 }; 里，串成假名单 */
  const localRaw = raw.replace(/^export\s*\{[\s\S]*?\}\s*from\s*'[^']+';/gm, '');
  for (const m of localRaw.matchAll(/^export\s*\{([^}]*)\};/gm)) {
    for (const n of m[1].split(',')) {
      const t = n.trim().split(/\s+as\s+/).pop().trim();
      if (t) names.push(t);
    }
  }
  for (const m of raw.matchAll(/^export\s+(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) names.push(m[1]);
  exportNames.set(f, names);
}

const problems = [];
const notices = [];

/* 环检测（DFS） */
const state = new Map();
const cycles = [];
function dfs(f, stack) {
  state.set(f, 1);
  stack.push(f);
  for (const d of imports.get(f) || []) {
    if (!imports.has(d)) continue;
    if (state.get(d) === 1) {
      const i = stack.indexOf(d);
      cycles.push(stack.slice(i).concat(d).join(' → '));
    } else if (!state.get(d)) dfs(d, stack);
  }
  stack.pop();
  state.set(f, 2);
}
dfs(entryRel, []);
const uniqCycles = [...new Set(cycles)];
uniqCycles.forEach((c) => problems.push('循环依赖：' + c));

/* 层级越界：核心层不许反向依赖功能层，功能层之间不许横向互引 */
const layerOf = (f) => f.split('/')[1];
/* 分层规则（v5.94 起把 domain / app 两层纳入检查）
   core    通用工具（util / ports / svg）：不认识任何学科，也不认识界面
   domain  纯数据与算式（溶解性 / 浓度 / 质量分数 / 齿轮）：只依赖 core 与本层
   ui      跨学科通用界面件（labkit / ref / dragsheet / actionmore）：core + domain
   chem/phy/mech/opt  学科层：core + domain + ui
   exp     教材实验库与判分：core + domain + ui + 各学科
   phy3d   3D 演示：core + ui + phy
   app     编排层（撤销重做等，天然要同时摸化学与物理）：除 main 外谁都能用
   main    入口：不受限                                                            */
const LAYERS = ['core', 'domain', 'ui', 'chem', 'phy', 'mech', 'opt', 'exp', 'phy3d', 'app'];
const ALLOW = {
  core: [],
  domain: ['core', 'domain'],
  ui: ['core', 'domain', 'ui'],
  chem: ['core', 'domain', 'ui', 'chem'],
  phy: ['core', 'domain', 'ui', 'phy'],
  mech: ['core', 'domain', 'ui', 'mech'],
  opt: ['core', 'domain', 'ui', 'opt'],
  exp: ['core', 'domain', 'ui', 'exp', 'chem', 'phy', 'mech', 'opt'],
  phy3d: ['core', 'domain', 'ui', 'phy3d', 'phy'],
  app: ['core', 'domain', 'ui', 'chem', 'phy', 'mech', 'opt', 'exp', 'phy3d', 'app'],
};
for (const [f, deps] of imports) {
  const la = layerOf(f);
  if (!LAYERS.includes(la)) continue;
  for (const d of deps) {
    const lb = layerOf(d);
    if (!LAYERS.includes(lb)) continue;
    if (lb === la) continue;
    if (!(ALLOW[la] || []).includes(lb)) problems.push(`层级越界：${f} 依赖 ${d}（${la} 不应依赖 ${lb}）`);
  }
}

/* 未使用导出 / 孤儿模块 */
for (const f of files) {
  const users = imported.get(f) || [];
  if (f !== entryRel && users.length === 0) problems.push('孤儿模块（没有任何 import）：' + f);
  const used = new Set();
  for (const u of users) for (const n of u.names) used.add(n);
  const unused = (exportNames.get(f) || []).filter((n) => !used.has(n));
  if (unused.length) notices.push(`${f} 未使用导出：${unused.join(', ')}`);
}

/* 扇入扇出排行 */
const fanIn = new Map(files.map((f) => [f, 0]));
for (const [f, deps] of imports) for (const d of deps) if (fanIn.has(d)) fanIn.set(d, fanIn.get(d) + 1);
const fanOut = [...imports].map(([f, d]) => [f, d.length]).sort((a, b) => b[1] - a[1]);

/* 大文件 */
const big = files.map((f) => [f, code.get(f).split('\n').length]).filter((x) => x[1] > 900).sort((a, b) => b[1] - a[1]);
big.forEach(([f, n]) => notices.push(`大文件：${f} ${n} 行（考虑按职责拆分）`));

/* 重复函数体：抓 `function name(...) { ... }` 归一化后比长度和首行；近似判重用「去标识符后的签名」 */
function normBody(s) {
  return s.replace(/\s+/g, ' ').replace(/\/\*[\s\S]*?\*\//g, '').trim();
}
const bodies = new Map();
for (const f of files) {
  const raw = code.get(f);
  const re = /^(?:export\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{/gm;
  let m;
  while ((m = re.exec(raw))) {
    const start = re.lastIndex - 1;
    let depth = 0, i = start;
    for (; i < raw.length; i++) {
      if (raw[i] === '{') depth++;
      else if (raw[i] === '}') { depth--; if (!depth) break; }
    }
    const body = raw.slice(start, i + 1);
    if (body.length < 400) continue;                 /* 只看有分量的函数 */
    const key = normBody(body).replace(/[A-Za-z_$][\w$]*/g, 'x').replace(/\d+/g, '0');
    if (!bodies.has(key)) bodies.set(key, []);
    bodies.get(key).push(`${f}#${m[1]}`);
  }
}
for (const [, list] of bodies) if (list.length > 1) notices.push('近似重复函数：' + list.join(' ≡ '));

/* ---------- 输出 ---------- */
console.log('== 架构体检 ==');
console.log(`模块 ${files.length} 个，边 ${[...imports.values()].reduce((a, b) => a + b.length, 0)} 条`);
console.log('\n-- 依赖最多的模块（扇出） --');
fanOut.slice(0, 8).forEach(([f, n]) => console.log(`  ${n}  ${f}`));
console.log('\n-- 被依赖最多的模块（扇入） --');
[...fanIn].sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(([f, n]) => console.log(`  ${n}  ${f}`));
console.log('\n-- 大文件 --');
big.forEach(([f, n]) => console.log(`  ${n} 行  ${f}`));
console.log('\n【问题】' + (problems.length ? '' : '无'));
problems.forEach((p) => console.log('  ! ' + p));
console.log('\n【提示】');
notices.forEach((p) => console.log('  · ' + p));
console.log(`\n问题 ${problems.length} 条 / 提示 ${notices.length} 条`);
process.exit(problems.length ? 1 : 0);
