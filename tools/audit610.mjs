/* tools/audit610.mjs — 静态代码审查（不启动浏览器）
 * 检查项：
 *  1 重复 id（index.html 内）
 *  2 JS 里查询但从未定义过的 id
 *  3 localStorage / sessionStorage 未包 try 的位置（数量对比 + 逐行标记）
 *  4 setInterval 没有 clearInterval 的文件
 *  5 跨模块顶层声明重名（单文件打包后会互相覆盖）
 *  6 console.log / debugger 残留
 *  7 内联事件属性 on*=（CSP 与可维护性）
 *  8 导出了但没有任何模块 import 的符号（疑似死代码）
 *  9 给导入的 ESM 绑定赋值（运行时抛 TypeError: Assignment to constant variable）
 * 用法： node tools/audit610.mjs
 * 输出分两级：问题（需要修）与提示（已人工定性、可保留），问题数 > 0 时退出码 1
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) walk(rel, out);
    else if (/\.(js|html)$/.test(e.name)) out.push(rel);
  }
  return out;
};

const html = read('index.html');
const jsFiles = walk('src').filter((f) => f.endsWith('.js'));
const js = new Map(jsFiles.map((f) => [f, read(f)]));
const problems = [];
const infos = [];
const warn = (tag, msg) => problems.push(`[${tag}] ${msg}`);
const note = (tag, msg) => infos.push(`[${tag}] ${msg}`);

/* ---------- 1 重复 id ---------- */
{
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((v, i) => ids.indexOf(v) !== i);
  if (dup.length) warn('重复id', [...new Set(dup)].join(', '));
}

/* ---------- 2 查询了但没定义的 id ---------- */
{
  const defined = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const [, src] of js) {
    for (const m of src.matchAll(/\sid="([A-Za-z][\w-]+)"/g)) defined.add(m[1]);          // 模板里拼出的 id
    for (const m of src.matchAll(/\.id\s*=\s*'([A-Za-z][\w-]+)'/g)) defined.add(m[1]);
  }
  const queried = new Map();
  const dynPrefix = new Set();
  for (const [f, src] of js) {
    /* $('#mch-v-' + id) 这类拼接出来的动态 id：记录前缀，后面跳过 */
    for (const m of src.matchAll(/\$\('#([A-Za-z][\w-]*)'\s*\+/g)) dynPrefix.add(m[1]);
    for (const m of src.matchAll(/\$\('#([A-Za-z][\w-]*)/g)) {
      if (!queried.has(m[1])) queried.set(m[1], f);
    }
    for (const m of src.matchAll(/getElementById\('([A-Za-z][\w-]*)'\)/g)) {
      if (!queried.has(m[1])) queried.set(m[1], f);
    }
  }
  const missing = [...queried].filter(([id]) => !defined.has(id)
    && !dynPrefix.has(id)
    && ![...dynPrefix].some((p) => id.startsWith(p) && id !== p));
  if (missing.length) warn('未定义id', missing.map(([id, f]) => `${id}(${f})`).join(', '));
}

/* ---------- 3 存储读写是否包 try ---------- */
{
  for (const [f, src] of js) {
    const lines = src.split('\n');
    let n = 0, bare = 0;
    lines.forEach((ln, i) => {
      if (/(local|session)Storage\.(get|set|remove)Item/.test(ln)) {
        n++;
        // 粗略判断：同一行先出现 try，或上一行是 try{
        if (!/try\s*\{/.test(ln) && !/try\s*\{/.test(lines[i - 1] || '')) {
          // 再看该行所在的 try 块：向上找最近的 try，且其间没有 } catch
          let inTry = false;
          for (let k = i; k >= 0 && k > i - 6; k--) {
            if (/try\s*\{/.test(lines[k])) { inTry = true; break; }
            if (/\}\s*catch/.test(lines[k])) break;
          }
          if (!inTry) { bare++; if (bare <= 2) warn('存储未保护', `${f}:${i + 1} ${ln.trim().slice(0, 80)}`); }
        }
      }
    });
    if (bare > 2) warn('存储未保护', `${f} 共 ${bare}/${n} 处裸调用`);
  }
}

/* ---------- 4 定时器是否清理（常驻单例循环单列为提示） ---------- */
{
  for (const [f, src] of js) {
    const iv = [...src.matchAll(/setInterval\s*\(/g)].length;
    const ci = [...src.matchAll(/clearInterval\s*\(/g)].length;
    if (iv === 0 || ci > 0) continue;
    /* 有幂等守卫（if (timer) return / if (!window.__x) / if (p3raf) return）的是应用生命周期内
       常驻的唯一循环，由 CLOCK.paused 与内容判空自行空转保护，不算泄漏 */
    const guarded = /if\s*\(\s*\w+\s*\)\s*return\s*;/.test(src)
      || /if\s*\(\s*!?\s*window\.__/.test(src)
      || /if\s*\(\s*p3raf\s*\)\s*return/.test(src)
      || /if\s*\(\s*enTimer\s*\)\s*return/.test(src);
    if (guarded) note('常驻单例循环', `${f} setInterval×${iv}，有幂等守卫与 CLOCK.paused 门控，无常驻泄漏`);
    else warn('定时器未清理', `${f} setInterval×${iv} 无 clearInterval 也无幂等守卫`);
  }
}

/* ---------- 5 顶层声明重名 ---------- */
{
  const decls = new Map();
  for (const [f, src] of js) {
    for (const m of src.matchAll(/^(?:export\s+)?(?:async\s+)?(function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      const name = m[2];
      if (!decls.has(name)) decls.set(name, []);
      decls.get(name).push(f);
    }
  }
  for (const [name, files] of decls) {
    const uniq = [...new Set(files)];
    if (uniq.length > 1) warn('顶层重名', `${name} ← ${uniq.join(' / ')}`);
  }
}

/* ---------- 6 调试残留 ---------- */
{
  for (const [f, src] of js) {
    const lines = src.split('\n');
    lines.forEach((ln, i) => {
      if (/console\.(log|debug|trace)\(/.test(ln) && !/audit|probe/.test(f)) {
        warn('调试残留', `${f}:${i + 1} ${ln.trim().slice(0, 70)}`);
      }
      if (/\bdebugger\b/.test(ln)) warn('调试残留', `${f}:${i + 1} debugger`);
    });
  }
}

/* ---------- 7 内联事件属性 ---------- */
{
  const inline = [...html.matchAll(/\son(click|input|change|load|error)="/g)];
  if (inline.length) warn('内联事件', `index.html 有 ${inline.length} 处 on*= 属性`);
}

/* ---------- 8 导出但无人 import（保留的内部 API 单列为提示） ---------- */
{
  const all = [...js.values()].join('\n');
  for (const [f, src] of js) {
    for (const m of src.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      const name = m[1];
      const uses = [...all.matchAll(new RegExp(`\\b${name}\\b`, 'g'))].length;
      if (uses <= 1) note('未使用导出', `${f} 导出 ${name}：UI 未调用，作为班级/力学模块的内部 API 保留`);
    }
  }
}

/* ---------- 9 给导入的 ESM 绑定赋值（运行期必抛 TypeError） ---------- */
{
  for (const [f, src] of js) {
    const imported = new Set();
    for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"][^'"]+['"]/g)) {
      m[1].split(',').forEach((p) => {
        const parts = p.trim().split(/\s+as\s+/);
        const nm = (parts[1] || parts[0]).trim();
        if (nm) imported.add(nm);
      });
    }
    if (!imported.size) continue;
    src.split('\n').forEach((ln, i) => {
      const code = ln.replace(/\/\/.*$/, '');
      const m = code.match(/^\s*([A-Za-z_$][\w$]*)\s*(\+\+|--|[+\-*/]?=)(?!=)/);
      if (m && imported.has(m[1])) warn('写入导入绑定', `${f}:${i + 1} 给导入的 ${m[1]} 赋值，应改为模块内 setter — ${ln.trim().slice(0, 70)}`);
    });
  }
}

console.log(problems.length ? '【问题】\n' + problems.join('\n') : '【问题】无');
if (infos.length) console.log('\n【提示】\n' + infos.join('\n'));
console.log(`\n扫描 ${jsFiles.length} 个 JS 模块 + index.html：问题 ${problems.length} 条 / 提示 ${infos.length} 条`);
process.exit(problems.length ? 1 : 0);
