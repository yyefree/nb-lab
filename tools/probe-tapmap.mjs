// probe-tapmap.mjs — 用 Chrome 复刻手机 WebView 的 CSS 尺寸，导出关键控件中心点的「物理像素」坐标
// 背景：模拟器截图上目测坐标误差太大（图形被缩放渲染），导致 uinput 点空。
//       鸿蒙手机模拟器 1280×2832、density 3、WebView 顶边 y=137 → CSS 视口约 427×898。
// 用法：node tools/probe-tapmap.mjs [--css=427x898] [--top=137] [--dpr=3]
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const [cw, ch] = (arg('css') || '427x898').split('x').map(Number);
const TOP = Number(arg('top') || 137);
const DPR = Number(arg('dpr') || 3);
const url = arg('url') || 'http://127.0.0.1:5199/index.html';
const PORT = 9222;

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
let tab = list.find((t) => t.type === 'page' && t.url.includes('probe-tapmap'));
if (!tab) tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let rid = 0;
const send = (method, params) => new Promise((r) => {
  const id = ++rid;
  const h = (e) => { const m = JSON.parse(e.data); if (m.id === id) { ws.removeEventListener('message', h); r(m.result); } };
  ws.addEventListener('message', h);
  ws.send(JSON.stringify({ id, method, params: params || {} }));
});
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: cw, height: ch, deviceScaleFactor: DPR, mobile: true });
await send('Page.navigate', { url: url + '?tapmap=' + Date.now() });
await new Promise((r) => setTimeout(r, 2800));

const res = await send('Runtime.evaluate', {
  expression: `(() => {
    const pick = [];
    const add = (label, sel) => {
      const e = document.querySelector(sel);
      if (!e) return;
      const r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      pick.push({ label, sel, x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) });
    };
    document.querySelectorAll('.tabs .tab').forEach((e, i) => {
      const r = e.getBoundingClientRect();
      pick.push({ label: 'tab' + i + ':' + (e.textContent || '').trim().slice(0, 8), sel: '.tabs .tab', x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) });
    });
    add('open-console', '#open-console');
    add('btn-lib', '#open-lib');
    add('float-log', '.float-log');
    add('lib-cat-liquids', '.lib-cats button[data-cat="liquid"]');
    add('btn-资料', '#open-measure');
    add('tabbar-first-tool', '.top-actions .tbtn');
    return pick;
  })()`, returnByValue: true, awaitPromise: true,
});
const items = res.result.value || [];
console.log(`CSS ${cw}x${ch} dpr=${DPR} top=${TOP} → 物理坐标 = css*dpr + top(纵轴)`);
for (const it of items) {
  console.log(`${String(it.label).padEnd(22)} css(${it.x},${it.y}) ${it.w}x${it.h}  → phys(${Math.round(it.x * DPR)}, ${Math.round(it.y * DPR + TOP)})`);
}
ws.close();
