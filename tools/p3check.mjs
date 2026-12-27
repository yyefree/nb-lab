/* p3check.mjs — 诊断 3D canvas 尺寸与 rAF 是否真的被调度 */
const url = process.argv[2] || 'http://localhost:5199/index.html';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const send = (method, params) => new Promise(r => {
  const rid = ++id;
  const h = e => { const m = JSON.parse(e.data); if (m.id === rid) { ws.removeEventListener('message', h); r(m.result); } };
  ws.addEventListener('message', h);
  ws.send(JSON.stringify({ id: rid, method, params }));
});
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return 'EXC ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0];
  return r.result ? r.result.value : undefined;
};
await new Promise(r => setTimeout(r, 3000));
console.log(await ev(`JSON.stringify([...document.querySelectorAll('#kb-tabs button')].map(b => b.textContent.trim() + '|' + (b.dataset.k || b.dataset.view || ''))) `));
console.log('切页:', await ev(`(async () => {
  const tab = [...document.querySelectorAll('#kb-tabs button')].find(b => /物理/.test(b.textContent));
  tab.click();
  await new Promise(r => setTimeout(r, 800));
  const c = document.getElementById('phy3d');
  const v = document.getElementById('view-phy');
  return JSON.stringify({
    views: [...document.querySelectorAll('[id^=view-]')].map(x => x.id + ':' + x.className),
    canvas: c ? { w: c.clientWidth, h: c.clientHeight, cls: c.className, display: getComputedStyle(c).display } : null,
    phyVisible: v ? getComputedStyle(v).display : null,
  });
})()`));
console.log('rAF 计数 + 3D:', await ev(`(async () => {
  let n = 0; const orig = window.requestAnimationFrame;
  window.requestAnimationFrame = f => orig(t => { n++; return f(t); });
  const P3 = NB.api.phy3d;
  P3.on(true);
  await new Promise(r => setTimeout(r, 1200));
  const c = document.getElementById('phy3d');
  const s = P3.stats();
  P3.on(false);
  await new Promise(r => setTimeout(r, 500));
  const n1 = n;
  window.requestAnimationFrame = orig;
  return JSON.stringify({ rafCalls: n1, canvas: c ? c.clientWidth + '×' + c.clientHeight : null, stats: s });
})()`));
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
