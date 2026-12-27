/* audit602b.mjs — 手机端：物理页 / 文件控制台 / 试卷 三态截图与溢出检查 */
const url = process.argv[2] || 'http://127.0.0.1:5199/index.html';
const shotDir = process.argv[3] || '.';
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
const shot = async name => {
  const s = await send('Page.captureScreenshot', { format: 'png' });
  const f = `${shotDir}/${name}.png`;
  fs.writeFileSync(f, Buffer.from(s.data, 'base64'));
  console.log('截图', f, fs.statSync(f).size, 'B');
};
await send('Page.enable', {});
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
await new Promise(r => setTimeout(r, 3400));

const chk = () => ev(`(() => {
  const de = document.documentElement;
  const bad = [];
  document.querySelectorAll('.phy-tool,.p3-bar,.fcard,.float-card,.dtable-wrap,.modal-box,.console-box,.cf-item,.qz-card').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width > 1 && (r.right > innerWidth + 2 || r.left < -2 || r.bottom > innerHeight + 2)) bad.push((el.className.split(' ')[0]) + ' ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
  });
  return JSON.stringify({ hScroll: de.scrollWidth - de.clientWidth, out: [...new Set(bad)].slice(0, 6) });
})()`);

console.log('1 化学首页', await chk());
await shot('m1_chem');
await ev(`document.querySelector('.tab[data-view=phy]').click()`);
await new Promise(r => setTimeout(r, 900));
console.log('2 物理页', await chk());
await shot('m2_phy');
await ev(`NB.api.phy3d.on(true)`);
await new Promise(r => setTimeout(r, 1800));
console.log('3 物理 3D', await chk());
await shot('m3_phy3d');
await ev(`NB.api.phy3d.on(false)`);
await new Promise(r => setTimeout(r, 400));
await ev(`NB.api.openConsole && NB.api.openConsole()`);
await new Promise(r => setTimeout(r, 900));
console.log('4 文件控制台', await chk());
await shot('m4_console');
await ev(`NB.api.closeConsole && NB.api.closeConsole()`);
await new Promise(r => setTimeout(r, 500));
await ev(`document.querySelector('.tab[data-view=chem]').click()`);
await new Promise(r => setTimeout(r, 500));
await ev(`NB.api.qzOpen && NB.api.qzOpen()`);
await new Promise(r => setTimeout(r, 900));
console.log('5 试卷', await chk());
await shot('m5_quiz');
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
