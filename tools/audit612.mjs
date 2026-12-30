/* tools/audit612.mjs — 深度审查（静态卫生 + 运行时泄漏/残留）
   静态：
     S1 隐式全局赋值（未声明变量被赋值 → 严格模式下抛 ReferenceError / 非严格下污染 window）
     S2 同一元素上重复绑定同名事件（视图来回切换时容易叠监听）
     S3 localStorage 键名读写不成对（写了没人读 / 读了没人写）
     S4 CSS 里定义但 JS/HTML 从未使用的类（可清理的死样式）
   运行时（CDP）：
     R1 四视图来回切换 12 轮：DOM 节点数不膨胀、事件监听数不膨胀、无异常
     R2 覆盖层全开全关两轮：状态类残留为 0
     R3 localStorage 各键体积与 JSON 可解析性
     R4 反复添加/移除器材 30 次：回到起点、无异常
   用法： node tools/audit612.mjs [url]      退出码：有问题 → 1
*/
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
};
const jsFiles = walk('src').filter((f) => f.endsWith('.js'));
const cssFiles = walk('styles').filter((f) => f.endsWith('.css'));
const html = read('index.html');
const problems = [];
const infos = [];
const bad = (t, m) => problems.push(`[${t}] ${m}`);
const note = (t, m) => infos.push(`[${t}] ${m}`);

/* 去掉注释/字符串/模板，保留换行以便报告行号 */
const keepNl = (s) => s.replace(/[^\n]/g, ' ');
const strip = (src) => src
  .replace(/`(?:\\[\s\S]|[^`\\])*`/g, keepNl)
  .replace(/'(?:\\.|[^'\\\n])*'/g, "''")
  .replace(/"(?:\\.|[^"\\\n])*"/g, "''")
  .replace(/\/\*[\s\S]*?\*\//g, keepNl)
  .replace(/\/\/[^\n]*/g, '');

/* 状态机遮罩：把注释、字符串、模板字符串正文替换成空格（保留换行），只留可执行代码。
   用栈跟踪「代码 / 模板」两种状态，模板里的 ${...} 会重新进入代码状态，可正确处理嵌套。 */
function codeOnly(src) {
  const out = src.split('');
  const blank = (k) => { if (out[k] !== '\n') out[k] = ' '; };
  const stack = [{ t: 'code', d: 0 }];
  let i = 0;
  while (i < src.length) {
    const top = stack[stack.length - 1];
    const c = src[i], nx = src[i + 1];
    if (top.t === 'code') {
      if (c === '/' && nx === '/') { while (i < src.length && src[i] !== '\n') blank(i++); continue; }
      if (c === '/' && nx === '*') { blank(i++); blank(i++); while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) blank(i++); blank(i++); blank(i++); continue; }
      if (c === "'" || c === '"') { const q = c; blank(i++); while (i < src.length && src[i] !== q) { if (src[i] === '\\') blank(i++); blank(i++); } blank(i++); continue; }
      if (c === '`') { stack.push({ t: 'tpl' }); blank(i++); continue; }
      if (c === '{') { top.d++; i++; continue; }
      if (c === '}') { if (stack.length > 1 && top.d === 0) { stack.pop(); blank(i++); continue; } top.d--; i++; continue; }
      i++; continue;
    }
    if (c === '\\') { blank(i++); blank(i++); continue; }
    if (c === '`') { stack.pop(); blank(i++); continue; }
    if (c === '$' && nx === '{') { blank(i++); blank(i++); stack.push({ t: 'code', d: 0 }); continue; }
    blank(i++);
  }
  return out.join('');
}

/* ---------- S1 隐式全局赋值 ---------- */
{
  for (const f of jsFiles) {
    const raw = read(f);
    const clean = codeOnly(raw);
    const lines = clean.split('\n');
    const rawLines = raw.split('\n');
    const declared = new Set();
    /* 声明（含 let a = 1, b = 2 这种逗号连写） */
    for (const m of raw.matchAll(/\b(?:const|let|var)\s+([^;{}]+)/g)) {
      m[1].split(',').forEach((p) => {
        /* 解构声明 `let [A, B, C] = h` 拆开后首段带 "["、末段带 "]"（如 "H] = h"），
           两头都要剥掉，否则末位变量会被误报成隐式全局（license.js 的 SHA-256 就踩过） */
        const n = p.split('=')[0].trim().replace(/^[[{]/, '').replace(/[\]}]$/, '');
        if (/^[A-Za-z_$][\w$]*$/.test(n)) declared.add(n);
      });
    }
    for (const m of raw.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)/g)) declared.add(m[1]);
    for (const m of raw.matchAll(/\bclass\s+([A-Za-z_$][\w$]*)/g)) declared.add(m[1]);
    for (const m of raw.matchAll(/import\s*\{([^}]+)\}/g))
      m[1].split(',').forEach((p) => { const n = p.trim().split(/\s+as\s+/).pop().trim(); if (n) declared.add(n); });
    for (const m of raw.matchAll(/import\s+([A-Za-z_$][\w$]*)\s+from/g)) declared.add(m[1]);
    /* 函数/箭头函数参数 */
    for (const m of raw.matchAll(/([A-Za-z_$][\w$]*)\s*=>/g)) declared.add(m[1]);
    for (const m of raw.matchAll(/\(([^()]*)\)\s*=>/g))
      m[1].split(',').forEach((p) => { const n = p.trim().split('=')[0].trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) declared.add(n); });
    for (const m of raw.matchAll(/\bfunction\s*[\w$]*\s*\(([^)]*)\)/g))
      m[1].split(',').forEach((p) => { const n = p.trim().split('=')[0].trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) declared.add(n); });
    for (const m of raw.matchAll(/\b(?:catch|for)\s*\(([^)]*)\)/g)) {
      m[1].split(/[\s;,]+/).forEach((p) => { const n = p.replace(/^(const|let|var)\s+/, '').trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) declared.add(n); });
    }
    lines.forEach((ln, i) => {
      const m = ln.match(/^\s*([A-Za-z_$][\w$]*)\s*(\+\+|--|[+\-*/]?=)(?!=)/);
      if (!m) return;
      const name = m[1];
      if (declared.has(name)) return;
      if (/^(window|document|globalThis|self|top|parent|location|navigator|localStorage|sessionStorage)$/.test(name)) return;
      bad('隐式全局赋值', `${f}:${i + 1} ${rawLines[i].trim().slice(0, 80)}`);
    });
  }
}

/* ---------- S2 同一元素重复绑定同名事件 ---------- */
{
  for (const f of jsFiles) {
    const raw = read(f);
    const seen = new Map();
    for (const m of raw.matchAll(/\$\$?\('([^']+)'\)\.addEventListener\('(\w+)'/g)) {
      const k = m[1] + '|' + m[2];
      if (!seen.has(k)) seen.set(k, []);
      seen.get(k).push((raw.slice(0, m.index).match(/\n/g) || []).length + 1);
    }
    for (const [k, lines] of seen) {
      if (lines.length > 1) note('重复绑定风险', `${f} ${k} 绑定了 ${lines.length} 次（行 ${lines.join(',')}），确认不在同一元素上重复挂`);
    }
  }
}

/* ---------- S3 localStorage 键读写成对 ---------- */
{
  const keys = new Map();
  for (const f of jsFiles) {
    const raw = read(f);
    for (const m of raw.matchAll(/(?:local|session)Storage\.(\w+)\(\s*'([^']+)'/g)) {
      const [, op, key] = m;
      if (!keys.has(key)) keys.set(key, { get: 0, set: 0, file: f });
      const rec = keys.get(key);
      if (op === 'getItem') rec.get++;
      else if (op === 'setItem') rec.set++;
    }
  }
  for (const [key, r] of keys) {
    if (r.set > 0 && r.get === 0) bad('存储只写不读', `${key}（${r.file}）写了 ${r.set} 次却从不读取`);
    if (r.get > 0 && r.set === 0) note('存储只读不写', `${key}（${r.file}）读了 ${r.get} 次但本工程内无写入（可能由旧版本数据提供）`);
  }
}

/* ---------- S4 未使用的 CSS 类 ---------- */
{
  const allCode = jsFiles.map(read).join('\n') + html;
  const unused = [];
  for (const f of cssFiles) {
    const css = read(f);
    for (const m of css.matchAll(/\.([a-z][a-z0-9-]{2,})/g)) {
      const cls = m[1];
      if (unused.some((u) => u.cls === cls)) continue;
      /* 动态拼接的类名（如 `lvk${q.lv}`、'lvk' + i）只出现词干，按词干判断 */
      const stem = cls.replace(/\d+$/, '');
      const used = allCode.includes(cls) || (stem !== cls && stem.length >= 3 && allCode.includes(stem));
      if (!used) unused.push({ cls, file: f });
    }
  }
  if (unused.length) note('未使用类', `${unused.length} 个 CSS 类在 JS/HTML 里找不到：${unused.slice(0, 12).map((u) => u.cls).join(', ')}${unused.length > 12 ? ' …' : ''}`);
}

/* ================= 运行时 ================= */
const url = process.argv[2] || 'http://127.0.0.1:5199/';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then((r) => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const errs = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    errs.push(String((d.exception && d.exception.description) || d.text).split('\n')[0]);
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    errs.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').split('\n')[0]);
  }
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
});
await new Promise((r) => ws.addEventListener('open', r));
const send = (method, params = {}) => new Promise((r) => {
  const rid = ++id;
  pending.set(rid, r);
  ws.send(JSON.stringify({ id: rid, method, params }));
  setTimeout(() => { if (pending.has(rid)) { pending.delete(rid); r({}); } }, 20000);
});
await send('Runtime.enable');
await send('Page.enable');
await send('Performance.enable');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r && r.exceptionDetails) errs.push(String((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text).split('\n')[0]);
  return r && r.result ? r.result.value : undefined;
};
const metrics = async () => {
  const r = await send('Performance.getMetrics');
  const o = {};
  (r.metrics || []).forEach((m) => { o[m.name] = m.value; });
  return o;
};
await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
await wait(2800);

const rows = [];
const check = (name, ok, extra = '') => rows.push({ name, ok: !!ok, extra });

/* R1 视图反复切换 12 轮 */
const domCount = () => ev(`document.querySelectorAll('body *').length`);
const openView = (v) => ev(`(function(){var t=document.querySelector('.tab[data-view="${v}"]'); if(t)t.click(); return 1;})()`);
await openView('chem');
await wait(500);
const n0 = await domCount();
const m0 = await metrics();
for (let i = 0; i < 3; i++) {
  for (const v of ['phy', 'mech', 'opt', 'chem']) { await openView(v); await wait(180); }
}
await wait(600);
const n1 = await domCount();
const m1 = await metrics();
const lsn = (m) => m.JSEventListeners || 0;
check('12 轮视图切换后 DOM 节点不膨胀', n1 <= n0 * 1.08 + 20, `${n0} → ${n1}`);
check('12 轮视图切换后事件监听不膨胀', lsn(m1) <= lsn(m0) * 1.08 + 15, `${lsn(m0)} → ${lsn(m1)}`);

/* R2 覆盖层全开全关两轮 */
const masks = ['qz-mask', 'qs-mask', 'rp-mask', 'cf-mask', 'drawer', 'kb-modal', 'bal-modal', 'curve-panel'];
const toggleAll = (on) => ev(`(function(){var ids=${JSON.stringify(masks)}; ids.forEach(function(k){var e=document.getElementById(k); if(e) e.classList.toggle('on', ${on});}); return ids.filter(function(k){var e=document.getElementById(k);return e&&e.classList.contains('on')}).length;})()`);
for (let round = 0; round < 2; round++) { await toggleAll(true); await wait(200); await toggleAll(false); await wait(250); }
const residue = await ev(`(function(){var ids=${JSON.stringify(masks)}; return ids.filter(function(k){var e=document.getElementById(k);return e&&e.classList.contains('on')}).length;})()`);
check('覆盖层开关两轮后状态残留为 0', residue === 0, `残留 ${residue}`);

/* R3 localStorage 体积 */
const stores = await ev(`(function(){var o={},bad=[]; for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i),v=localStorage.getItem(k)||''; o[k]=v.length; var t=v.trim().charAt(0); if(t==='{'||t==='['){ try{JSON.parse(v);}catch(e){bad.push(k);} } } return JSON.stringify({keys:o,bad:bad});})()`);
let st = { keys: {}, bad: [] };
try { st = JSON.parse(stores || '{}'); } catch (e) { }
const stKeys = Object.keys(st.keys || {});
check('localStorage 全部键可 JSON 解析', (st.bad || []).length === 0, (st.bad || []).join(',') || `${stKeys.length} 键`);
const total = stKeys.reduce((a, k) => a + (st.keys[k] || 0), 0);
if (total > 1024 * 1024) bad('存储过大', `localStorage 合计 ${(total / 1024).toFixed(0)} KB：${stKeys.map((k) => k + '=' + st.keys[k]).join(', ')}`);
else note('存储占用', `${stKeys.length} 键 / 合计 ${(total / 1024).toFixed(1)} KB（${stKeys.join(', ')}）`);

/* R4 反复增删器材 30 次 */
await openView('chem');
await wait(400);
const cntItems = () => ev(`document.querySelectorAll('#chem-stage g.item-g').length`);
const startN = await cntItems();
let added = 0;
for (let i = 0; i < 15; i++) {
  const ok = await ev(`(function(){ try{ NB.api.addItem('beaker'); return 1; }catch(e){ return 0; } })()`);
  if (ok) added++;
  await wait(60);
}
const afterAdd = await cntItems();
await ev(`(function(){ var b=document.querySelector('#chem-clear'); if(b) b.click(); return 1; })()`);
await wait(500);
const afterClear = await cntItems();
check('添加器材后画布元素增加', added > 0 && afterAdd > startN, `起点 ${startN} → 加 ${added} 件后 ${afterAdd}`);
check('清空后回到无器材状态', afterClear === 0 || afterClear <= startN, `清空后 ${afterClear}`);

/* R5 全局错误兜底：人造一条未捕获异常，必须被 NB.errors 记录且页面不崩 */
const guardBefore = await ev(`Array.isArray(window.NB && NB.errors) ? NB.errors.length : -1`);
await ev(`(function(){ setTimeout(function(){ throw new Error('audit612-probe'); }, 0); window.dispatchEvent(new ErrorEvent('error', { message: 'audit612-probe', error: new Error('audit612-probe') })); return 1; })()`);
await wait(400);
const guardAfter = await ev(`(function(){ if(!window.NB || !Array.isArray(NB.errors)) return -1; return NB.errors.filter(function(e){ return /audit612-probe/.test(e.msg); }).length; })()`);
const guardAlive = await ev(`(function(){ return !!(window.NB && window.NB.api && typeof NB.api.addItem === 'function'); })()`);
check('错误兜底已安装（NB.errors 为数组）', guardBefore >= 0, `记录 ${guardBefore} 条`);
check('未捕获异常被记录进 NB.errors', guardAfter >= 1, `命中 ${guardAfter} 条`);
check('记录异常后应用仍可用', guardAlive === true);

/* 汇总 */
const uniqErr = [...new Set(errs)].filter(Boolean).filter((e) => !/audit612-probe/.test(e));
check('全程无运行时异常', uniqErr.length === 0, uniqErr.slice(0, 3).join(' | '));

const badRows = rows.filter((r) => !r.ok);
console.log('【运行时】' + (rows.length - badRows.length) + '/' + rows.length + ' 通过');
rows.forEach((r) => console.log(`  ${r.ok ? '✓' : '✗'} ${r.name}${r.extra ? ' — ' + r.extra : ''}`));
if (uniqErr.length) { console.log('\n异常：'); uniqErr.forEach((e) => console.log('  ' + e)); }
console.log('\n【静态】问题 ' + problems.length + ' / 提示 ' + infos.length);
problems.forEach((p) => console.log('  ✗ ' + p));
infos.forEach((p) => console.log('  · ' + p));
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
process.exit(problems.length || badRows.length ? 1 : 0);

