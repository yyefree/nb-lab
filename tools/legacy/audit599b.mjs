/* audit599b.mjs — 平板适配 + 3D 帧率（第二轮审查补充）
   用法: node tools/audit599b.mjs [url] */
const url = process.argv[2] || 'http://localhost:5199/index.html';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const send = (method, params) => new Promise(r => {
  const rid = ++id;
  const h = ev => { const m = JSON.parse(ev.data); if (m.id === rid) { ws.removeEventListener('message', h); r(m.result); } };
  ws.addEventListener('message', h);
  ws.send(JSON.stringify({ id: rid, method, params }));
});
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return 'EXC ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0];
  return r.result ? r.result.value : undefined;
};
await new Promise(r => setTimeout(r, 3000));

const cases = [
  ['MatePad 横屏 (2560×1600 dpr2)', 1280, 800, 2],
  ['MatePad 竖屏 (1600×2560 dpr2)', 800, 1280, 2],
  ['小窗 1024×768', 1024, 768, 1],
];
for (const [label, w, h, dpr] of cases) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: true });
  await new Promise(r => setTimeout(r, 700));
  const out = await ev(`(() => {
    const de = document.documentElement;
    const over = [];
    document.querySelectorAll('.panel,#topbar #kb-tabs,.tbar,#tools,.chem-list,.phy-tools').forEach(el => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > innerWidth + 2 || r.left < -2)) over.push((el.id || el.className) + ' 出界 L' + Math.round(r.left) + ' R' + Math.round(r.right));
    });
    const small = [];
    document.querySelectorAll('button,.btn,.tab').forEach(b => {
      const r = b.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.height < 28 || r.width < 28)) small.push((b.id || b.textContent.trim().slice(0,8)) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
    });
    return JSON.stringify({
      vw: innerWidth, vh: innerHeight,
      hScroll: de.scrollWidth - de.clientWidth,
      over: [...new Set(over)].slice(0, 6),
      smallBtns: small.length, smallSample: small.slice(0, 5),
    });
  })()`);
  console.log(label, out);
}
await send('Emulation.clearDeviceMetricsOverride');

/* 3D 帧推进（rAF 改造后是否仍出帧）：必须先切到物理页，否则 canvas 隐藏会被 p3frame 主动跳过 */
const fps = await ev(`(async () => {
  const tab = [...document.querySelectorAll('#kb-tabs button')].find(b => /物理/.test(b.textContent));
  if (tab) tab.click();
  await new Promise(r => setTimeout(r, 600));
  const P3 = NB.api.phy3d;
  P3.on(true);
  const s0 = P3.stats();
  await new Promise(r => setTimeout(r, 1500));
  const s1 = P3.stats();
  P3.on(false);
  const s2 = P3.stats();
  await new Promise(r => setTimeout(r, 800));
  const s3 = P3.stats();
  const vis = (() => { const c = document.getElementById('phy3d'); return c ? { w: c.clientWidth, h: c.clientHeight, off: c.offsetParent === null } : null; })();
  return JSON.stringify({ canvas: vis, framesAtStart: s0 && s0.frames, framesAfter: s1 && (s1.frames || 0),
    fps: s1 && s1.fps, faces: s1 && s1.faces, framesOff: s2 && (s2.frames || 0), framesAfterOff: s3 && (s3.frames || 0) });
})()`);
console.log('3D 帧推进:', fps);
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
