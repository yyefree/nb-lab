/* 一次性迁移脚本：把单文件 NB虚拟实验室.html 切分为多文件 ES Module 工程 */
import fs from 'node:fs';
import path from 'node:path';

const SRC = '../NB虚拟实验室.html';
const OUT = '.';
const src = fs.readFileSync(SRC, 'utf8').split(/\r?\n/);
const seg = (a, b) => src.slice(a - 1, b).join('\n');
const pack = parts => parts.map(p => seg(p[0], p[1])).join('\n');

/* ---------------- CSS ---------------- */
const CSS = [
  ['styles/base.css', [[7, 65]]],
  ['styles/chem.css', [[66, 157]]],
  ['styles/panels.css', [[158, 198], [278, 347], [361, 405]]],
  ['styles/phy.css', [[199, 265]]],
  ['styles/chem-fx.css', [[266, 277], [348, 360]]]
];

/* ---------------- JS ---------------- */
const JS = [
  ['src/core/util.js', [[557, 571]]],
  ['src/chem/data.js', [[572, 624]]],
  ['src/chem/geom.js', [[625, 683]]],
  ['src/chem/engine.js', [[684, 832]]],
  ['src/chem/view.js', [[833, 1292]]],
  ['src/chem/library.js', [[1293, 1384]]],
  ['src/chem/interact.js', [[1385, 1573]]],
  ['src/chem/heat.js', [[1574, 1630]]],
  ['src/phy/core.js', [[1631, 2000], [2220, 2226]]],
  ['src/phy/ui.js', [[2001, 2219], [2227, 2391]]],
  ['src/exp/catalog.js', [[2437, 2652]]],
  ['src/exp/runner.js', [[2653, 2756]]],
  ['src/ui/ref.js', [[2757, 2811]]]
];

const TITLE = {
  'src/core/util.js': 'core/util.js — DOM 与数值通用工具',
  'src/chem/data.js': 'chem/data.js — 试剂、产物与反应规则表（纯数据）',
  'src/chem/geom.js': 'chem/geom.js — 器材几何参数与尺寸解析',
  'src/chem/engine.js': 'chem/engine.js — 化学状态与反应引擎（加药/反应/导气/溶液外观）',
  'src/chem/view.js': 'chem/view.js — 化学画布渲染、属性卡、记录与温度曲线',
  'src/chem/library.js': 'chem/library.js — 器材库与药品库列表（含 A-Z 索引）',
  'src/chem/interact.js': 'chem/interact.js — 化学画布交互（拖动/倾倒/连线）与 UI 装配',
  'src/chem/heat.js': 'chem/heat.js — 酒精灯加热循环与气体传导节拍',
  'src/phy/core.js': 'phy/core.js — 电路模型、MNA 求解与实物/符号视图绘制',
  'src/phy/ui.js': 'phy/ui.js — 物理元件库、属性卡、数据表与导出',
  'src/exp/catalog.js': 'exp/catalog.js — 教材同步实验目录与判定条件',
  'src/exp/runner.js': 'exp/runner.js — 实验引导运行器（步骤判定/评分/抽屉）',
  'src/ui/ref.js': 'ui/ref.js — 实验资料面板（原子质量/溶解性/元素周期表/规则）'
};

/* ---------------- 写 CSS ---------------- */
for (const [file, parts] of CSS) {
  const body = pack(parts);
  fs.writeFileSync(path.join(OUT, file), `/* ${file} */\n${body}\n`);
}

/* ---------------- 收集顶层定义 ---------------- */
const DEF_RE = /^(?:export\s+)?(?:async\s+)?(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)/;
const EXTRA = { 'src/phy/core.js': ['BULB_RATED', 'BULB_P_RATED'] };

const MODULES = [];
for (const [file, parts] of JS) {
  let body = pack(parts);

  /* 加热循环：把裸 setInterval 包成可显式启动的函数 */
  if (file === 'src/chem/heat.js') {
    body = body.replace('setInterval(() => {', 'export function startHeatLoop() {\nsetInterval(() => {');
    body = body.replace(/\n\}, 900\);$/, '\n}, 900);\n}');
  }

  const own = new Set();
  for (const line of body.split('\n')) {
    const m = line.match(DEF_RE);
    if (m) own.add(m[1]);
  }
  (EXTRA[file] || []).forEach(n => own.add(n));
  MODULES.push({ file, body, own });
}

/* 名字 → 所属模块 */
const OWNER = new Map();
const DUP = [];
for (const m of MODULES) {
  for (const n of m.own) {
    if (OWNER.has(n) && OWNER.get(n) !== m.file) DUP.push(`${n}: ${OWNER.get(n)} / ${m.file}`);
    OWNER.set(n, m.file);
  }
}
const ALL = [...OWNER.keys()].sort((a, b) => b.length - a.length);
const ALL_RE = new RegExp('\\b(' + ALL.map(n => n.replace(/\$/g, '\\$')).join('|') + ')\\b', 'g');

const rel = (from, to) => {
  let r = path.relative(path.dirname(from), to).replace(/\\/g, '/');
  if (!r.startsWith('.')) r = './' + r;
  return r;
};

let report = [];
for (const m of MODULES) {
  const used = new Set();
  const scan = m.body.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  let mm;
  ALL_RE.lastIndex = 0;
  while ((mm = ALL_RE.exec(scan))) {
    const n = mm[1];
    if (!m.own.has(n)) used.add(n);
  }
  /* 按所属模块分组 */
  const groups = new Map();
  for (const n of used) {
    const owner = OWNER.get(n);
    if (!owner) { report.push(`!! 未归属名字 ${n}（${m.file}）`); continue; }
    if (!groups.has(owner)) groups.set(owner, []);
    groups.get(owner).push(n);
  }
  const imports = [...groups.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([owner, ns]) => `import { ${ns.sort().join(', ')} } from '${rel(m.file, owner)}';`)
    .join('\n');
  const exportsLine = m.own.size ? `export { ${[...m.own].sort().join(', ')} };` : '';

  const out = `/* ${TITLE[m.file]} */\n${imports ? imports + '\n\n' : ''}${m.body}\n\n${exportsLine}\n`;
  fs.writeFileSync(path.join(OUT, m.file), out);
  report.push(`${m.file}: own=${m.own.size} importFrom=${groups.size}`);
}

console.log(report.join('\n'));
console.log('重复定义: ' + (DUP.length ? DUP.join(' | ') : '无'));
/* 导出名字表，供 index/main 参考 */
fs.writeFileSync('tools/names.json', JSON.stringify({ owner: Object.fromEntries(OWNER), dup: DUP }, null, 1));
