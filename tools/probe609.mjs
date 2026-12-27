/* probe609.mjs — v5.89 手机/平板布局遮挡修复自检
   node tools/probe609.mjs [url]  （默认 http://127.0.0.1:5199/，需 9222 调试口） */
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
const vb = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 900 }); await wait(600); };
await wait(3200);
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra !== '' ? ' · ' + extra : ''));

/* ---------- 1. 手机 390×844：动作行有「更多」，全部按钮不再出屏 ---------- */
await vb(390, 844);
await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='chem').click(); 1");
await wait(500);
const bar = await ev(`(function(){
  const row=document.querySelector('.act-row').getBoundingClientRect();
  const bar=document.querySelector('.top-actions').getBoundingClientRect();
  const mb=document.querySelector('#act-more');
  const m=mb.getBoundingClientRect();
  const grp=[...document.querySelector('.grp.on').children].filter(e=>e.offsetWidth);
  const out=grp.filter(e=>e.getBoundingClientRect().right>innerWidth+1).length;
  const pop=document.querySelector('#act-pop');
  return {moreHidden:mb.hidden, moreTop:Math.round(m.top), barTop:Math.round(bar.top),
    sameRow:Math.abs(Math.round(m.top)-Math.round(bar.top))<=2,
    moreRight:Math.round(m.right), iw:innerWidth, out:out,
    visible:grp.length, popItems:[...pop.children].filter(e=>e.offsetWidth).length,
    tbH:Math.round(document.querySelector('.topbar').getBoundingClientRect().height),
    sw:document.documentElement.scrollWidth, rowH:Math.round(row.height)};
})()`);
check('手机出现「更多」按钮', bar && bar.moreHidden === false, JSON.stringify(bar));
check('「更多」与动作行同一行', bar && bar.sameRow === true, JSON.stringify(bar && { a: bar.moreTop, b: bar.barTop }));
check('「更多」在屏内', bar && bar.moreRight <= bar.iw + 1, JSON.stringify(bar && bar.moreRight));
check('手机动作按钮全部在屏内', bar && bar.out === 0, JSON.stringify(bar && bar.out));
check('手机顶栏仍为两行（≤112px）', bar && bar.tbH <= 112, JSON.stringify(bar && bar.tbH));
check('手机无横向滚动', bar && bar.sw <= bar.iw, JSON.stringify(bar && bar.sw));

/* ---------- 2. 「更多」面板可用：含被搬走的按钮，点它能真的打开功能 ---------- */
logs.length = 0;
const popOpen = await ev(`(function(){
  document.querySelector('#act-more').click();
  const p=document.querySelector('#act-pop');
  const vis=[...p.children].filter(e=>e.offsetWidth);
  const r=p.getBoundingClientRect();
  return {hidden:p.hidden, n:vis.length, names:vis.map(e=>e.textContent.trim()),
    inScreen:r.right<=innerWidth+1 && r.left>=-1 && r.bottom<=innerHeight+1,
    inRow: r.width>120};
})()`);
check('「更多」面板能展开', popOpen && popOpen.hidden === false, JSON.stringify(popOpen && popOpen.hidden));
check('面板内按钮可见（不含被 CSS 隐藏的）', popOpen && popOpen.n >= 3 && popOpen.n <= 7, JSON.stringify(popOpen && popOpen.names));
check('面板不出屏', popOpen && popOpen.inScreen === true, JSON.stringify(popOpen));
const popClick = await ev(`(function(){
  const p=document.querySelector('#act-pop');
  const q=[...p.children].find(e=>/闯关/.test(e.textContent));
  if(!q) return 'noquest';
  q.click();
  return 1;
})()`);
await wait(500);
const questOn = await ev("(function(){return {on:document.querySelector('#qs-mask').classList.contains('on'), pop:document.querySelector('#act-pop').hidden};})()");
check('面板里的「闯关」仍能打开闯关（监听没丢）', questOn && questOn.on === true && popClick === 1, JSON.stringify(questOn));
check('选完自动收起面板', questOn && questOn.pop === true, JSON.stringify(questOn && questOn.pop));
check('面板操作无异常', logs.length === 0, logs.slice(0, 1).join(' '));
await ev("(function(){NB.api.qsClose(); return 1;})()");
await wait(300);

/* ---------- 3. 手机：电表读数展开后卡片不被裁 ---------- */
await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='phy').click(); 1");
await wait(400);
const meter = await ev(`(function(){
  const w=document.querySelector('#phy-meterswrap');
  document.querySelector('#phy-mhead').click();
  const body=document.querySelector('#phy-meters');
  const cards=[...body.querySelectorAll('.meter')].length;
  const cs=getComputedStyle(document.querySelector('#phy-mhead'));
  const r=w.getBoundingClientRect();
  const st=document.querySelector('#phy-stage').getBoundingClientRect();
  const chips=document.querySelector('#phy-stage .stage-status').getBoundingClientRect();
  return {collapsedBefore:false, cards:cards,
    overflowY: body.scrollHeight - body.clientHeight,
    panelBottom:Math.round(r.bottom), chipsTop:Math.round(chips.top),
    top:Math.round(r.top), stageTop:Math.round(st.top), width:Math.round(r.width)};
})()`);
check('手机电表展开后卡片不用滚动就能全看（溢出 ≤4px）', meter && meter.overflowY <= 4, JSON.stringify(meter));
check('电表浮层不压底部芯片行', meter && meter.panelBottom <= meter.chipsTop + 1, JSON.stringify({ b: meter && meter.panelBottom, c: meter && meter.chipsTop }));
check('电表浮层仍在画布内', meter && meter.top >= meter.stageTop - 1, JSON.stringify({ t: meter && meter.top, s: meter && meter.stageTop }));
await ev("(function(){const w=document.querySelector('#phy-meterswrap'); if(!w.classList.contains('collapsed')) w.classList.add('collapsed'); return 1;})()");
await wait(250);

/* ---------- 4. 手机：数据记录浮层不压芯片、不出画布 ---------- */
const dt = await ev(`(function(){
  document.querySelector('#phy-table').click();
  const d=document.querySelector('#phy-dtable'); 
  const r=d.getBoundingClientRect();
  const st=document.querySelector('#phy-stage').getBoundingClientRect();
  const chips=document.querySelector('#phy-stage .stage-status').getBoundingClientRect();
  const res={on:d.classList.contains('on'), w:Math.round(r.width), left:Math.round(r.left),
    bottom:Math.round(r.bottom), chipsTop:Math.round(chips.top), top:Math.round(r.top), stageTop:Math.round(st.top), iw:innerWidth};
  document.querySelector('#phy-table').click();
  return res;
})()`);
check('手机数据记录浮层贴底且不压芯片', dt && dt.on === true && dt.bottom <= dt.chipsTop + 1, JSON.stringify(dt));
check('手机数据记录浮层宽度不出屏', dt && dt.left >= -1 && dt.left + dt.w <= dt.iw + 1, JSON.stringify(dt));
check('手机数据记录浮层在画布内', dt && dt.top >= dt.stageTop - 1, JSON.stringify(dt));

/* ---------- 5. 手机：器材检查器是贴底抽屉 ---------- */
const insp = await ev(`(function(){
  const svg=document.querySelector('#phy-svg');
  const node=[...svg.querySelectorAll('g[data-id]')][0];
  if(!node) return 'no-node';
  node.dispatchEvent(new MouseEvent('pointerdown',{bubbles:true,clientX:100,clientY:200}));
  return 'clicked';
})()`);
await wait(400);
const inspR = await ev(`(function(){
  const c=document.querySelector('#phy-inspector');
  const r=c.getBoundingClientRect();
  const st=document.querySelector('#phy-stage').getBoundingClientRect();
  return {vis:r.width>0, left:Math.round(r.left), top:Math.round(r.top), w:Math.round(r.width),
    bottom:Math.round(r.bottom), stageTop:Math.round(st.top), stageBottom:Math.round(st.bottom), iw:innerWidth};
})()`);
check('手机检查器贴底显示（不压场景顶部）', inspR && inkOk(inspR) === true, JSON.stringify(inspR));
function inkOk(r) { return !r.vis || (r.top >= r.stageTop + 40 && r.bottom <= r.stageBottom + 1); }

/* ---------- 6. 平板 800×1280：动作行收进「更多」、浮层卡片完整 ---------- */
await vb(800, 1280);
await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='phy').click(); 1");
await wait(600);
const tb2 = await ev(`(function(){
  const mb=document.querySelector('#act-more');
  const grp=[...document.querySelector('.grp.on').children].filter(e=>e.offsetWidth);
  const out=grp.filter(e=>e.getBoundingClientRect().right>innerWidth+1).length;
  const t=document.querySelector('.topbar');
  return {more:!mb.hidden, out:out, h:Math.round(t.getBoundingClientRect().height),
    sh:t.scrollHeight, sw:document.documentElement.scrollWidth, iw:innerWidth};
})()`);
check('平板出现「更多」且动作按钮不出屏', tb2 && tb2.more === true && tb2.out === 0, JSON.stringify(tb2));
check('平板顶栏不溢出、无横滚', tb2 && tb2.sh <= tb2.h + 1 && tb2.sw <= tb2.iw, JSON.stringify(tb2));
const meter2 = await ev(`(function(){
  const w=document.querySelector('#phy-meterswrap');
  if(w.classList.contains('collapsed')) document.querySelector('#phy-mhead').click();
  const body=document.querySelector('#phy-meters');
  return {cards:body.querySelectorAll('.meter').length, over:body.scrollHeight-body.clientHeight,
    w:Math.round(w.getBoundingClientRect().width)};
})()`);
check('平板电表卡片完整显示', meter2 && meter2.over <= 4, JSON.stringify(meter2));

/* ---------- 7. 手机横屏 844×390：电表默认收起 ---------- */
await vb(844, 390);
await ev("location.reload(); 1");
await wait(2600);
await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='phy').click(); 1");
await wait(600);
const land = await ev(`(function(){
  const w=document.querySelector('#phy-meterswrap');
  const r=w.getBoundingClientRect();
  const t=document.querySelector('.topbar');
  return {cl:w.classList.contains('collapsed'), h:Math.round(r.height),
    tbH:Math.round(t.getBoundingClientRect().height), sw:document.documentElement.scrollWidth, iw:innerWidth};
})()`);
check('横屏电表默认收起', land && land.cl === true && land.h <= 50, JSON.stringify(land));
check('横屏顶栏一行且无横滚', land && land.tbH <= 60 && land.sw <= land.iw, JSON.stringify(land));

/* ---------- 8. 文案：不再写死「右侧」 ---------- */
await vb(390, 844);
await ev("location.reload(); 1");
await wait(2600);
const words = await ev(`(function(){
  const out=[];
  for(const v of ['chem','phy','mech','opt']){
    [...document.querySelectorAll('.tab')].find(t=>t.dataset.view===v).click();
    const tb=document.querySelector('#view-'+v+' .stage-tipbar');
    if(tb && tb.textContent.indexOf('右侧')>=0) out.push(v+':tipbar');
    const svg=document.querySelector('#view-'+v+' svg');
    if(svg && svg.textContent.indexOf('点右侧')>=0) out.push(v+':canvas');
  }
  return out;
})()`);
check('四个视图的状态条与画布不再出现「右侧」', Array.isArray(words) && words.length === 0, JSON.stringify(words));

/* ---------- 9. 桌面 1440×900：不启用「更多」 ---------- */
await vb(1440, 900);
await wait(500);
const desk = await ev(`(function(){
  const mb=document.querySelector('#act-more');
  const row=document.querySelector('.act-row').getBoundingClientRect();
  const t=document.querySelector('.topbar');
  return {on:document.body.classList.contains('act-more-on'), hidden:mb.hidden,
    tbH:Math.round(t.getBoundingClientRect().height), sh:t.scrollHeight, sw:document.documentElement.scrollWidth, iw:innerWidth};
})()`);
check('桌面不启用「更多」菜单', desk && desk.on === false && desk.hidden === true, JSON.stringify(desk));
check('桌面顶栏保持一行、无横滚', desk && desk.tbH <= 60 && desk.sh <= desk.tbH + 1 && desk.sw <= desk.iw, JSON.stringify(desk));

console.log(ok.map(s => '  ✓ ' + s).join('\n'));
if (bad.length) console.log(bad.map(s => '  ✗ ' + s).join('\n'));
if (logs.length) console.log('运行期异常：\n' + logs.join('\n'));
console.log('通过 ' + ok.length + '/' + (ok.length + bad.length));
ws.close();
process.exit(bad.length ? 1 : 0);
