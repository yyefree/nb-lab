/* auditimports.mjs — ES Module 层面的两类硬错误检查
   1) import 了目标模块并不导出的名字（链接期就报 SyntaxError，整页白屏）
   2) 调用了「别的模块导出、但本文件没 import」的函数（运行到就 ReferenceError）
   build.mjs 是扁平拼接，这两类错在 dist 里都会被掩盖，只有多文件 index.html 会炸。 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve('src');
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(p);
  }
})(ROOT);

const info = new Map(); // file -> { exports:Set, imports:Map(name->from), text }
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  const exports = new Set();
  for (const m of text.matchAll(/export\s*\{([^}]*)\}/g)) {
    m[1].split(',').forEach(s => {
      const t = s.trim(); if (!t) return;
      exports.add(t.split(/\s+as\s+/).pop().trim());
    });
  }
  for (const m of text.matchAll(/export\s+(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)/g)) exports.add(m[1]);
  for (const m of text.matchAll(/export\s+(?:const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) exports.add(m[1]);
  const imports = new Map();
  for (const m of text.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    const from = m[2];
    m[1].split(',').forEach(s => {
      const t = s.trim(); if (!t) return;
      const local = t.split(/\s+as\s+/).pop().trim();
      imports.set(local, from);
    });
  }
  info.set(f, { exports, imports, text });
}

let problems = 0;
const lines = [];
// 检查 1
for (const [f, { imports }] of info) {
  for (const [name, from] of imports) {
    if (!from.startsWith('.')) continue;
    const tgt = path.resolve(path.dirname(f), from);
    if (!info.has(tgt)) { lines.push(`[缺模块] ${path.relative('.', f)}: import ${name} from '${from}' —— 文件不存在`); problems++; continue; }
    if (!info.get(tgt).exports.has(name)) {
      lines.push(`[导出不存在] ${path.relative('.', f)}: '${from}' 没有导出 ${name}`); problems++;
    }
  }
}
// 检查 2
const exportedAnywhere = new Map(); // name -> set(files)
for (const [f, { exports }] of info) for (const n of exports) {
  if (!exportedAnywhere.has(n)) exportedAnywhere.set(n, new Set());
  exportedAnywhere.get(n).add(path.relative('.', f));
}
for (const [f, { imports, exports, text }] of info) {
  const local = new Set([...imports.keys(), ...exports]);
  for (const m of text.matchAll(/\b(?:function\*?|class)\s+([A-Za-z_$][\w$]*)/g)) local.add(m[1]);
  for (const m of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) local.add(m[1]);
  const seen = new Set();
  for (const m of text.matchAll(/(^|[^.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) {
    const name = m[2];
    if (local.has(name) || seen.has(name)) continue;
    if (!exportedAnywhere.has(name)) continue; // 只查「别的模块导出过」的名字，噪音低
    seen.add(name);
    const line = text.slice(0, m.index).split('\n').length;
    lines.push(`[未导入] ${path.relative('.', f)}:${line} 调用 ${name}() —— 它由 ${[...exportedAnywhere.get(name)].join(',')} 导出，本文件没 import`);
    problems++;
  }
}
// 检查 3：文件内「调用了一个只存在于别的模块顶层、且本文件既没 import 也没声明」的名字
// （典型：engine.js 的 powerOn 没 export，view.js 却直接调 —— 扁平 dist 看不出，多文件必炸）
const definedAnywhere = new Map(); // name -> set(relfile)
for (const [f, { text }] of info) {
  const rel = path.relative('.', f);
  for (const m of text.matchAll(/^(?:export\s+)?(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)/gm)) {
    if (!definedAnywhere.has(m[1])) definedAnywhere.set(m[1], new Set());
    definedAnywhere.get(m[1]).add(rel);
  }
  for (const m of text.matchAll(/^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
    if (!definedAnywhere.has(m[1])) definedAnywhere.set(m[1], new Set());
    definedAnywhere.get(m[1]).add(rel);
  }
}
for (const [f, { imports, exports, text }] of info) {
  const rel = path.relative('.', f);
  const local = new Set([...imports.keys(), ...exports]);
  for (const m of text.matchAll(/\b(?:function\*?|class)\s+([A-Za-z_$][\w$]*)/g)) local.add(m[1]);
  for (const m of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) local.add(m[1]);
  for (const m of text.matchAll(/\(([^()]*)\)\s*(?:=>|\{)/g)) {          // 形参粗过滤，压噪音
    m[1].split(',').forEach(s => {
      const n = s.trim().replace(/=.*/s, '').replace(/^\.\.\./, '').trim();
      if (/^[A-Za-z_$][\w$]*$/.test(n)) local.add(n);
    });
  }
  const seen = new Set();
  for (const m of text.matchAll(/(^|[^.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) {
    const name = m[2];
    if (local.has(name) || seen.has(name)) continue;
    if (!definedAnywhere.has(name)) continue;
    seen.add(name);
    const line = text.slice(0, m.index).split('\n').length;
    lines.push(`[跨模块未导出] ${rel}:${line} 调用 ${name}() —— 它只在 ${[...definedAnywhere.get(name)].join(',')} 里定义（未 export / 未 import）`);
    problems++;
  }
}

console.log(problems ? lines.join('\n') + `\n--- 共 ${problems} 处` : '模块导入/导出自检通过：0 处问题');
