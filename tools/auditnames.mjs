/* auditnames.mjs — 静态找「用了但没声明/没导入」的标识符（ES Module 下会 ReferenceError）
   用法: node tools/auditnames.mjs */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve('src');
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(p);
  }
})(ROOT);

const GLOBALS = new Set(('window document console Math JSON Object Array String Number Boolean Date RegExp Error Map Set Promise ' +
  'parseInt parseFloat isNaN isFinite setTimeout setInterval clearTimeout clearInterval requestAnimationFrame cancelAnimationFrame ' +
  'localStorage sessionStorage fetch FileReader Blob URL Image Path2D SVGElement Element Node HTMLElement Event CustomEvent ' +
  'navigator location alert confirm prompt CSS CSSStyleSheet DOMRect Intl Symbol Reflect Proxy WeakMap Uint8Array Uint32Array Float32Array Float64Array ' +
  'ArrayBuffer DataView TextEncoder TextDecoder btoa atob queueMicrotask structuredClone performance screen history').split(/\s+/));

const report = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const declared = new Set();
  // 导入
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from/g)) {
    m[1].split(',').forEach(s => { const n = s.trim().split(/\s+as\s+/).pop().trim(); if (n) declared.add(n); });
  }
  for (const m of src.matchAll(/import\s+([A-Za-z_$][\w$]*)\s+from/g)) declared.add(m[1]);
  // 声明
  for (const m of src.matchAll(/\b(?:function\*?|class)\s+([A-Za-z_$][\w$]*)/g)) declared.add(m[1]);
  for (const m of src.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) declared.add(m[1]);
  // 解构声明 const { a, b: c } = / const [a, b] =
  for (const m of src.matchAll(/\b(?:const|let|var)\s*\{([^}]*)\}\s*=/g)) {
    m[1].split(',').forEach(s => { const n = s.split(':').pop().trim().replace(/=.*/, '').trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) declared.add(n); });
  }
  for (const m of src.matchAll(/\b(?:const|let|var)\s*\[([^\]]*)\]\s*=/g)) {
    m[1].split(',').forEach(s => { const n = s.trim().replace(/=.*/, '').trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) declared.add(n); });
  }
  // export { ... } 里列出的本地名
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) {
    m[1].split(',').forEach(s => { const n = s.trim().split(/\s+as\s+/)[0].trim(); if (n) declared.add(n); });
  }
  // 函数参数（粗粒度：把所有形参名也当已声明，避免误报）
  for (const m of src.matchAll(/\(([^()]*)\)\s*(?:=>|\{)/g)) {
    m[1].split(',').forEach(s => {
      const n = s.trim().replace(/=.*/s, '').replace(/^\.\.\./, '').trim();
      if (/^[A-Za-z_$][\w$]*$/.test(n)) declared.add(n);
    });
  }
  // 单个形参箭头函数 x =>
  for (const m of src.matchAll(/([A-Za-z_$][\w$]*)\s*=>/g)) declared.add(m[1]);
  // for (const x of ...) 已在 const 规则里；catch (e)
  for (const m of src.matchAll(/catch\s*\(\s*([A-Za-z_$][\w$]*)/g)) declared.add(m[1]);

  // 使用：非属性访问的标识符
  const used = new Map();
  const re = /(^|[^.\w$'"`])([A-Za-z_$][\w$]*)/g;
  let mm;
  while ((mm = re.exec(src))) {
    const name = mm[2];
    if (!used.has(name)) {
      const line = src.slice(0, mm.index).split('\n').length;
      used.set(name, line);
    }
  }
  const missing = [];
  for (const [name, line] of used) {
    if (declared.has(name) || GLOBALS.has(name)) continue;
    // 跳过对象字面量键 `name:` 与字符串/关键字
    const kw = /^(if|else|for|while|do|return|typeof|new|delete|void|in|of|instanceof|this|true|false|null|undefined|switch|case|default|break|continue|try|catch|finally|throw|class|function|const|let|var|import|export|from|as|async|await|yield|super|extends|static|get|set)$/;
    if (kw.test(name)) continue;
    missing.push(name + '@' + line);
  }
  if (missing.length) report.push(path.relative('.', f) + ' -> ' + missing.join(', '));
}
console.log(report.length ? report.join('\n') : 'no suspicious identifier');
