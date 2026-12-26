/* 静态检查跨模块引用：找出"使用了但既没声明也没 import"的名字 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.js')) files.push(p);
  }
})(path.join(root, 'src'));

const src = new Map(files.map(f => [f, fs.readFileSync(f, 'utf8')]));
const declaredOf = new Map();
const importedOf = new Map();

for (const [f, code] of src) {
  const decl = new Set();
  for (const m of code.matchAll(/^(?:export\s+)?(?:function|class)\s+([A-Za-z_$][\w$]*)/gm)) decl.add(m[1]);
  for (const m of code.matchAll(/^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) decl.add(m[1]);
  for (const m of code.matchAll(/^(?:export\s+)?(?:const|let|var)\s*\{([^}]+)\}/gm))
    m[1].split(',').forEach(x => decl.add(x.trim().split(':').pop().trim()));
  declaredOf.set(f, decl);
  const imp = new Set();
  for (const m of code.matchAll(/^import\s+\{([^}]+)\}\s+from/gm))
    m[1].split(',').forEach(x => imp.add(x.trim().split(/\s+as\s+/).pop().trim()));
  for (const m of code.matchAll(/^import\s+([A-Za-z_$][\w$]*)\s+from/gm)) imp.add(m[1]);
  importedOf.set(f, imp);
}

// 所有模块 export 出去的名字
const exportedBy = new Map();
for (const [f, code] of src) {
  const ex = new Set(declaredOf.get(f));
  for (const m of code.matchAll(/^export\s*\{([^}]+)\}/gm))
    m[1].split(',').forEach(x => ex.add(x.trim().split(/\s+as\s+/).pop().trim()));
  if (!/^export\s/m.test(code)) ex.clear();
  exportedBy.set(f, ex);
}

const allExported = new Set();
for (const s of exportedBy.values()) for (const n of s) allExported.add(n);

// 每个文件：检查所有 exported 名字是否被正确引用（出现使用但未 import）
let problems = 0;
for (const [f, code] of src) {
  const imp = importedOf.get(f), decl = declaredOf.get(f);
  const body = code.replace(/^import[\s\S]*?from\s+'[^']+';\s*$/gm, '');
  for (const name of allExported) {
    if (imp.has(name) || decl.has(name)) continue;
    if (!new RegExp(`(^|[^\\w$.])${name.replace(/\$/g, '\\$')}\\s*[(.]`, 'm').test(body) &&
        !new RegExp(`(^|[^\\w$.])${name.replace(/\$/g, '\\$')}(\\s*[,)\\]}]|\\s*$)`, 'm').test(body)) continue;
    console.log(`missing ${path.relative(root, f)} ← ${name}`);
    problems++;
  }
}
console.log(problems ? `共 ${problems} 处待补 import` : '跨模块引用完整');
