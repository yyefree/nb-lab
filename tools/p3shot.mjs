/* p3shot.mjs — 切到物理页 → 开 3D → 断言出帧 → 截图 */
const url = process.argv[2] || 'http://localhost:5199/index.html';
const out = process.argv[3] || 'shot_v580_3d.png';
import fs from 'node:fs';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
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
await send('Page.enable', {});
try { await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false }); }
catch (e) { console.log('metrics 跳过:', e.message); }
await new Promise(r => setTimeout(r, 3200));
console.log('切物理页+开3D:', await ev(`(async () => {
  document.querySelector('.tab[data-view=phy]').click();
  await new Promise(r => setTimeout(r, 700));
  const P3 = NB.api.phy3d;
  P3.on(true);
  const c = document.getElementById('phy3d');
  const before = (P3.stats() || {}).frames || 0;
  await new Promise(r => setTimeout(r, 1600));
  const s = P3.stats() || {};
  return JSON.stringify({ canvas: c ? c.clientWidth + '×' + c.clientHeight : null, framesBefore: before, framesNow: s.frames, fps: s.fps, faces: s.faces, on: s.on });
})()`));
await new Promise(r => setTimeout(r, 300));
const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
console.log('截图', out, fs.statSync(out).size, 'B');
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
