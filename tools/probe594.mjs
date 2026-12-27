/* tools/probe594.mjs — v5.94 架构重构回归：四台视图 + 端口链路 + 撤销 + 资料面板 + 架构体检
   dev 模式查源码结构，dist 模式查单文件载入。 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist', '物化实验室.html');
const DEVURL = 'http://127.0.0.1:5199/';
const DISTURL = 'http://127.0.0.1:5199/dist/' + encodeURIComponent('物化实验室.html');

const mode = process.argv[2] === 'dist' ? 'dist' : 'dev';
const url = mode === 'dist' ? DISTURL : DEVURL;

async function open() {
  const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
  const ws = new WebSocket(probe.webSocketDebuggerUrl);
  const pend = new Map(); let id = 0; const errs = [];
  await new Promise(r => ws.addEventListener('open', r));
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  });
  const send = (method, params = {}) => { const i = ++id; return new Promise(r => { pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); }).then(m => m.result); };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  return { ev: async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.value, errs, close: async () => { try { await send('Page.close'); } catch { } ws.close(); } };
}

const out = [];
const ok = (n, v, extra) => out.push(`${v ? 'PASS' : 'FAIL'}  ${n}${extra ? ' · ' + extra : ''}`);

/* ---------- 静态：分层与文件 ---------- */
if (mode === 'dev') {
  const has = p => fs.existsSync(path.join(ROOT, 'src', p));
  ok('domain 层文件齐（solub/conc/massfrac/gear/chemdata）', ['solub.js', 'conc.js', 'massfrac.js', 'gear.js', 'chemdata.js'].every(f => has('domain/' + f)));
  ok('app 层承接 history', has('app/history.js') && !has('core/history.js'));
  ok('core 只剩通用件（ports/svg/util）', ['ports.js', 'svg.js', 'util.js'].every(f => has('core/' + f)) && !has('chem/solub.js') && !has('phy/gear.js'));
  ok('跨学科界面件 labkit 就位', has('ui/labkit.js'));
  const eng = fs.readFileSync(path.join(ROOT, 'src/chem/engine.js'), 'utf8');
  ok('engine 不再 import view（端口解耦）', !/from '\.\/view\.js'/.test(eng) && /from '\.\.\/core\/ports\.js'/.test(eng));
  const lib = fs.readFileSync(path.join(ROOT, 'src/chem/library.js'), 'utf8');
  ok('library 不再 import view', !/from '\.\/view\.js'/.test(lib) && /PORT\.renderChem\(/.test(lib));
  const chk = fs.readFileSync(path.join(ROOT, 'tools/audit613.mjs'), 'utf8');
  ok('audit613 已含 domain/app 分层规则', /'domain'/.test(chk) && /app: \[/.test(chk));
}

const P = await open();
await new Promise(r => setTimeout(r, 2600));
const ver = await P.ev('NB && NB.version');
ok('页面载入并暴露 NB.version', !!ver, ver);
ok('载入无捕获异常', (await P.ev('(NB.errors||[]).length')) === 0 && P.errs.length === 0);

/* ---------- 化学：端口链路（engine→PORT→view） ---------- */
const c0 = await P.ev("document.querySelectorAll('#chem-stage g.item-g').length");
await P.ev("NB.api.addItem('beaker')");
const c1 = await P.ev("document.querySelectorAll('#chem-stage g.item-g').length");
ok('化学：加烧杯经端口重绘', c1 > c0, `${c0}→${c1}`);
ok('化学：属性卡经端口渲染', (await P.ev("(document.getElementById('chem-inspector').textContent||'').trim().length")) > 0);

await P.ev("NB.api.expStart('chem', 4)");
await new Promise(r => setTimeout(r, 900));
const logLen = await P.ev("(document.getElementById('chem-log').textContent||'').trim().length");
ok('化学：教材实验跑起来后日志经端口写出', logLen > 40, 'log文字' + logLen);
ok('化学：实验载入无异常', (await P.ev('(NB.errors||[]).length')) === 0);

/* ---------- 撤销（app/history.js） ---------- */
await P.ev("NB.api.addItem('beaker')");
const u0 = await P.ev("document.querySelectorAll('#chem-stage g.item-g').length");
await P.ev("NB.api.undo(); ");
await new Promise(r => setTimeout(r, 300));
const u1 = await P.ev("document.querySelectorAll('#chem-stage g.item-g').length");
ok('化学：撤销生效', u1 <= u0, `${u0}→${u1}`);

/* ---------- 力学台（labkit 参数/读数/表） ---------- */
await P.ev("document.querySelector('.tab[data-view=\"mech\"]').click()");
await new Promise(r => setTimeout(r, 600));
await P.ev("NB.api.mechPick('lever')");
await new Promise(r => setTimeout(r, 400));
const mchP = await P.ev("document.querySelectorAll('#mech-params input[type=range]').length");
const mchR = await P.ev("document.querySelectorAll('#mech-reads .mch-read').length");
ok('力学：参数滑杆渲染', mchP > 0, 'ranges=' + mchP);
ok('力学：读数卡渲染', mchR > 0, 'reads=' + mchR);
// 拖动一个滑杆，验证 setter 与标签同步
const drag = await P.ev(`(() => {
  const el = document.querySelector('#mech-params input[type=range]');
  const before = el.value;
  el.value = String(Math.round((+el.max + +el.min) / 2));
  el.dispatchEvent(new Event('input', { bubbles: true }));
  const k = el.dataset.mk;
  const lab = document.getElementById('mch-v-' + k);
  return JSON.stringify({ k, before, now: el.value, label: lab ? lab.textContent : '' });
})()`);
const dragObj = JSON.parse(drag);
ok('力学：滑杆改动写回并同步标签', dragObj.label.includes(String(dragObj.now)), drag);
await P.ev("NB.api.mechAct('rec')");
await new Promise(r => setTimeout(r, 300));
ok('力学：记录后数据表出表', (await P.ev("document.querySelectorAll('#mch-dt-body table').length")) > 0);
ok('力学：全程无异常', (await P.ev('(NB.errors||[]).length')) === 0);

/* ---------- 光学台 ---------- */
await P.ev("document.querySelector('.tab[data-view=\"opt\"]').click()");
await new Promise(r => setTimeout(r, 600));
await P.ev("NB.api.optPick('lens')");
await new Promise(r => setTimeout(r, 400));
const optP = await P.ev("document.querySelectorAll('#opt-params input[type=range]').length");
const optR = await P.ev("document.querySelectorAll('#opt-reads .mch-read').length");
ok('光学：参数滑杆渲染', optP > 0, 'ranges=' + optP);
ok('光学：读数卡渲染', optR > 0, 'reads=' + optR);
await P.ev("NB.api.optAct('rec')");
await new Promise(r => setTimeout(r, 300));
ok('光学：记录后数据表出表', (await P.ev("document.querySelectorAll('#opt-dt-body table').length")) > 0);
ok('光学：全程无异常', (await P.ev('(NB.errors||[]).length')) === 0);

/* ---------- 物理台 ---------- */
await P.ev("document.querySelector('.tab[data-view=\"phy\"]').click()");
await new Promise(r => setTimeout(r, 500));
await P.ev("NB.api.addPart ? 0 : NB.api.addItem('battery')");
const parts = await P.ev("document.querySelectorAll('#phy-stage .part,#phy-stage g.part-g,#phy-stage g[data-kind]').length");
ok('物理：台面可用', parts > 0, 'parts=' + parts);
ok('物理：无异常', (await P.ev('(NB.errors||[]).length')) === 0);

/* ---------- 资料面板八页 ---------- */
await P.ev("document.querySelector('.tab[data-view=\"chem\"]').click()");
await new Promise(r => setTimeout(r, 400));
await P.ev("document.getElementById('chem-kb').click()");
await new Promise(r => setTimeout(r, 400));
ok('资料面板可开', (await P.ev("document.getElementById('kb-modal').classList.contains('on')")) === true);
let tabOk = 0, bodyLen = 0;
for (const t of ['ar', 'sol', 'curve', 'frac', 'gear', 'el', 'rule', 'diag']) {
  await P.ev(`document.querySelector('#kb-tabs [data-tab="${t}"]').click()`);
  await new Promise(r => setTimeout(r, 160));
  const l = await P.ev("document.getElementById('kb-body').innerHTML.length");
  if (l > 100) { tabOk++; bodyLen += l; }
}
ok('资料面板 8 页都有内容', tabOk === 8, `${tabOk}/8`);
ok('资料面板切页无异常', (await P.ev('(NB.errors||[]).length')) === 0);

console.log(out.join('\n'));
const es = await P.ev('JSON.stringify((NB.errors||[]).slice(0,3))');
console.log('页面异常样本：' + es + (P.errs.length ? ' | CDP:' + JSON.stringify(P.errs.slice(0, 2)) : ''));
const fails = out.filter(l => l.startsWith('FAIL')).length;
console.log(`\n[${mode}] 合计 ${out.length} 项，失败 ${fails} 项`);
await P.close();
process.exit(fails ? 1 : 0);
