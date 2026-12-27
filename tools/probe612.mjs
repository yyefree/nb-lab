/* tools/probe612.mjs — 化学器材库筛选回归：分类筛选 + 搜索过滤必须真正生效且不抛异常
   背景：interact.js 曾直接给导入的 let 绑定赋值（chemCat/chemQ），ESM 下抛
         TypeError: Assignment to constant variable.，导致化学分类与搜索完全失效。
   用法： node tools/probe612.mjs [url]    退出码：失败 → 1
*/
const url = process.argv[2] || 'http://127.0.0.1:5199/';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const errs = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    errs.push(((d.exception && d.exception.description) || d.text).split('\n')[0]);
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
  setTimeout(() => { if (pending.has(rid)) { pending.delete(rid); r({}); } }, 15000);
});
await send('Runtime.enable');
await send('Page.enable');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r && r.exceptionDetails) errs.push(((r.exceptionDetails.exception || {}).description) || r.exceptionDetails.text);
  return r && r.result ? r.result.value : undefined;
};
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await wait(2600);
await ev(`document.querySelector('.tab[data-view="chem"]').click()`);
await wait(700);

const rows = [];
const q = (sel) => `(function(){ var e=document.querySelector('${sel}'); return e? e.querySelectorAll('${sel === '#chem-tools' ? '.tool' : '.reagent'}').length : -1; })()`;
const check = (name, cond, extra = '') => { rows.push({ name, ok: !!cond, extra }); };

/* 1) 全部：器材 + 药品都有量 */
const nToolAll = await ev(q('#chem-tools'));
const nSpAll = await ev(q('#chem-reagents'));
check('全部视图 器材>0', nToolAll > 0, '器材 ' + nToolAll);
check('全部视图 药品>0', nSpAll > 0, '药品 ' + nSpAll);

/* 2) 分类：反应容器（vessel）→ 器材在、药品区隐藏 */
await ev(`document.querySelector('#chem-cats .lib-cat[data-cat="vessel"]').click()`);
await wait(300);
const nToolV = await ev(q('#chem-tools'));
const spWrapV = await ev(`(function(){var e=document.querySelector('#chem-reagents-wrap');return e?getComputedStyle(e).display:'?'})()`);
const catsOn = await ev(`document.querySelectorAll('#chem-cats .lib-cat.on, #chem-cats .lib-cat[aria-pressed="true"]').length`);
check('切换分类后仍渲染器材', nToolV > 0, '器材 ' + nToolV + '（全部时 ' + nToolAll + '）');
check('分类 vessel 下隐藏药品区', spWrapV === 'none' || spWrapV === '', 'display=' + spWrapV);

/* 3) 分类：气体药品（gas）→ 只有气体药品 */
await ev(`document.querySelector('#chem-cats .lib-cat[data-cat="gas"]').click()`);
await wait(300);
const nSpGas = await ev(q('#chem-reagents'));
const toolWrapG = await ev(`(function(){var e=document.querySelector('#chem-tools-wrap');return e?getComputedStyle(e).display:'?'})()`);
check('分类 gas 下有药品且少于全部', nSpGas > 0 && nSpGas < nSpAll, '药品 ' + nSpGas + ' / 全部 ' + nSpAll);
check('分类 gas 下隐藏器材区', toolWrapG === 'none', 'display=' + toolWrapG);

/* 4) 回到全部 + 搜索过滤 */
await ev(`document.querySelector('#chem-cats .lib-cat[data-cat="all"]').click()`);
await wait(250);
await ev(`(function(){var i=document.querySelector('#chem-search'); i.value='盐酸'; i.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()`);
await wait(350);
const nSpSearch = await ev(q('#chem-reagents'));
const firstNm = await ev(`(function(){var e=document.querySelector('#chem-reagents .reagent .nm');return e?e.textContent.trim():''})()`);
check('搜索“盐酸”后药品被过滤', nSpSearch > 0 && nSpSearch < nSpAll, '药品 ' + nSpSearch + ' / 全部 ' + nSpAll);
check('搜索命中项含关键词', /盐酸/.test(String(firstNm)), '首项 ' + firstNm);

/* 5) 搜索清空恢复 */
await ev(`(function(){var i=document.querySelector('#chem-search'); i.value=''; i.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()`);
await wait(350);
const nSpBack = await ev(q('#chem-reagents'));
check('清空搜索后恢复全部药品', nSpBack === nSpAll, '药品 ' + nSpBack + ' / ' + nSpAll);

/* 6) 全程无运行时异常 */
const uniqErr = [...new Set(errs)];
check('运行期无异常/console.error', uniqErr.length === 0, uniqErr.slice(0, 2).join(' | '));

const bad = rows.filter((r) => !r.ok);
console.log('化学器材库筛选回归：' + (rows.length - bad.length) + '/' + rows.length + ' 通过');
rows.forEach((r) => console.log(`  ${r.ok ? '✓' : '✗'} ${r.name}${r.extra ? ' — ' + r.extra : ''}`));
if (uniqErr.length) { console.log('\n异常：'); uniqErr.forEach((e) => console.log('  ' + e)); }
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
process.exit(bad.length ? 1 : 0);
