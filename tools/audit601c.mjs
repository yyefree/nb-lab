/* audit601c.mjs — 撤销/重做 语义复核（undo() 无返回值，改用状态签名判定） */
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
await send('Page.navigate', { url });
await new Promise(r => setTimeout(r, 3600));

console.log('=== 撤销/重做 语义 ===');
console.log(await ev(`(async () => {
  const api = NB.api, W = ms => new Promise(r=>setTimeout(r,ms));
  document.querySelector('.tab[data-view=phy]').click();
  await W(600);
  const sig = () => JSON.stringify(api.snapshot());
  const nOf = s => (JSON.parse(s).parts || []).length;
  const base = sig(), n0 = nOf(base);
  for (const [t,x,y] of [['battery',120,180],['switch',260,180],['bulb',400,180]]) { api.addPart(t,x,y); await W(950); }
  await W(500);
  const mid = sig(), n1 = nOf(mid);
  // 一直撤销到不再变化
  let n = 0, prev = mid;
  for (let i=0;i<50;i++){ api.undo(); await W(45); const s = sig(); if (s === prev) break; prev = s; n++; }
  const back = sig(), n2 = nOf(back);
  // 一直重做到不再变化
  let m = 0; prev = back;
  for (let i=0;i<50;i++){ api.redo(); await W(45); const s = sig(); if (s === prev) break; prev = s; m++; }
  const fwd = sig(), n3 = nOf(fwd);
  return JSON.stringify({
    元件数: {初始:n0, 加三件后:n1, 全撤销后:n2, 全重做后:n3},
    撤销步数: n, 重做步数: m,
    撤销后等于初始: back === base,
    重做后等于终态: fwd === mid,
    初始串长: base.length, 终态串长: mid.length
  });
})()`));

console.log('\n=== 历史栈上界（LIMIT=80）===');
console.log(await ev(`(async () => {
  const api = NB.api, W = ms => new Promise(r=>setTimeout(r,ms));
  const sig = () => JSON.stringify(api.snapshot());
  const nOf = s => (JSON.parse(s).parts || []).length;
  for (let i=0;i<100;i++){ api.addPart('bulb', 30+(i%12)*52, 120+Math.floor(i/12)*40); if (i%3===0) await W(760); }
  await W(900);
  const before = nOf(sig());
  let n = 0, prev = sig();
  for (let i=0;i<200;i++){ api.undo(); await W(22); const s = sig(); if (s === prev) break; prev = s; n++; }
  const after = nOf(sig());
  return JSON.stringify({加件后元件数: before, 可撤销步数: n, 撤到底元件数: after, 上界80命中: n>=78 && n<=81});
})()`));

await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
