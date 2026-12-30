/* audit602.mjs — 手机 / 平板 适配验收（v5.82）
   6 个视口 × 检查：页面横向溢出 / 元素出界 / 触控目标 <40px / 顶栏换行 / 抽屉对齐 / 画布可视高度
   用法: node tools/audit602.mjs [url] [--shot 目录] */
const url = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://127.0.0.1:5199/index.html';
const shotDir = (() => { const i = process.argv.indexOf('--shot'); return i > 0 ? process.argv[i + 1] : null; })();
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
await new Promise(r => setTimeout(r, 3200));

const cases = [
  ['iPhone SE 竖屏', 375, 667, 2],
  ['iPhone 14 竖屏', 390, 844, 3],
  ['手机横屏 844×390', 844, 390, 3],
  ['iPad mini 竖屏', 768, 1024, 2],
  ['MatePad 横屏', 1280, 800, 2],
  ['MatePad 竖屏', 800, 1280, 2],
  /* v5.108 批 2 新增：断点合并后必须补测的四个边界视口 */
  ['边1 竖屏720×1024', 720, 1024, 2],
  ['边2 竖屏900×1200', 900, 1200, 2],
  ['边3 横屏1024×600', 1024, 600, 2],
  ['边4 横屏844×390', 844, 390, 3],
];

const rows = [];
for (const [label, w, h, dpr] of cases) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: true });
  await new Promise(r => setTimeout(r, 800));
  const raw = await ev(`(() => {
    const de = document.documentElement;
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none'; };
    /* 触控目标：所有可见按钮 / 可点条目 */
    const sel = 'button,.btn,.tab,.tbtn,.tool,.reagent,.lib-cat,.lib-toggle,.exp-item,.zoom-btn,input[type=range]';
    const small = [];
    let total = 0;
    document.querySelectorAll(sel).forEach(b => {
      if (!vis(b)) return;
      total++;
      const r = b.getBoundingClientRect();
      if (r.height < 40 || r.width < 40) small.push((b.id || b.className.split(' ')[0] || b.tagName) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
    });
    /* 出界 */
    const over = [];
    document.querySelectorAll('.topbar,.top-actions,.tabs,.brand,#open-console,.library,.float-card,.float-log,.steps,.dtable-wrap,.view,.canvas-wrap').forEach(el => {
      if (!vis(el)) return;
      const r = el.getBoundingClientRect();
      if (r.right > innerWidth + 2 || r.left < -2) over.push((el.id || el.className.split(' ')[0]) + ' L' + Math.round(r.left) + ' R' + Math.round(r.right));
    });
    const tb = document.querySelector('.topbar').getBoundingClientRect();
    const cw = document.querySelector('.view.active .canvas-wrap');
    const lib = document.querySelector('.view.active .library');
    return JSON.stringify({
      vw: innerWidth, vh: innerHeight,
      hScroll: de.scrollWidth - de.clientWidth,
      tbH: Math.round(tb.height),
      canvas: cw ? Math.round(cw.getBoundingClientRect().height) : null,
      lib: lib && vis(lib) ? Math.round(lib.getBoundingClientRect().height) + '×' + Math.round(lib.getBoundingClientRect().width) : '隐藏',
      smallTotal: small.length, btnTotal: total,
      smallSample: [...new Set(small)].slice(0, 6),
      over: [...new Set(over)].slice(0, 4)
    });
  })()`);
  /* 抽屉是否与顶栏对齐 */
  const drawerOk = await ev(`(async () => {
    document.getElementById('chem-exps').click();
    await new Promise(r => setTimeout(r, 420));
    const d = document.querySelector('.drawer'), tb = document.querySelector('.topbar');
    const ok = d && Math.abs(d.getBoundingClientRect().top - tb.getBoundingClientRect().bottom) < 2;
    const r = d ? d.getBoundingClientRect() : null;
    const inView = r ? r.right <= innerWidth + 2 && r.width >= 200 : false;
    const x = d ? d.querySelector('.drawer-head .x') : null;
    const xr = x ? x.getBoundingClientRect() : null;
    if (x) x.click();
    await new Promise(r => setTimeout(r, 320));
    return JSON.stringify({ 对齐顶栏: ok, 宽度合适: inView, 关闭键: xr ? Math.round(xr.width) + '×' + Math.round(xr.height) : null });
  })()`);
  let o; try { o = JSON.parse(raw); } catch { o = { raw }; }
  let d; try { d = JSON.parse(drawerOk); } catch { d = { raw: drawerOk }; }
  rows.push({ 视口: label, 尺寸: w + '×' + h, ...o, 抽屉: d });
  if (shotDir) {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const f = `${shotDir}/adapt_${w}x${h}.png`;
    fs.writeFileSync(f, Buffer.from(shot.data, 'base64'));
    console.log('截图', f, fs.statSync(f).size, 'B');
  }
}
console.log(JSON.stringify(rows, null, 1));
await send('Emulation.clearDeviceMetricsOverride');
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
