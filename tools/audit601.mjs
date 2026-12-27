/* audit601.mjs — 第三轮审查：监听器泄漏 / 定时器泄漏 / 堆增长 / 撤销重做一致性 */
const url = process.argv[2] || 'http://127.0.0.1:5199/index.html';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0;
const send = (method, params) => new Promise(r => {
  const rid = ++id;
  const h = e => { const m = JSON.parse(e.data); if (m.id === rid) { ws.removeEventListener('message', h); r(m); } };
  ws.addEventListener('message', h);
  ws.send(JSON.stringify({ id: rid, method, params }));
});
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return 'EXC ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text).split('\n')[0];
  if (r.error) return 'ERR ' + r.error.message;
  return r.result?.result ? r.result.result.value : undefined;
};
await send('Page.enable', {});
await send('Runtime.enable', {});
await send('HeapProfiler.enable', {});

/* 装钩子：必须在页面脚本执行前 */
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `window.__A={reg:0,byKey:{},iv:{live:0,total:0},to:{live:0,total:0},ivIds:new Set()};
(function(){
  const A=window.__A;
  const kk=el=>{try{const t=(el&&el.tagName)?el.tagName.toLowerCase():'?';
    const i=(el&&el.id)?'#'+el.id:'';
    const c=(el&&typeof el.className==='string'&&el.className.trim())?'.'+el.className.trim().split(/\\s+/)[0]:'';
    return t+i+c;}catch(e){return '?'}};
  const oa=EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener=function(t,f,o){A.reg++;const k=kk(this)+':'+t;A.byKey[k]=(A.byKey[k]||0)+1;return oa.call(this,t,f,o)};
  const si=window.setInterval, ci=window.clearInterval;
  window.setInterval=function(...a){A.iv.live++;A.iv.total++;const i=si.apply(window,a);A.ivIds.add(i);return i};
  window.clearInterval=function(i){if(A.ivIds.has(i)){A.ivIds.delete(i);A.iv.live--}return ci.call(window,i)};
  const st=window.setTimeout, ct=window.clearTimeout;
  const pending=new Set();
  window.setTimeout=function(fn,d,...rest){
    A.to.total++;
    if(typeof fn!=='function') return st.call(window,fn,d,...rest);
    let h;
    const wrap=function(){ pending.delete(h); return fn.apply(this,arguments); };
    h=st.call(window,wrap,d,...rest); pending.add(h); A.to.live=pending.size; return h;
  };
  window.clearTimeout=function(h){ pending.delete(h); A.to.live=pending.size; return ct.call(window,h); };
})();`
});

const reload = await send('Page.navigate', { url });
await new Promise(r => setTimeout(r, 3600));

const heap = async () => {
  await send('HeapProfiler.collectGarbage', {});
  await new Promise(r => setTimeout(r, 250));
  const h = await send('Runtime.getHeapUsage', {});
  return h.result.usedSize;
};
const listenersOf = async sel => {
  const r = await send('Runtime.evaluate', { expression: `document.querySelector('${sel}')` });
  const oid = r.result?.result?.objectId;
  if (!oid) return -1;
  const L = await send('DOMDebugger.getEventListeners', { objectId: oid, depth: 0 });
  return L.result?.listeners?.length ?? -2;
};

const sels = ['#chem-svg', '#chem-tools', '#chem-reagents', '#tabs', '#view-chem', '#chem-stage', '#chem-lib'];
const before = {};
for (const s of sels) before[s] = await listenersOf(s);
const h0 = await heap();
const reg0 = await ev('window.__A.reg');
const iv0 = await ev('JSON.stringify(window.__A.iv)');
const to0 = await ev('JSON.stringify(window.__A.to)');

/* 60 轮重绘：交替 chem/physics，混合 renderChem / renderPhy / 切实验 */
const cycles = await ev(`(async () => {
  const api = NB.api, W = ms => new Promise(r => setTimeout(r, ms));
  const cat = NB.catalog || {};
  const chemIds = (Array.isArray(cat.chem)?cat.chem:[]).map(x=>x.id);
  const W2 = 60; let err = 0, firstErr = '', ok = 0;
  for (let i=0;i<60;i++){
    try{
      if (i%3===0) api.renderChem();
      else if (i%3===1) api.renderPhy();
      else { api.renderChem(); api.renderPhy(); }
      if (i%5===0 && chemIds.length && api.expStart) {
        try{ api.expStart(chemIds[i%chemIds.length]); }catch(e){}
      }
      await W(12); ok++;
    }catch(e){ err++; if(!firstErr) firstErr = String(e && e.message || e); }
  }
  return JSON.stringify({err, ok, steps:60, chemIds: chemIds.length, firstErr});
})()`);

const after = {};
for (const s of sels) after[s] = await listenersOf(s);
const h1 = await heap();
const reg1 = await ev('window.__A.reg');
const iv1 = await ev('JSON.stringify(window.__A.iv)');
const to1 = await ev('JSON.stringify(window.__A.to)');

/* 顶 listener 增量 key */
const topKeys = await ev(`(() => {
  const A = window.__A; const arr = Object.entries(A.byKey).sort((a,b)=>b[1]-a[1]).slice(0,12);
  return JSON.stringify(arr);
})()`);

/* DOM 节点数 */
const dom = await ev(`JSON.stringify({all: document.getElementsByTagName('*').length, lsn: typeof window.__A.reg})`);

/* 撤销 / 重做 一致性 */
const undo = await ev(`(async () => {
  const api = NB.api, W = ms => new Promise(r=>setTimeout(r, ms));
  const sig = () => JSON.stringify(api.snapshot ? api.snapshot() : NB.state);
  const base = sig();
  // 做 8 步操作
  const ops = [];
  try { api.addPart && api.addPart('battery', 120, 200); ops.push('addPart battery'); } catch(e){ ops.push('ERR addPart '+e.message); }
  try { api.addPart && api.addPart('switch', 240, 200); ops.push('addPart switch'); } catch(e){ ops.push('ERR '+e.message); }
  try { api.addPart && api.addPart('bulb', 360, 200); ops.push('addPart bulb'); } catch(e){ ops.push('ERR '+e.message); }
  await W(120);
  const mid = sig();
  // 记录历史长度
  const H = (window.NB && NB.state) ? 1 : 0;
  // 全量撤销
  let n = 0;
  for (let i=0;i<40;i++){ const r = api.undo && api.undo(); if(!r) break; n++; await W(30); }
  const back = sig();
  // 全量重做
  let m = 0;
  for (let i=0;i<40;i++){ const r = api.redo && api.redo(); if(!r) break; m++; await W(30); }
  const fwd = sig();
  return JSON.stringify({ops, undoSteps:n, redoSteps:m, baseEqualsBack: base===back, midEqualsFwd: mid===fwd, baseLen:base.length, backLen:back.length, midLen:mid.length, fwdLen:fwd.length});
})()`);

console.log('=== 监听器（DOMDebugger，渲染 60 轮前后）===');
for (const s of sels) console.log(s.padEnd(16), before[s], '->', after[s], after[s] > before[s] ? '  ▲+' + (after[s] - before[s]) : '');
console.log('\n=== addEventListener 注册总数 ===');
console.log('before', reg0, 'after', reg1, 'delta', reg1 - reg0);
console.log('\n注册最多的 12 个 key（累计，含初始化）:\n' + topKeys);
console.log('\n=== 定时器 ===');
console.log('setInterval before', iv0, ' after', iv1);
console.log('setTimeout  before', to0, ' after', to1);
console.log('\n=== JS 堆 ===');
console.log('heap before', h0, ' after', h1, ' delta', h1 - h0, '(' + ((h1 - h0) / 1024).toFixed(1) + ' KB)');
console.log('\n=== 60 轮重绘 ===', cycles);
console.log('DOM', dom);
console.log('\n=== 撤销/重做一致性 ===');
console.log(undo);

await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
