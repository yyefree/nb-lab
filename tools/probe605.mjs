/* probe605.mjs — v5.85 力学第二批（斜面 / 固体压强 / 液体压强）自检
   node tools/probe605.mjs [url]  （默认 http://127.0.0.1:5199/） */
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
await wait(3500);
await ev("try{localStorage.removeItem('nbQuest.v1')}catch(e){}; 1");
await ev('location.reload(); 1');
await wait(2800);

const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ' · ' + extra : ''));

/* 1. 版本与 API */
const ver = await ev('NB.version');
check('页面启动', !!ver, ver);
const api = await ev('[!!NB.api.mechCalc,!!NB.api.mechPick,!!NB.api.MECH,!!NB.api.buildMechUI,!!NB.api.mechCSV]');
check('力学 API 已挂载', Array.isArray(api) && api.every(Boolean), JSON.stringify(api));
const models8 = await ev('Object.keys(NB.api.MECH)');
check('力学模型 ≥8 个', Array.isArray(models8) && models8.length >= 8, JSON.stringify(models8));

/* 2. 切到力学视图 */
await ev("[...document.querySelectorAll('.tab')].find(t=>(t.dataset.view||'')==='mech').click(); 1");
await wait(500);
check('切到力学视图', await ev("document.querySelector('#view-mech').classList.contains('active')") === true);

/* 3. 8 个模型都渲染 */
for (const m of models8) {
  const r = await ev("(function(){NB.api.mechPick('" + m + "',{});const svg=document.querySelector('#mech-svg');"
    + "return {n:svg.innerHTML.length, params:document.querySelectorAll('#mech-params input').length,"
    + "ops:document.querySelectorAll('#mech-ops button').length, reads:document.querySelectorAll('#mech-reads .mch-read').length};})()");
  check('模型 ' + m + ' 渲染', r && r.n > 300 && r.params >= 2 && r.ops >= 2 && r.reads >= 3, JSON.stringify(r));
}

/* 4. 斜面：W有=Gh、W总=FL、η、拉不动判定 */
const inc = await ev("(function(){NB.api.mechPick('incline',{m:1,h:0.4,L:1.2,F:4});const a=NB.api.mechCalc();"
  + "NB.api.mechAct('pull');const b=NB.api.mechCalc();"
  + "NB.api.mechParam('F',6);const c=NB.api.mechCalc();"
  + "NB.api.mechParam('F',3);const d=NB.api.mechCalc();"
  + "return {G:a.G, Wh:a.Wh, Wt:a.Wt, need:a.need, eta:a.eta, ok:b.ok, eta6:c.eta, pull3:d.pullable, slope:a.slope};})()");
check('斜面 G=10 N / W有=4 J / W总=4.8 J', inc && inc.G === 10 && inc.Wh === 4 && inc.Wt === 4.8, JSON.stringify(inc));
check('斜面理想拉力 mg·h/L=3.33 N', inc && Math.abs(inc.need - 3.33) < 0.02, inc && inc.need);
check('斜面 F=4 时 η=83.33%', inc && Math.abs(inc.eta - 83.33) < 0.05, inc && inc.eta);
check('斜面拉得动才记 ok', inc && inc.ok === true);
check('斜面 F=6 时 η 降到 55.56%', inc && Math.abs(inc.eta6 - 55.56) < 0.1, inc && inc.eta6);
check('斜面 F=3 < 3.33 拉不动', inc && inc.pull3 === false);
check('斜面倾角 = arcsin(h/L)', inc && inc.slope === 19, inc && inc.slope);

/* 5. 固体压强 p=F/S */
const pr = await ev("(function(){NB.api.mechPick('pressure',{m:2,S:50});NB.api.mechAct('place');NB.api.mechAct('press');const a=NB.api.mechCalc();"
  + "NB.api.mechParam('m',4);const b=NB.api.mechCalc();NB.api.mechParam('m',2);NB.api.mechParam('S',200);const c=NB.api.mechCalc();"
  + "return {p1:a.kPa, p2:b.kPa, p3:c.kPa, N:a.N};})()");
check('压强 2kg/50cm² = 4 kPa', pr && Math.abs(pr.p1 - 4) < 0.05, JSON.stringify(pr));
check('质量翻倍压强翻倍 8 kPa', pr && Math.abs(pr.p2 - 8) < 0.1, pr && pr.p2);
check('面积 200cm² 时 1 kPa', pr && Math.abs(pr.p3 - 1) < 0.05, pr && pr.p3);

/* 6. 液体压强 p=ρgh */
const lq = await ev("(function(){NB.api.mechPick('liquid',{rho:1,h:0.1});NB.api.mechAct('lower');const a=NB.api.mechCalc();"
  + "NB.api.mechParam('h',0.4);const b=NB.api.mechCalc();NB.api.mechParam('h',0.2);NB.api.mechParam('rho',1.3);const c=NB.api.mechCalc();"
  + "return {p1:a.kPa, p2:b.kPa, p3:c.kPa, side0:a.side};})()");
check('水 h=0.1 m → 1 kPa', lq && Math.abs(lq.p1 - 1) < 0.05, JSON.stringify(lq));
check('水 h=0.4 m → 4 kPa', lq && Math.abs(lq.p2 - 4) < 0.05, lq && lq.p2);
check('ρ=1.3 h=0.2 m → 2.6 kPa', lq && Math.abs(lq.p3 - 2.6) < 0.1, lq && lq.p3);

/* 7. 三个新模型的记录与 CSV */
await ev("NB.api.mechClearRows();"
  + "NB.api.mechPick('incline',{m:1,h:0.4,L:1.2,F:4});NB.api.mechAct('pull');NB.api.mechAct('rec');"
  + "NB.api.mechPick('pressure',{m:2,S:50});NB.api.mechAct('press');NB.api.mechAct('rec');"
  + "NB.api.mechPick('liquid',{rho:1,h:0.2});NB.api.mechAct('lower');NB.api.mechAct('rec');1");
const rec = await ev("(function(){const csv=NB.api.mechCSV();const tb=document.querySelector('#mch-dt-body');"
  + "return {rows:NB.api.M.rows.length, lines:csv.split('\\n').length, hasEta:csv.indexOf('W总')>-1, hasP:csv.indexOf('kPa')>-1, html:tb.innerHTML.length};})()");
check('三模型各记一组（3 行）', rec && rec.rows === 3, JSON.stringify(rec));
check('CSV 含机械效率与压强列', rec && rec.hasEta === true && rec.hasP === true && rec.lines === 4, JSON.stringify(rec));
check('数据表渲染新模型读数', rec && rec.html > 150);

/* 8. 模板 / 闯关 / 题库 */
const cat = await ev("({mech:(NB.catalog.mech||[]).length, phy:(NB.catalog.phy||[]).length, chem:(NB.catalog.chem||[]).length})");
check('力学模板 ≥17 个', cat && cat.mech >= 17, JSON.stringify(cat));
const qs = await ev("({mech:(NB.api.QUESTS.mech||[]).length, bank:NB.api.qzCount?NB.api.qzCount():null})");
check('力学闯关 ≥5 关', qs && qs.mech >= 5, JSON.stringify(qs));
check('题库 ≥218 道', qs && qs.bank >= 218, qs && qs.bank);
const draw = await ev("(function(){NB.api.qsOpen('mech');const lv=NB.api.QUESTS.mech.find(q=>q.id==='m5');const one=NB.api.qsDraw('mech',lv);"
  + "return {n:one.length, subs:[...new Set(one.map(q=>q.sub))], chs:[...new Set(one.map(q=>q.ch))]};})()");
check('压强关能抽到力学题', draw && draw.n > 0 && draw.subs.length === 1 && draw.subs[0] === 'mech', JSON.stringify(draw));
await ev("NB.api.qsClose();1");

/* 9. 报告含斜面数据 */
const rp = await ev("(function(){NB.api.mechPick('incline',{m:1,h:0.4,L:1.2,F:4});NB.api.mechAct('pull');NB.api.mechAct('rec');"
  + "NB.api.rpOpen('mech');const md=NB.api.rpMarkdown();return {hasW:md.indexOf('W有')>-1, hasEta:md.indexOf('η')>-1, len:md.length};})()");
check('报告含 W有/η', rp && rp.hasW === true && rp.hasEta === true && rp.len > 200, JSON.stringify(rp));
await ev("NB.api.rpClose();1");

/* 10. 教材实验：斜面模板可启动并推进步骤 */
const run = await ev("(function(){const list=NB.api.EXPS.mech||[];const i=list.findIndex(e=>e.name.indexOf('斜面省力但不省功')>-1);"
  + "NB.api.openDrawer('mech');NB.api.expStart('mech', i<0?0:i);const t0=NB.api.EXP.step;NB.api.expTick();"
  + "NB.api.mechAct('place');NB.api.mechAct('pull');NB.api.expTick();"
  + "return {i:i, view:NB.api.EXP.view, total:(NB.api.EXP.def&&NB.api.EXP.def.steps||[]).length, s0:t0, step:NB.api.EXP.step,"
  + " title:document.querySelector('#drawer-title').textContent};})()");
check('斜面模板可启动', run && run.i > -1 && run.view === 'mech' && run.total === 4, JSON.stringify(run));
check('斜面模板步骤推进', run && run.step >= 2, run && run.step);

/* 11. 手机视口下新模型仍可操作 */
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await wait(600);
const mob = await ev("(function(){NB.api.mechPick('liquid',{});const sl=document.querySelector('#mech-params input');"
  + "const r=sl?sl.getBoundingClientRect():null;return {w:Math.round(r?r.width:0), h:Math.round(r?r.height:0),"
  + " overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};})()");
check('手机下滑杆可点（高≥28）', mob && mob.h >= 28, JSON.stringify(mob));
check('手机无横向溢出', mob && mob.overflow <= 0, mob && mob.overflow);
await send('Emulation.clearDeviceMetricsOverride');

/* 12. 无异常 */
await wait(400);
check('运行期间无 JS 异常', logs.length === 0, logs.slice(0, 3).join(' | '));

console.log('\n=== v5.85 力学第二批自检 ===');
ok.forEach(s => console.log('  ✓ ' + s));
bad.forEach(s => console.log('  ✗ ' + s));
console.log('通过 ' + ok.length + '/' + (ok.length + bad.length));
process.exit(bad.length ? 1 : 0);
