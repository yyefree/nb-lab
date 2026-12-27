/* audit601b.mjs — 第三轮审查 B：撤销/重做语义、签名开销、堆增长曲线、历史栈上界 */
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
  const ex = r.result?.exceptionDetails;
  if (ex) return 'EXC ' + (ex.exception?.description || ex.text).split('\n')[0];
  return r.result?.result ? r.result.result.value : undefined;
};
await send('Page.enable', {});
await send('Runtime.enable', {});
await send('HeapProfiler.enable', {});
await send('Page.navigate', { url });
await new Promise(r => setTimeout(r, 3600));

const heap = async () => {
  await send('HeapProfiler.collectGarbage', {});
  await new Promise(r => setTimeout(r, 300));
  const h = await send('Runtime.getHeapUsage', {});
  return h.result.usedSize;
};

/* ---------- 1. 撤销 / 重做 语义（尊重 700ms 采样周期）---------- */
console.log('=== 1. 撤销/重做（每步后等 950ms 让采样器记录）===');
console.log(await ev(`(async () => {
  const api = NB.api, W = ms => new Promise(r=>setTimeout(r, ms));
  document.querySelector('.tab[data-view=phy]').click();
  await W(500);
  const sig = () => JSON.stringify(api.snapshot());
  const base = sig();
  const log = [];
  const steps = [
    () => api.addPart('battery', 120, 180),
    () => api.addPart('switch', 260, 180),
    () => api.addPart('bulb', 400, 180)
  ];
  for (const f of steps) { try { f(); } catch(e){ log.push('ERR '+e.message); } await W(950); }
  await W(400);
  const mid = sig();
  let n = 0; while (n < 40) { const r = api.undo(); if (r === undefined) break; n++; await W(60); }
  const back = sig();
  let m = 0; while (m < 40) { const r = api.redo(); if (r === undefined) break; m++; await W(60); }
  const fwd = sig();
  return JSON.stringify({
    操作数: 3, 撤销步数: n, 重做步数: m,
    撤销后回到初始: base === back,
    重做后回到终态: mid === fwd,
    长度: { base: base.length, mid: mid.length, back: back.length, fwd: fwd.length },
    err: log
  });
})()`));

/* ---------- 2. 签名 sig() 开销（含压力态）---------- */
console.log('\n=== 2. 历史签名开销（每 700ms 一次全量 JSON）===');
console.log(await ev(`(async () => {
  const api = NB.api, W = ms => new Promise(r=>setTimeout(r, ms));
  const bench = (label) => {
    const t0 = performance.now();
    for (let i=0;i<50;i++) api.snapshot();   // 快照是 sig 同量级的全量序列化
    const t1 = performance.now();
    return { label, msPerCall: +((t1-t0)/50).toFixed(3) };
  };
  const out = [bench('当前状态')];
  // 压力：塞 60 个元件 + 40 条导线
  try {
    for (let i=0;i<60;i++) api.addPart(['battery','switch','bulb','rheostat','resistor'][i%5], 40+(i%10)*50, 100+Math.floor(i/10)*45);
    await W(200);
    out.push(bench('60 元件'));
  } catch(e) { out.push({label:'压力失败', err:e.message}); }
  return JSON.stringify(out);
})()`));

/* ---------- 3. 堆增长曲线：纯重绘 ---------- */
console.log('\n=== 3. 堆增长（纯重绘，每 100 轮 GC 后测量）===');
const hStart = await heap();
const curve = [hStart];
for (let k = 1; k <= 3; k++) {
  await ev(`(async () => { const api=NB.api, W=ms=>new Promise(r=>setTimeout(r,ms));
    for (let i=0;i<100;i++){ api.renderChem(); api.renderPhy(); await W(6); } return 1; })()`);
  curve.push(await heap());
}
console.log('heap 起点', hStart, '\n每 100 轮后:', curve.slice(1).join(' / '),
  '\n各段增量 KB:', curve.slice(1).map((v, i) => ((v - curve[i]) / 1024).toFixed(1)).join(' / '));

/* ---------- 4. 历史栈上界 ---------- */
console.log('\n=== 4. 历史栈上界（LIMIT 应为 80）===');
console.log(await ev(`(async () => {
  const api = NB.api, W = ms => new Promise(r=>setTimeout(r,ms));
  let ok = 0;
  for (let i=0;i<100;i++){
    try { api.addPart('bulb', 30+(i%12)*52, 120+Math.floor(i/12)*40); ok++; } catch(e){}
    if (i%3===0) await W(760);
  }
  await W(900);
  let n = 0; while (n < 200) { const r = api.undo(); if (r === undefined) break; n++; await W(25); }
  return JSON.stringify({加入件数: ok, 可撤销步数: n, 上界命中: n >= 79 && n <= 80});
})()`));

await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
