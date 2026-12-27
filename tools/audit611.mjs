/* tools/audit611.mjs — 动态点击巡检：把四个视图里的按钮几乎点一遍，抓运行时异常与 console 报错
   用法： node tools/audit611.mjs [url]   （默认 http://127.0.0.1:5199/，需 9222 调试口）
   退出码：有异常/报错 → 1
*/
const url = process.argv[2] || 'http://127.0.0.1:5199/';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const errs = [];
const addErr = (kind, txt) => {
  const t = String(txt || '').split('\n')[0].slice(0, 220);
  if (!t) return;
  if (!errs.some(e => e.kind === kind && e.txt === t)) errs.push({ kind, txt: t });
};
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    const top = (d.stackTrace ? d.stackTrace.callFrames.slice(0, 4) : [])
      .map((f) => `${(f.url || '?').replace(/^.*\//, '')}:${(f.lineNumber || 0) + 1}`).join(' ← ');
    addErr('EXC', ((d.exception && d.exception.description) || d.text) + (top ? '  @ ' + top : ''));
  }
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
    addErr(m.params.type, m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') addErr('LOG', m.params.entry.text);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
});
await new Promise((r) => ws.addEventListener('open', r));
const send = (method, params = {}) => new Promise((r) => {
  const rid = ++id;
  pending.set(rid, r);
  ws.send(JSON.stringify({ id: rid, method, params }));
  setTimeout(() => { if (pending.has(rid)) { pending.delete(rid); r({ error: 'timeout' }); } }, 15000);
});
await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    addErr('EVAL', (r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return null;
  }
  return r.result ? r.result.value : r;
}
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await wait(3000);

await ev(`(function(){ window.__errs=[]; addEventListener('error', function(e){ try{ window.__errs.push((e.error&&e.error.stack)||e.message); }catch(_){} }); addEventListener('unhandledrejection', function(e){ try{ window.__errs.push('REJ '+(e.reason&&e.reason.stack||e.reason)); }catch(_){} }); return 1; })()`);
const clicks = { total: 0, noop: 0 };
/* 点一个元素（用真实的 click()，走同一套监听） */
async function clickSel(sel, idx = 0) {
  const r = await ev(`(function(){
    const el = document.querySelectorAll(${JSON.stringify(sel)})[${idx}];
    if (!el) return 'miss';
    if (el.disabled) return 'disabled';
    el.click(); return 'ok';
  })()`);
  clicks.total++;
  if (r === 'miss' || r === 'disabled') clicks.noop++;
  await wait(70);
  return r;
}
const views = ['chem', 'phy', 'mech', 'opt'];
const report = [];

for (const v of views) {
  const before = errs.length;
  await ev(`[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='${v}').click(); 1`);
  await wait(500);
  /* 依次点：分类按钮 → 器材/元件/药品 → 工具 → 操作按钮 → 参数微调 */
  const counts = {};
  const nCat = await ev(`document.querySelectorAll('#${v}-cats button').length`);
  for (let i = 0; i < Math.min(nCat || 0, 12); i++) await clickSel(`#${v}-cats button`, i);
  const nLib = await ev(`document.querySelectorAll('.lib-body .tool, .tool-grid .tool, #${v}-lib .tool').length`);
  for (let i = 0; i < Math.min(nLib || 0, 24); i++) await clickSel('.tool', i);
  const nTool = await ev(`document.querySelectorAll('.toolbar .toolbar-btn, .tbtn, .toolbtn').length`);
  for (let i = 0; i < Math.min(nTool || 0, 10); i++) await clickSel('.tbtn', i);
  const nOps = await ev(`document.querySelectorAll('#${v}-ops button').length`);
  for (let i = 0; i < Math.min(nOps || 0, 12); i++) await clickSel(`#${v}-ops button`, i);
  const nParam = await ev(`document.querySelectorAll('#${v}-params input, #${v}-params select').length`);
  counts.cat = nCat; counts.lib = nLib; counts.ops = nOps; counts.param = nParam;
  report.push({ view: v, ...counts, newErrors: errs.length - before });
}

/* 覆盖层：开 → 关，各视图都走一遍 */
for (const fn of ['openConsole', 'qzOpen', 'qsOpen', 'rpOpen']) {
  await ev(`try{ NB.api.${fn}(); 1 }catch(e){ 'ERR '+e.message }`);
  await wait(400);
  await ev(`(function(){
    const m=document.querySelector('#cf-mask.on,#qz-mask.on,#qs-mask.on,#rp-mask.on');
    if(!m) return 'no-mask';
    const x=m.querySelector('.x,.cf-close,.close');
    if(x) x.click();
    return 'ok';
  })()`);
  await wait(300);
}
/* 撤销 / 重做 / 清空 / 转电路图 等顶栏动作 */
for (const sel of ['#undo', '#redo', '#chem-clear', '[data-act="clear"]']) await clickSel(sel);

console.log('巡检统计：点击 ' + clicks.total + ' 次，未命中 ' + clicks.noop + ' 次');
for (const r of report) console.log(`  ${r.view}: 分类${r.cat} 器材${r.lib} 操作${r.ops} 参数${r.param} 新增报错${r.newErrors}`);
const stacks = await ev('JSON.stringify(window.__errs||[])');
console.log('\n--- 页面内堆栈 ---');
try { JSON.parse(stacks || '[]').forEach((x) => console.log(String(x).split('\n').slice(0,5).join('\n'))); } catch (e) { console.log(stacks); }
console.log('\n--- 运行时异常 / 报错 ---');
if (!errs.length) console.log('(none)');
else errs.forEach((e) => console.log(`[${e.kind}] ${e.txt}`));
process.exit(errs.length ? 1 : 0);
