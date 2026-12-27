/* audit601e.mjs — 真实节奏（两次点击间隔 400ms）下撤销粒度 */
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

console.log(await ev(`(async () => {
  const api = NB.api, W = ms => new Promise(r=>setTimeout(r,ms));
  const nOf = () => (JSON.parse(JSON.stringify(api.snapshot())).parts || []).length;
  document.querySelector('.tab[data-view=phy]').click();
  await W(900);
  const r = [];
  // 两次「人手点击」间隔 400ms
  const c0 = nOf();
  api.addPart('resistor', 300, 300); await W(400);
  api.addPart('resistor', 360, 300); await W(400);
  const c1 = nOf();
  api.undo(); await W(120);
  const c2 = nOf();
  api.undo(); await W(120);
  const c3 = nOf();
  r.push({ 间隔400ms连加两件: { 前:c0, 加后:c1, 撤销1次:c2, 撤销2次:c3, 每次退一件: (c1-c2)===1 && (c2-c3)===1 } });
  // 拖拽是否被合并（模拟连续位置变化）
  await W(1000);
  const d0 = nOf();
  const pid = (JSON.parse(JSON.stringify(api.snapshot())).parts).slice(-1)[0];
  // 直接改坐标模拟拖拽，每 60ms 一次，共 20 次
  const before = nOf();
  for (let i=0;i<20;i++){ try{ api.parts && api.parts(); }catch(e){} await W(60); }
  r.push({ 说明: '拖拽合并靠 busy() 判定，需真实指针事件，此处仅记录采样周期 250ms' });
  return JSON.stringify(r, null, 1);
})()`));

await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
