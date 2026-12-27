/* probe608.mjs — v5.88 质量加固 + 手机/平板适配自检
   node tools/probe608.mjs [url]  （默认 http://127.0.0.1:5199/） */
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
const vb = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 900 }); await wait(500); };
await wait(3200);
await ev("try{localStorage.removeItem('nbQuest.v1')}catch(e){}; 1");
await ev('location.reload(); 1');
await wait(2600);

const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra !== '' ? ' · ' + extra : ''));

/* ---------- 1. 顶栏「试卷」按钮不再被文件控制台劫持 ---------- */
for (const view of ['chem', 'phy', 'mech', 'opt']) {
  await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='" + view + "').click(); 1");
  await wait(350);
  logs.length = 0;
  const r = await ev("(function(){const b=document.querySelector('.grp.on [data-open=quiz]')||document.querySelector('#act-pop [data-open=quiz]'); if(!b) return 'nobtn';"
    + "b.click(); const m=document.querySelector('#qz-mask'); return {on:!!m && m.classList.contains('on'), btn:b.id||b.textContent.trim()};})()");
  await wait(300);
  await ev("(function(){const c=document.querySelector('#qz-close'); if(c) c.click(); return 1;})()");
  await wait(250);
  check('试卷按钮打开试卷 · ' + view, r && r.on === true && logs.length === 0, JSON.stringify(r) + ' logs=' + logs.length);
}

/* ---------- 2. 文件控制台卡片「打开」仍能载入实验 ---------- */
await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='chem').click(); 1");
await wait(300);
logs.length = 0;
const cardOpen = await ev("(function(){NB.api.openConsole('res');const b=document.querySelector('#cf-body [data-open]');"
  + "if(!b) return 'nocard'; const nm=b.dataset.open; b.click();"
  + "return {nm:nm, def:NB.state.EXP && NB.state.EXP.def && NB.state.EXP.def.name, view:NB.state.EXP && NB.state.EXP.view,"
  + " mask:document.querySelector('#cf-mask').classList.contains('on')};})()");
await wait(400);
check('控制台卡片点击能载入实验', cardOpen && cardOpen.nm && cardOpen.def
  && cardOpen.view === String(cardOpen.nm).split(':')[0], JSON.stringify(cardOpen));
check('载入后控制台自动关闭', cardOpen && cardOpen.mask === false, JSON.stringify(cardOpen && cardOpen.mask));
check('控制台卡片点击无异常', logs.length === 0, logs.slice(0, 1).join(' '));

/* ---------- 3. 非法下标不再抛异常（expStart 防御） ---------- */
logs.length = 0;
const bad0 = await ev("(function(){const b=document.createElement('button'); b.dataset.open='nosuch:9';"
  + "document.querySelector('#cf-body').appendChild(b); b.click(); b.remove(); return 1;})()");
await wait(200);
check('非法 data-open 静默忽略', logs.length === 0 && bad0 === 1, logs.slice(0, 1).join(' '));

/* ---------- 4. 手机竖屏 390×844：画布高度贴合 4:3，器材库吃掉剩余高度 ---------- */
await vb(390, 844);
const ph = await ev("(function(){const q=s=>document.querySelector(s);"
  + "const h=e=>e?Math.round(e.getBoundingClientRect().height):0;"
  + "return {cw:h(document.querySelector('#view-'+(document.querySelector('.tab.active').dataset.view)+' .canvas-wrap')),"
  + " lib:h(document.querySelector('#view-'+(document.querySelector('.tab.active').dataset.view)+' .library')),"
  + " iw:innerWidth, sw:document.documentElement.scrollWidth};})()");
check('手机画布高度 ≈ 0.82×宽（无大片留白）', ph && Math.abs(ph.cw - Math.round(ph.iw * 0.82)) <= 2, JSON.stringify(ph));
check('手机器材库高度 ≥ 画布高度', ph && ph.lib >= ph.cw, JSON.stringify(ph));
check('手机无横向滚动', ph && ph.sw <= ph.iw, JSON.stringify(ph));

/* ---------- 5. 手机：电表读数浮层默认收起 ---------- */
await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='phy').click(); 1");
await wait(500);
const mw = await ev("(function(){const e=document.querySelector('#phy-meterswrap'); const r=e.getBoundingClientRect();"
  + "return {cl:e.classList.contains('collapsed'), h:Math.round(r.height)};})()");
check('手机电表读数默认收起', mw && mw.cl === true, JSON.stringify(mw));

/* ---------- 6. 手机四个视图无横向溢出 ---------- */
for (const v of ['chem', 'phy', 'mech', 'opt']) {
  await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='" + v + "').click(); 1");
  await wait(350);
  const o = await ev("(function(){return {sw:document.documentElement.scrollWidth, iw:innerWidth};})()");
  check('手机无横向溢出 · ' + v, o && o.sw <= o.iw, JSON.stringify(o));
}

/* ---------- 7. 手机文案不再写死「右侧器材库」 ---------- */
const txt = await ev("(function(){const a=document.querySelector('#chem-status').textContent;"
  + "const b=document.querySelector('#chem-svg').textContent; return {a:a, b:b.indexOf('右侧器材库')};})()");
check('状态栏文案不含「右侧」', txt && txt.a.indexOf('右侧') < 0, txt && txt.a);
check('画布空态文案不含「右侧器材库」', txt && txt.b < 0, txt && txt.b);

/* ---------- 8. 平板竖屏 800×1280：顶栏两行、动作按钮全在屏内 ---------- */
await vb(800, 1280);
await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='mech').click(); 1");
await wait(400);
const tb = await ev("(function(){const t=document.querySelector('.topbar'); const r=t.getBoundingClientRect();"
  + "const btns=[...t.querySelectorAll('.grp.on .tbtn')].map(b=>b.getBoundingClientRect());"
  + "const out=btns.filter(b=>b.width && b.right>innerWidth+1).length;"
  + "return {h:Math.round(r.height), sh:t.scrollHeight, n:btns.length, out:out,"
  + " h1:Math.round(t.querySelector('.brand').getBoundingClientRect().top),"
  + " h2:Math.round(t.querySelector('.top-actions').getBoundingClientRect().top)};})()");
check('平板顶栏两行且不溢出', tb && tb.sh <= tb.h + 1 && tb.out === 0, JSON.stringify(tb));
check('平板顶栏确实换行（动作区在第二行）', tb && tb.h2 > tb.h1 + 10, JSON.stringify({ h1: tb && tb.h1, h2: tb && tb.h2 }));
const pd = await ev("(function(){const a=document.querySelector('#view-mech .canvas-wrap').getBoundingClientRect();"
  + "const l=document.querySelector('#view-mech .library').getBoundingClientRect();"
  + "return {cw:Math.round(a.height), lib:Math.round(l.height), sw:document.documentElement.scrollWidth, iw:innerWidth};})()");
check('平板画布仍占大部分高度', pd && pd.cw > pd.lib, JSON.stringify(pd));
check('平板无横向滚动', pd && pd.sw <= pd.iw, JSON.stringify(pd));

/* ---------- 9. 平板：覆盖层关闭按钮与筛选 chip 触控 ≥40 / ≥36 ---------- */
const big = await ev("(function(){const s=e=>{if(!e) return null; const r=e.getBoundingClientRect(); return Math.round(r.width)+'x'+Math.round(r.height);};"
  + "NB.api.openConsole('res'); const a=s(document.querySelector('#cf-close'));"
  + "NB.api.qzOpen('group'); const b=s(document.querySelector('#qz-close')); const chips=[...document.querySelectorAll('.qz-chip')].map(e=>Math.round(e.getBoundingClientRect().height));"
  + "NB.api.qzClose(); NB.api.closeConsole(); return {cf:a, qz:b, chipMin:chips.length?Math.min(...chips):-1};})()");
check('平板控制台关闭按钮 ≥40', big && /(4[0-9]|[5-9][0-9])x(4[0-9]|[5-9][0-9])/.test(big.cf || ''), big && big.cf);
check('平板试卷关闭按钮 ≥40', big && big.qz && parseInt(big.qz.split('x')[0]) >= 40, big && big.qz);
check('平板题量 chip 高度 ≥36', big && big.chipMin >= 36, big && big.chipMin);

/* ---------- 10. 化学实验台不再被底部芯片压住（画布上抬 38px） ---------- */
await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='chem').click(); 1");
await wait(400);
const chemGeom = await ev("(function(){const s=document.querySelector('#chem-svg').getBoundingClientRect();"
  + "const st=document.querySelector('#chem-stage').getBoundingClientRect();"
  + "const ch=document.querySelector('#chem-stage .stage-status').getBoundingClientRect();"
  + "return {svgBottom:Math.round(s.bottom), statusTop:Math.round(ch.top)};})()");
check('化学画布底部让出状态芯片位', chemGeom && chemGeom.svgBottom <= chemGeom.statusTop, JSON.stringify(chemGeom));

/* ---------- 11. 桌面 1440×900 仍是一行顶栏、无异常 ---------- */
await vb(1440, 900);
const dk = await ev("(function(){const t=document.querySelector('.topbar'); const r=t.getBoundingClientRect();"
  + "return {h:Math.round(r.height), sh:t.scrollHeight, sw:document.documentElement.scrollWidth, iw:innerWidth};})()");
check('桌面顶栏保持一行（≤60px）', dk && dk.h <= 60 && dk.sh <= dk.h + 1, JSON.stringify(dk));
check('桌面无横向滚动', dk && dk.sw <= dk.iw, JSON.stringify(dk));

console.log(ok.map(s => '  ✓ ' + s).join('\n'));
if (bad.length) console.log(bad.map(s => '  ✗ ' + s).join('\n'));
if (logs.length) console.log('运行期异常：\n' + logs.join('\n'));
console.log('通过 ' + ok.length + '/' + (ok.length + bad.length));
ws.close();
process.exit(bad.length ? 1 : 0);
