/* probe604.mjs — v5.84 物理力学实验台自检
   node tools/probe604.mjs [url]  （默认 http://127.0.0.1:5199/） */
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
const api = await ev('[!!NB.api.mechCalc,!!NB.api.mechPick,!!NB.api.MECH,!!NB.api.M,!!NB.api.buildMechUI,!!NB.api.mechCSV]');
check('力学 API 已挂载', Array.isArray(api) && api.every(Boolean), JSON.stringify(api));

/* 2. 三个 tab 与力学视图 */
const tabs = await ev("[...document.querySelectorAll('.tab')].map(t=>t.dataset.view||t.textContent.trim())");
check('三个视图页签', Array.isArray(tabs) && tabs.length >= 3, JSON.stringify(tabs));
const mv = await ev("!!document.querySelector('#view-mech') && !!document.querySelector('#mech-svg') && !!document.querySelector('#mech-params')");
check('力学视图 DOM 齐备', mv === true);
await ev("[...document.querySelectorAll('.tab')].find(t=>(t.dataset.view||'')==='mech').click(); 1");
await wait(500);
const active = await ev("document.querySelector('#view-mech').classList.contains('active')");
check('切到力学视图', active === true);

/* 3. 5 个模型都能选中并渲染 SVG */
const models = ['hook', 'lever', 'pulley', 'buoy', 'friction'];
for (const m of models) {
  const r = await ev("(function(){NB.api.mechPick('" + m + "',{});const svg=document.querySelector('#mech-svg');"
    + "return {n:svg.innerHTML.length, params:document.querySelectorAll('#mech-params input').length,"
    + "ops:document.querySelectorAll('#mech-ops button').length, reads:document.querySelectorAll('#mech-reads .mch-read').length};})()");
  check('模型 ' + m + ' 渲染', r && r.n > 300 && r.params >= 2 && r.ops >= 2 && r.reads >= 2, JSON.stringify(r));
}

/* 4. 弹簧测力计：胡克定律 + 未调零偏大 0.2 N */
const hook = await ev("(function(){NB.api.mechPick('hook',{m:0.5,stiff:50});"
  + "const a=NB.api.mechCalc();NB.api.mechAct('hang');const b=NB.api.mechCalc();NB.api.mechAct('zero');const c=NB.api.mechCalc();"
  + "return {G:+a.G.toFixed(2), ext:+b.ext.toFixed(2), shownRaw:+b.shown.toFixed(2), shownZero:+c.shown.toFixed(2)};})()");
check('弹簧测力计 G=5.00 N', hook && Math.abs(hook.G - 5) < 0.01, JSON.stringify(hook));
check('未调零示数偏大 0.2 N', hook && Math.abs(hook.shownRaw - 5.2) < 0.01, hook && hook.shownRaw);
check('调零后示数等于重力', hook && Math.abs(hook.shownZero - 5) < 0.01, hook && hook.shownZero);
check('胡克定律 x=F/k（5N/50=10cm）', hook && Math.abs(hook.ext - 10) < 0.05, hook && hook.ext);

/* 5. 杠杆平衡 F1L1=F2L2 */
const lev = await ev("(function(){NB.api.mechPick('lever',{n1:2,l1:3,n2:3,l2:2});const a=NB.api.mechCalc();"
  + "NB.api.mechParam('l2',4);const b=NB.api.mechCalc();return {t1:a.t1,t2:a.t2,bal:a.bal,bal2:b.bal};})()");
check('杠杆 2×3 与 3×2 平衡', lev && lev.bal === true && lev.t1 === 3 && lev.t2 === 3, JSON.stringify(lev));
check('杠杆 3×4 不平衡', lev && lev.bal2 === false);

/* 6. 滑轮组 F=G/n */
const pul = await ev("(function(){NB.api.mechPick('pulley',{m:1,n:1});const a=NB.api.mechCalc();"
  + "NB.api.mechParam('n',2);const b=NB.api.mechCalc();NB.api.mechParam('n',3);const c=NB.api.mechCalc();"
  + "return {f1:+a.F.toFixed(2),f2:+b.F.toFixed(2),f3:+c.F.toFixed(2)};})()");
check('定滑轮 F=G', pul && Math.abs(pul.f1 - 10) < 0.01, pul && pul.f1);
check('动滑轮 F=G/2', pul && Math.abs(pul.f2 - 5) < 0.01, pul && pul.f2);
check('三段绳 F=G/3', pul && Math.abs(pul.f3 - 3.33) < 0.02, pul && pul.f3);

/* 7. 浮力 F浮=ρgV排，示数=G−F浮 */
const buoy = await ev("(function(){NB.api.mechPick('buoy',{m:0.3,vol:200,rho:1,sub:100});NB.api.mechAct('hang');NB.api.mechAct('deep');"
  + "const a=NB.api.mechCalc();NB.api.mechParam('rho',1.4);const b=NB.api.mechCalc();return {ff1:+a.Ff.toFixed(2),sh1:+a.shown.toFixed(2),ff2:+b.Ff.toFixed(2),sh2:+b.shown.toFixed(2)};})()");
check('水中完全浸没 F浮=2 N', buoy && Math.abs(buoy.ff1 - 2) < 0.02, JSON.stringify(buoy));
check('浸没后示数 G−F浮=1 N', buoy && Math.abs(buoy.sh1 - 1) < 0.02, buoy && buoy.sh1);
check('盐水 F浮=2.8 N', buoy && Math.abs(buoy.ff2 - 2.8) < 0.02, buoy && buoy.ff2);

/* 8. 摩擦力 f=μN；拉力不足不匀速 */
const fr = await ev("(function(){NB.api.mechPick('friction',{m:0.5,mu:0.3,F:1});const a=NB.api.mechCalc();"
  + "NB.api.mechParam('F',2);const b=NB.api.mechCalc();return {f:+a.f.toFixed(2),n:+a.N.toFixed(2),movingA:!!a.moving,movingB:!!b.moving};})()");
check('摩擦 f=μN=1.5 N', fr && Math.abs(fr.f - 1.5) < 0.01, JSON.stringify(fr));
check('拉力不足时未动', fr && fr.movingA === false);
check('拉力足够时匀速', fr && fr.movingB === true);

/* 9. 记录 / 数据表 / CSV */
await ev("NB.api.mechPick('hook',{m:0.5,stiff:50});NB.api.mechAct('hang');NB.api.mechClearRows();NB.api.mechAct('rec');NB.api.mechAct('rec');1");
const rec = await ev("(function(){const tb=document.querySelector('#mch-dt-body');const csv=NB.api.mechCSV();"
  + "return {rows:NB.api.M.rows.length, html:tb.innerHTML.length, csvLines:csv.split('\\n').length, hasG:csv.indexOf('G=')>-1};})()");
check('记录 2 组数据', rec && rec.rows === 2, JSON.stringify(rec));
check('数据表已渲染', rec && rec.html > 50);
check('CSV 导出含表头与读数', rec && rec.csvLines === 3 && rec.hasG === true);

/* 10. 力学模板进教材库 */
const cat = await ev("({mech:(NB.catalog.mech||[]).length, phy:(NB.catalog.phy||[]).length, chem:(NB.catalog.chem||[]).length})");
check('力学模板 ≥9 个', cat && cat.mech >= 9, JSON.stringify(cat));

/* 11. 力学闯关：3 关 + 力学题库 */
const qs = await ev("({mech:(NB.api.QUESTS.mech||[]).length, btn:!!document.querySelector('#mech-quest'),"
  + " tab:!!document.querySelector('#qs-tabs [data-qs=mech]'), bank:NB.api.qzCount?NB.api.qzCount():null})");
check('力学闯关 ≥3 关', qs && qs.mech >= 3, JSON.stringify(qs));
check('顶栏力学闯关按钮 + 面板 tab', qs && qs.btn && qs.tab);
check('题库含力学题（≥210）', qs && qs.bank >= 210, qs && qs.bank);
const draw = await ev("(function(){NB.api.qsOpen('mech');const one=NB.api.qsDraw('mech',NB.api.QUESTS.mech[0]);"
  + "return {n:one.length, sub:one[0]&&one[0].sub, ch:one[0]&&one[0].ch};})()");
check('力学关能抽到力学题', draw && draw.n > 0 && draw.sub === 'mech', JSON.stringify(draw));
await ev("NB.api.qsClose();1");

/* 12. 报告支持力学 */
const rp = await ev("(function(){NB.api.rpOpen('mech');const md=NB.api.rpMarkdown();"
  + "return {hasMech:md.indexOf('物理力学')>-1, hasTable:md.indexOf('读数')>-1, len:md.length};})()");
check('力学报告可用', rp && rp.hasMech === true && rp.hasTable === true && rp.len > 200, JSON.stringify(rp));
await ev("NB.api.rpClose();1");

/* 13. 教材实验：跑一个力学模板的步骤 */
const run = await ev("(function(){const list=NB.api.EXPS.mech||[];const i=list.findIndex(e=>e.name.indexOf('用弹簧测力计测重力')>-1);"
  + "NB.api.openDrawer('mech');NB.api.expStart('mech', i<0?0:i);"
  + "NB.api.mechAct('zero');NB.api.mechAct('hang');NB.api.mechAct('rec');NB.api.expTick();"
  + "const st=NB.api.EXP.step;NB.api.expTick();"
  + "return {view:NB.api.EXP.view, step:NB.api.EXP.step, total:(NB.api.EXP.def&&NB.api.EXP.def.steps||[]).length,"
  + " box:!!document.querySelector('#mech-steps.on'), title:document.querySelector('#drawer-title').textContent};})()");
check('力学模板可启动', run && run.view === 'mech' && run.total > 0, JSON.stringify(run));
check('动作推进实验步骤', run && run.step >= 2, run && run.step);
check('步骤盒子在力学视图', run && run.box === true);
check('抽屉标题为力学', run && String(run.title).indexOf('力学') > -1, run && run.title);

/* 14. 页面无异常 */
await wait(400);
check('运行期间无 JS 异常', logs.length === 0, logs.slice(0, 3).join(' | '));

console.log('\n=== v5.84 力学自检 ===');
ok.forEach(s => console.log('  ✓ ' + s));
bad.forEach(s => console.log('  ✗ ' + s));
console.log('通过 ' + ok.length + '/' + (ok.length + bad.length));
process.exit(bad.length ? 1 : 0);
