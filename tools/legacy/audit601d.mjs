/* audit601d.mjs — 复现：操作后 700ms 内撤销是否失效 */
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

console.log('=== 快速操作后立刻撤销 ===');
console.log(await ev(`(async () => {
  const api = NB.api, W = ms => new Promise(r=>setTimeout(r,ms));
  const nOf = () => (JSON.parse(JSON.stringify(api.snapshot())).parts || []).length;
  document.querySelector('.tab[data-view=phy]').click();
  await W(900);
  const r = [];
  // 场景 A：加件后立刻撤销（100ms 内）
  const a0 = nOf();
  api.addPart('resistor', 300, 300);
  const a1 = nOf();
  await W(80);
  api.undo();
  await W(60);
  const a2 = nOf();
  r.push({场景:'A 加件后 80ms 撤销', 前:a0, 加后:a1, 撤销后:a2, 生效: a2 === a0 - 1 || a2 === a0});
  // 场景 B：加件后等 900ms 再撤销
  await W(1000);
  const b0 = nOf();
  api.addPart('resistor', 340, 300);
  const b1 = nOf();
  await W(950);
  api.undo();
  await W(60);
  const b2 = nOf();
  r.push({场景:'B 加件后 950ms 撤销', 前:b0, 加后:b1, 撤销后:b2, 生效: b2 === b0});
  // 场景 C：连续两次快速操作后撤销一次，是否只退一步
  await W(1000);
  const c0 = nOf();
  api.addPart('resistor', 380, 300); api.addPart('resistor', 420, 300);
  const c1 = nOf();
  await W(950);
  api.undo();
  await W(60);
  const c2 = nOf();
  r.push({场景:'C 连加两件（同窗口）后撤销一次', 前:c0, 加后:c1, 撤销后:c2, 一次退件数: c1 - c2, 期望:1});
  return JSON.stringify(r, null, 1);
})()`));

await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
