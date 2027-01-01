/* probe607.mjs — v5.87 光学第一批（反射 / 平面镜 / 折射 / 凸透镜 / 小孔成像）自检
   node tools/probe607.mjs [url]  （默认 http://127.0.0.1:5199/） */
const url = process.argv[2] || 'http://127.0.0.1:5199/';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const logs = [];
const pending = new Map();
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    logs.push('EXC ' + ((d.exception && d.exception.description) || d.text));
  }
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
});
await new Promise(r => ws.addEventListener('open', r));
const send = (method, params = {}) => new Promise(r => {
  const rid = ++id;
  pending.set(rid, r);
  ws.send(JSON.stringify({ id: rid, method, params }));
  setTimeout(() => { if (pending.has(rid)) { pending.delete(rid); r({ error: 'timeout' }); } }, 15000);
});
await send('Runtime.enable');
await send('Page.enable');
const wait = ms => new Promise(r => setTimeout(r, ms));
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __err: r.exceptionDetails.exception?.description || r.exceptionDetails.text };
  return r.result ? r.result.value : r;
}
await wait(3200);
await ev("try{localStorage.removeItem('nbQuest.v1')}catch(e){}; 1");
await ev('location.reload(); 1');
await wait(2600);

const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ' · ' + extra : ''));

/* 1. 启动与模型清单 */
check('页面启动', !!(await ev('NB.version')), await ev('NB.version'));
const models = await ev('Object.keys(NB.api.OPT)');
check('光学模型 ≥5 个（v5.97 起 13 个）', Array.isArray(models) && models.length >= 5, JSON.stringify(models));

/* 2. 光学视图与分类按钮 */
await ev("[...document.querySelectorAll('.tab')].find(t=>(t.dataset.view||'')==='opt').click(); 1");
await wait(400);
check('光学视图打开', await ev("document.querySelector('#view-opt').classList.contains('active')") === true);
check('分类按钮数 = 模型数', (await ev("document.querySelectorAll('#opt-cats .lib-cat').length")) === models.length, '目录=' + (await ev("document.querySelectorAll('#opt-cats .lib-cat').length")) + ' 模型=' + models.length);
check('四页签都在', (await ev("document.querySelectorAll('.tab').length")) === 4);

/* 3. 五个模型都能渲染 */
for (const m of ['reflect', 'mirror', 'refract', 'lens', 'pinhole']) {
  const r = await ev("(function(){NB.api.optPick('" + m + "',{});const s=document.querySelector('#opt-svg');"
    + "return {n:s.innerHTML.length, params:document.querySelectorAll('#opt-params input').length,"
    + " ops:document.querySelectorAll('#opt-ops button').length, reads:document.querySelectorAll('#opt-reads .mch-read').length};})()");
  check('模型 ' + m + ' 渲染', r && r.n > 400 && r.params >= 1 && r.ops >= 2 && r.reads === 3, JSON.stringify(r));
}

/* 4. 反射定律 */
const rf = await ev("(function(){NB.api.optPick('reflect',{inc:40});const a=NB.api.optCalc();"
  + "NB.api.optAct('emit');NB.api.optParam('inc',20);const b=NB.api.optCalc();"
  + "NB.api.optParam('inc',0);const c=NB.api.optCalc();NB.api.optParam('inc',70);const d=NB.api.optCalc();"
  + "return {a:a, b:b, c:c, d:d};})()");
check('40° 入射 → r = 40°', rf && rf.a.inc === 40 && rf.a.ref === 40, JSON.stringify(rf && rf.a));
check('20° 入射 → r = 20°', rf && rf.b.ref === 20, rf && rf.b.ref);
check('垂直入射 r = 0°', rf && rf.c.ref === 0, rf && rf.c.ref);
check('70° 入射 → r = 70°', rf && rf.d.ref === 70, rf && rf.d.ref);

/* 5. 平面镜成像：等距等大 */
const mi = await ev("(function(){NB.api.optPick('mirror',{d:0.5,h:0.3});const a=NB.api.optCalc();"
  + "NB.api.optParam('d',1);const b=NB.api.optCalc();NB.api.optParam('h',0.5);const c=NB.api.optCalc();"
  + "return {a:a,b:b,c:c};})()");
check('物像等距（0.5/0.5）', mi && mi.a.d === 0.5 && mi.a.dh === 0.5, JSON.stringify(mi && mi.a));
check('物距改 1 m 像距同步', mi && mi.b.dh === 1, mi && mi.b.dh);
check('物像等大（h′=h）', mi && mi.c.hh === mi.c.h && mi.c.hh === 0.5, JSON.stringify(mi && mi.c));

/* 6. 折射：r < i，且 n 越大 r 越小 */
const rfr = await ev("(function(){NB.api.optPick('refract',{inc:45,n:1.33});const a=NB.api.optCalc();"
  + "NB.api.optParam('n',1.5);const b=NB.api.optCalc();NB.api.optParam('inc',0);const c=NB.api.optCalc();"
  + "NB.api.optParam('inc',45);NB.api.optParam('n',1.33);return {a:a,b:b,c:c};})()");
check('45° 入水 → r≈32°', rfr && rfr.a.ref > 31 && rfr.a.ref < 33, rfr && rfr.a.ref);
check('r 总小于 i', rfr && rfr.a.ref < rfr.a.inc, rfr && JSON.stringify({ r: rfr.a.ref, i: rfr.a.inc }));
check('n=1.5 时 r 更小（≈28°）', rfr && rfr.b.ref < rfr.a.ref && rfr.b.ref > 27 && rfr.b.ref < 29, rfr && rfr.b.ref);
check('垂直入射不偏折', rfr && rfr.c.ref === 0, rfr && rfr.c.ref);

/* 7. 凸透镜成像公式 */
const ln = await ev("(function(){const f=(u)=>{NB.api.optPick('lens',{f:10,u:u});return NB.api.optCalc();};"
  + "return {a:f(30), b:f(20), c:f(15), d:f(10), e:f(6), g:f(5)};})()");
check('u=30 → v=15 缩小实像', ln && Math.abs(ln.a.v - 15) < 0.01 && ln.a.kind.indexOf('缩小') > -1, JSON.stringify(ln && ln.a));
check('u=20 → v=20 等大实像', ln && Math.abs(ln.b.v - 20) < 0.01 && Math.abs(ln.b.mag - 1) < 0.01, JSON.stringify(ln && ln.b));
check('u=15 → v=30 放大实像', ln && Math.abs(ln.c.v - 30) < 0.01 && ln.c.kind.indexOf('放大') > -1, JSON.stringify(ln && ln.c));
check('u=f 不成像', ln && ln.d.none === true, JSON.stringify(ln && ln.d));
check('u<f 正立放大虚像', ln && ln.e.kind.indexOf('虚像') > -1 && ln.e.mag > 1, JSON.stringify(ln && ln.e));
check('u=5 虚像放大率变小（越靠近焦点像越大）', ln && ln.g.mag < ln.e.mag, JSON.stringify({ m5: ln && ln.g.mag, m6: ln && ln.e.mag }));
check('分区判定 u>2f', ln && ln.a.zone === 'u > 2f', ln && ln.a.zone);

/* 8. 小孔成像 */
const ph = await ev("(function(){NB.api.optPick('pinhole',{H:4,u:15,v:15});const a=NB.api.optCalc();"
  + "NB.api.optParam('v',30);const b=NB.api.optCalc();NB.api.optParam('u',30);const c=NB.api.optCalc();"
  + "return {a:a,b:b,c:c};})()");
check('u=v → 像高等于物高', ph && Math.abs(ph.a.hi - 4) < 0.01, ph && ph.a.hi);
check('v 加倍 → 像高 8 cm', ph && Math.abs(ph.b.hi - 8) < 0.01, ph && ph.b.hi);
check('u=v=30 → 像高回到 4 cm', ph && Math.abs(ph.c.hi - 4) < 0.01, ph && ph.c.hi);

/* 9. 记录 / CSV */
await ev("NB.api.optClearRows();NB.api.optPick('reflect',{inc:40});NB.api.optAct('emit');NB.api.optAct('rec');"
  + "NB.api.optPick('lens',{f:10,u:30});NB.api.optAct('place');NB.api.optAct('adjust');NB.api.optAct('rec');"
  + "NB.api.optPick('pinhole',{H:4,u:15,v:15});NB.api.optAct('light');NB.api.optAct('observe');NB.api.optAct('rec');1");
const rec = await ev("(function(){const csv=NB.api.optCSV();return {rows:NB.api.O.rows.length,lines:csv.split('\\n').length,"
  + "hasR:csv.indexOf('r=')>-1, hasV:csv.indexOf('v=')>-1, hasHi:csv.indexOf('h′')>-1};})()");
check('三个模型各记 1 组', rec && rec.rows === 3, JSON.stringify(rec));
check('CSV 含 r / v / h′', rec && rec.hasR && rec.hasV && rec.hasHi && rec.lines === 4, JSON.stringify(rec));

/* 10. 模板 / 闯关 / 题库 */
const cat = await ev("({opt:(NB.catalog.opt||[]).length, mech:(NB.catalog.mech||[]).length, phy:(NB.catalog.phy||[]).length, chem:(NB.catalog.chem||[]).length})");
check('光学模板 ≥8 个（v5.97 起 17、v5.122 起 18）', cat && cat.opt >= 8, JSON.stringify(cat));
const qs = await ev("({opt:(NB.api.QUESTS.opt||[]).length, mech:(NB.api.QUESTS.mech||[]).length, bank:NB.api.qzCount()})");
check('光与热闯关 4 关（v5.122 起）', qs && qs.opt === 4, JSON.stringify(qs));
check('题库 271 道', qs && qs.bank === 271, qs && qs.bank);
const draw = await ev("(function(){NB.api.qsOpen('opt');const lv=NB.api.QUESTS.opt[0];const one=NB.api.qsDraw('opt',lv);"
  + "return {n:one.length, subs:[...new Set(one.map(q=>q.sub))], chs:[...new Set(one.map(q=>q.ch))]};})()");
check('光现象关能抽到光学题', draw && draw.n > 0 && draw.subs[0] === 'opt', JSON.stringify(draw));
await ev("NB.api.qsClose();1");

/* 11. 教材模板可启动并推进 */
const run = await ev("(function(){const list=NB.api.EXPS.opt||[];const i=list.findIndex(e=>e.name.indexOf('光的反射规律')>-1);"
  + "NB.api.openDrawer('opt');NB.api.expStart('opt', i<0?0:i);NB.api.expTick();"
  + "NB.api.optAct('emit');NB.api.expTick();NB.api.expTick();"
  + "return {i:i, view:NB.api.EXP.view, total:(NB.api.EXP.def&&NB.api.EXP.def.steps||[]).length, step:NB.api.EXP.step};})()");
check('反射模板可启动', run && run.i > -1 && run.view === 'opt' && run.total === 5, JSON.stringify(run));
check('反射模板步骤推进', run && run.step >= 2, run && run.step);

/* 12. 报告含光学数据 */
const rp = await ev("(function(){NB.api.rpOpen('opt');const md=NB.api.rpMarkdown();"
  + "return {hasOpt:md.indexOf('物理光与热')>-1, hasR:md.indexOf('反射角')>-1||md.indexOf('r =')>-1, len:md.length};})()");
check('报告学科为物理光与热', rp && rp.hasOpt === true, JSON.stringify(rp));
check('报告含光学读数', rp && rp.hasR === true && rp.len > 200, rp && rp.len);
await ev("NB.api.rpClose();1");

/* 13. 手机视口 */
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await wait(500);
const mob = await ev("(function(){NB.api.optPick('lens',{});const sl=document.querySelector('#opt-params input');"
  + "const r=sl?sl.getBoundingClientRect():null;return {w:Math.round(r?r.width:0), h:Math.round(r?r.height:0),"
  + " overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,"
  + " cats:document.querySelectorAll('#opt-cats .lib-cat').length};})()");
check('手机滑杆可点（高≥28）', mob && mob.h >= 28, JSON.stringify(mob));
check('手机无横向溢出', mob && mob.overflow <= 0, mob && mob.overflow);
await send('Emulation.clearDeviceMetricsOverride');

/* 14. 无异常 */
await wait(400);
check('运行期间无 JS 异常', logs.length === 0, logs.slice(0, 3).join(' | '));

console.log('\n=== v5.87 光学第一批自检 ===');
ok.forEach(s => console.log('  ✓ ' + s));
bad.forEach(s => console.log('  ✗ ' + s));
console.log('通过 ' + ok.length + '/' + (ok.length + bad.length));
process.exit(bad.length ? 1 : 0);

