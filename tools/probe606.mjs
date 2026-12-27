/* probe606.mjs — v5.86 力学第三批（功和功率 / 机械能 / 连通器）自检
   node tools/probe606.mjs [url]  （默认 http://127.0.0.1:5199/） */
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

/* 1. 版本与 11 个模型 */
const ver = await ev('NB.version');
check('页面启动', !!ver, ver);
const models = await ev('Object.keys(NB.api.MECH)');
check('11 个力学模型', Array.isArray(models) && models.length === 11, JSON.stringify(models));

await ev("[...document.querySelectorAll('.tab')].find(t=>(t.dataset.view||'')==='mech').click(); 1");
await wait(500);
check('切到力学视图', await ev("document.querySelector('#view-mech').classList.contains('active')") === true);
const cats = await ev("document.querySelectorAll('#mech-cats .lib-cat').length");
check('分类按钮 11 个', cats === 11, cats);

/* 2. 三新模型渲染 */
for (const m of ['work', 'energy', 'connect']) {
  const r = await ev("(function(){NB.api.mechPick('" + m + "',{});const svg=document.querySelector('#mech-svg');"
    + "return {n:svg.innerHTML.length, params:document.querySelectorAll('#mech-params input').length,"
    + "ops:document.querySelectorAll('#mech-ops button').length, reads:document.querySelectorAll('#mech-reads .mch-read').length};})()");
  check('模型 ' + m + ' 渲染', r && r.n > 300 && r.params >= 2 && r.ops >= 2 && r.reads >= 3, JSON.stringify(r));
}

/* 3. 功和功率：W=Gh、P=W/t */
const wk = await ev("(function(){NB.api.mechPick('work',{m:5,h:2,t:4});const a=NB.api.mechCalc();"
  + "NB.api.mechAct('lift');const b=NB.api.mechCalc();"
  + "NB.api.mechParam('t',10);const c=NB.api.mechCalc();"
  + "NB.api.mechParam('t',4);NB.api.mechParam('h',5);const d=NB.api.mechCalc();"
  + "return {G:a.G, W:a.W, P:a.P, P10:c.P, W5:d.W};})()");
check('功 G=50 N / W=100 J', wk && wk.G === 50 && wk.W === 100, JSON.stringify(wk));
check('功率 P=25 W', wk && wk.P === 25, wk && wk.P);
check('时间 10 s 时 P=10 W', wk && Math.abs(wk.P10 - 10) < 0.01, wk && wk.P10);
check('高度 5 m 时 W=250 J', wk && Math.abs(wk.W5 - 250) < 0.01, wk && wk.W5);

/* 4. 机械能：Ep=mgh、Ek=Ep(1−loss)、v=√(2Ek/m) */
const en = await ev("(function(){NB.api.mechPick('energy',{m:1,h:0.8,loss:0});NB.api.mechAct('release');const a=NB.api.mechCalc();"
  + "NB.api.mechParam('loss',30);const b=NB.api.mechCalc();"
  + "NB.api.mechParam('loss',0);NB.api.mechParam('h',1.6);const c=NB.api.mechCalc();"
  + "NB.api.mechParam('m',3);const d=NB.api.mechCalc();"
  + "return {Ep:a.Ep, v:a.v, Ek30:b.Ek, v30:b.v, lost30:b.lost, Ep16:c.Ep, v16:c.v, Ek3:d.Ek, v3:d.v};})()");
check('Ep=8 J、v=4 m/s（无阻力）', en && en.Ep === 8 && en.v === 4, JSON.stringify(en));
check('30% 阻力 → Ek=5.6 J', en && Math.abs(en.Ek30 - 5.6) < 0.05, en && en.Ek30);
check('30% 阻力 → v=3.35 m/s', en && Math.abs(en.v30 - 3.35) < 0.02, en && en.v30);
check('损失 2.4 J', en && Math.abs(en.lost30 - 2.4) < 0.05, en && en.lost30);
check('h=1.6 m → Ep=16 J / v=5.66', en && Math.abs(en.Ep16 - 16) < 0.01 && Math.abs(en.v16 - 5.66) < 0.02, JSON.stringify({ Ep: en && en.Ep16, v: en && en.v16 }));
check('m=3 kg → Ek=48 J 且 v 不变', en && Math.abs(en.Ek3 - 48) < 0.05 && Math.abs(en.v3 - 5.66) < 0.02, JSON.stringify({ Ek: en && en.Ek3, v: en && en.v3 }));

/* 5. 连通器：p=ρgh，静止标记 */
const cn = await ev("(function(){NB.api.mechPick('connect',{rho:1,h:0.3});const a=NB.api.mechCalc();"
  + "NB.api.mechAct('pour');const b=NB.api.mechCalc();NB.api.mechAct('settle');const c=NB.api.mechCalc();"
  + "NB.api.mechParam('h',0.1);const d=NB.api.mechCalc();"
  + "return {p1:a.kPa, settled0:a.settled, settled1:c.settled, p01:d.kPa};})()");
check('连通器 0.3 m → 3 kPa', cn && Math.abs(cn.p1 - 3) < 0.01, JSON.stringify(cn));
check('未静置时 settled=false', cn && cn.settled0 === false);
check('静置后 settled=true', cn && cn.settled1 === true);
check('液面 0.1 m → 1 kPa', cn && Math.abs(cn.p01 - 1) < 0.01, cn && cn.p01);

/* 6. 记录与 CSV */
await ev("NB.api.mechClearRows();"
  + "NB.api.mechPick('work',{m:5,h:2,t:4});NB.api.mechAct('lift');NB.api.mechAct('rec');"
  + "NB.api.mechPick('energy',{m:1,h:0.8,loss:0});NB.api.mechAct('release');NB.api.mechAct('rec');"
  + "NB.api.mechPick('connect',{rho:1,h:0.3});NB.api.mechAct('pour');NB.api.mechAct('settle');NB.api.mechAct('rec');1");
const rec = await ev("(function(){const csv=NB.api.mechCSV();"
  + "return {rows:NB.api.M.rows.length, lines:csv.split('\\n').length, hasP:csv.indexOf('P=')>-1, hasV:csv.indexOf('v=')>-1, hasLv:csv.indexOf('液面')>-1};})()");
check('三模型各记一组（3 行）', rec && rec.rows === 3, JSON.stringify(rec));
check('CSV 含 P / v / 液面', rec && rec.hasP && rec.hasV && rec.hasLv && rec.lines === 4, JSON.stringify(rec));

/* 7. 模板 / 闯关 / 题库 */
const cat = await ev("({mech:(NB.catalog.mech||[]).length, phy:(NB.catalog.phy||[]).length, chem:(NB.catalog.chem||[]).length})");
check('力学模板 25 个', cat && cat.mech === 25, JSON.stringify(cat));
const qs = await ev("({mech:(NB.api.QUESTS.mech||[]).length, bank:NB.api.qzCount?NB.api.qzCount():null})");
check('力学闯关 8 关', qs && qs.mech === 8, JSON.stringify(qs));
check('题库 ≥226 道', qs && qs.bank >= 226, qs && qs.bank);
const draw = await ev("(function(){NB.api.qsOpen('mech');const lv=NB.api.QUESTS.mech.find(q=>q.id==='m7');const one=NB.api.qsDraw('mech',lv);"
  + "return {n:one.length, subs:[...new Set(one.map(q=>q.sub))], chs:[...new Set(one.map(q=>q.ch))]};})()");
check('机械能关能抽到力学题', draw && draw.n > 0 && draw.subs[0] === 'mech', JSON.stringify(draw));
await ev("NB.api.qsClose();1");

/* 8. 报告含功/功率数据 */
const rp = await ev("(function(){NB.api.mechPick('work',{m:5,h:2,t:4});NB.api.mechAct('lift');NB.api.mechAct('rec');"
  + "NB.api.rpOpen('mech');const md=NB.api.rpMarkdown();return {hasW:md.indexOf('W = ')>-1, hasP:md.indexOf('P = ')>-1, len:md.length};})()");
check('报告含 W 与 P', rp && rp.hasW === true && rp.hasP === true && rp.len > 200, JSON.stringify(rp));
await ev("NB.api.rpClose();1");

/* 9. 教材实验：功的模板推进 */
const run = await ev("(function(){const list=NB.api.EXPS.mech||[];const i=list.findIndex(e=>e.name.indexOf('功的计算')>-1);"
  + "NB.api.openDrawer('mech');NB.api.expStart('mech', i<0?0:i);NB.api.expTick();"
  + "NB.api.mechAct('lift');NB.api.expTick();"
  + "return {i:i, view:NB.api.EXP.view, total:(NB.api.EXP.def&&NB.api.EXP.def.steps||[]).length, step:NB.api.EXP.step};})()");
check('功的模板可启动', run && run.i > -1 && run.view === 'mech' && run.total === 3, JSON.stringify(run));
check('功的模板步骤推进', run && run.step >= 1, run && run.step);

/* 10. 手机视口 */
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await wait(600);
const mob = await ev("(function(){NB.api.mechPick('connect',{});const sl=document.querySelector('#mech-params input');"
  + "const r=sl?sl.getBoundingClientRect():null;return {w:Math.round(r?r.width:0), h:Math.round(r?r.height:0),"
  + " overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};})()");
check('手机下滑杆可点（高≥28）', mob && mob.h >= 28, JSON.stringify(mob));
check('手机无横向溢出', mob && mob.overflow <= 0, mob && mob.overflow);
await send('Emulation.clearDeviceMetricsOverride');

/* 11. 无异常 */
await wait(400);
check('运行期间无 JS 异常', logs.length === 0, logs.slice(0, 3).join(' | '));

console.log('\n=== v5.86 力学第三批自检 ===');
ok.forEach(s => console.log('  ✓ ' + s));
bad.forEach(s => console.log('  ✗ ' + s));
console.log('通过 ' + ok.length + '/' + (ok.length + bad.length));
process.exit(bad.length ? 1 : 0);
