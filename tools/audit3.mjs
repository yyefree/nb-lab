/* audit3 — 找"只有打包成单文件才成立"的自由标识符引用
   （多文件 ES Module 下会 ReferenceError：导错/漏导入，单文件因共享作用域被掩盖）
   node tools/audit3.mjs */
import fs from 'fs';
import path from 'path';

const KW = new Set(('break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield await async of from as static get set true false null undefined NaN Infinity').split(' '));
const GLOBALS = new Set(('window document console Math JSON Object Array String Number Boolean Date RegExp Map Set WeakMap WeakSet Promise Error TypeError RangeError Symbol BigInt parseInt parseFloat isNaN isFinite setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame localStorage sessionStorage navigator location history alert confirm prompt performance structuredClone fetch Blob URL FileReader File URLSearchParams Intl encodeURIComponent decodeURIComponent encodeURI decodeURI escape unescape Uint8Array Float32Array Float64Array ArrayBuffer DataView Int8Array Uint16Array Uint32Array Int16Array Int32Array Uint8ClampedArray Event CustomEvent KeyboardEvent MouseEvent PointerEvent HTMLElement Element Node NodeList DocumentFragment FileList Image Audio Option SVGElement DOMParser XMLSerializer getComputedStyle matchMedia devicePixelRatio innerWidth innerHeight scrollY scrollX crypto queueMicrotask globalThis arguments module exports require process Buffer').split(' '));

const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f).replace(/\\/g, '/'); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js')) files.push(p); } })('src');
files.sort();

function strip(s) {
  /* 去掉注释与字符串/模板内容，保留代码骨架 */
  return s
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/`(?:\\[\s\S]|[^`\\])*`/g, '``')
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""');
}

const mods = new Map();
for (const f of files) {
  const raw = fs.readFileSync(f, 'utf8');
  const body = strip(raw);
  const imports = new Set();
  for (const m of raw.matchAll(/import\s*\{([^}]*)\}\s*from/g)) m[1].split(',').forEach(x => { const n = x.trim().split(/\s+as\s+/).pop().trim(); if (n) imports.add(n); });
  const declared = new Set();
  const addDecl = re => { for (const m of body.matchAll(re)) declared.add(m[1]); };
  addDecl(/(?:^|[^.\w$])(?:function|class)\s+([A-Za-z_$][\w$]*)/g);
  addDecl(/(?:^|[^.\w$])(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g);
  /* 一次声明多个 / 解构声明：把声明列表里每一项"等号左边"的标识符都收进来 */
  for (const m of body.matchAll(/(?:const|let|var)\s+([^\n;]+)/g)) {
    let depth = 0, piece = '';
    const take = t => { for (const id of t.matchAll(/[A-Za-z_$][\w$]*/g)) declared.add(id[0]); };
    for (const ch of m[1]) {
      if (ch === '{' || ch === '[' || ch === '(') depth++;
      else if (ch === '}' || ch === ']' || ch === ')') depth--;
      if (ch === ',' && depth === 0) { take(piece.split('=')[0]); piece = ''; } else piece += ch;
    }
    take(piece.split('=')[0]);
  }
  for (const m of body.matchAll(/\(([^()]*)\)\s*=>/g)) m[1].split(',').forEach(x => { const n = x.trim().split(/[=\s]/)[0]; if (n) declared.add(n); });
  for (const m of body.matchAll(/function[^(]*\(([^)]*)\)/g)) m[1].split(',').forEach(x => { const n = x.trim().split(/[=\s]/)[0]; if (n) declared.add(n); });
  for (const m of body.matchAll(/catch\s*\(\s*([\w$]+)/g)) declared.add(m[1]);
  for (const m of body.matchAll(/^\s*([A-Za-z_$][\w$]*)\s*[,}]/gm)) { /* 解构占位，忽略 */ }
  const used = new Set();
  for (const m of body.matchAll(/(^|[^.\w$])([A-Za-z_$][\w$]*)/g)) {
    const n = m[2];
    if (KW.has(n) || GLOBALS.has(n) || imports.has(n) || declared.has(n)) continue;
    used.add(n);
  }
  mods.set(f, { used, imports, declared });
}

/* 全工程的顶层声明集合（单文件模式下每个模块都能看见） */
const topLevel = new Set();
for (const [f, M] of mods) {
  const body = strip(fs.readFileSync(f, 'utf8'));
  for (const m of body.matchAll(/^(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) topLevel.add(m[1]);
}
let bad = 0;
for (const [f, M] of mods) {
  const ghosts = [...M.used].filter(n => topLevel.has(n));
  if (ghosts.length) {
    bad += ghosts.length;
    console.log(`${f}: 引用未导入的跨模块标识符 → ${ghosts.join(', ')}`);
  }
}
console.log(bad ? `\n共 ${bad} 处「只有单文件能跑」的引用` : '没有发现跨模块幽灵引用');
