/* 打包为单文件：node tools/build.mjs  →  dist/物化实验室.html（可直接双击打开） */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const entry = 'src/main.js';
const seen = new Set();
const order = [];

function stripImports(code) {
  return code
    .replace(/^import\s+'[^']+';\s*$/gm, '')
    .replace(/^import\s+[^;\n]*?from\s+'[^']+';\s*$/gm, '')
    .replace(/^export\s+\{[^}]*\};\s*$/gm, '')
    .replace(/^export\s+\{[^}]*\}\s+from\s+'[^']+';\s*$/gm, '')
    .replace(/^export\s+(function|const|let|var|class)\s+/gm, '$1 ');
}

function load(file) {
  const abs = path.resolve(root, file);
  if (seen.has(abs)) return;
  seen.add(abs);
  const raw = fs.readFileSync(abs, 'utf8');
  for (const m of raw.matchAll(/^import\s+'([^']+)';/gm)) {
    load(path.relative(root, path.resolve(path.dirname(abs), m[1])));
  }
  for (const m of raw.matchAll(/^import\s+[^;\n]*?from\s+'([^']+)';/gm)) {
    load(path.relative(root, path.resolve(path.dirname(abs), m[1])));
  }
  for (const m of raw.matchAll(/^export\s+\{[^}]*\}\s+from\s+'([^']+)';/gm)) {
    load(path.relative(root, path.resolve(path.dirname(abs), m[1])));
  }
  order.push({ file: path.relative(root, abs).replace(/\\/g, '/'), code: stripImports(raw) });
}

load(entry);

const cssFiles = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/href="(styles\/[^"]+\.css)"/g)]
  .map(m => m[1]);
const css = cssFiles.map(f => `/* ${f} */\n` + fs.readFileSync(path.join(root, f), 'utf8')).join('\n');

/* 护栏：单文件打包会把所有模块塞进同一作用域，顶层同名声明会互相覆盖（曾因此让"称取固体"整条功能崩溃） */
const declOwner = new Map();
const clash = [];
for (const o of order) {
  const seenInFile = new Set();
  for (const m of o.code.matchAll(/^(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
    const name = m[1];
    if (seenInFile.has(name)) continue;
    seenInFile.add(name);
    if (declOwner.has(name)) clash.push(`${name}：${declOwner.get(name)} 与 ${o.file}`);
    else declOwner.set(name, o.file);
  }
}
if (clash.length) {
  console.error('打包中止：顶层声明重名（单文件模式下会互相覆盖）\n  ' + clash.join('\n  '));
  process.exit(1);
}

const js = order.map(o => `/* ---- ${o.file} ---- */\n` + o.code).join('\n');

/* dist 的 <head> 直接取 index.html 的（去掉外链 CSS），避免两处各写一份 viewport/title 走样 */
const srcHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const headRaw = srcHtml.split('</head>')[0].replace(/^[\s\S]*?<head>/, '')
  .replace(/<link[^>]*href="styles\/[^"]*"[^>]*>\s*/g, '').trim();

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
${headRaw}
<style>
${css}
</style>
</head>
${fs.readFileSync(path.join(root, 'index.html'), 'utf8').split('</head>')[1].replace(/<script type="module"[\s\S]*?<\/script>/, '').replace(/<\/body>[\s\S]*$/, '').trim()}
<script>
${js}
</script>
</body>
</html>
`;

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', '物化实验室.html');
fs.writeFileSync(out, html);
console.log(`已打包 ${order.length} 个模块 → dist/物化实验室.html（${(Buffer.byteLength(html) / 1024).toFixed(1)} KB）`);
console.log('模块顺序：' + order.map(o => o.file).join(' → '));
