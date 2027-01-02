// probe-mobile-header.mjs — 手机竖屏顶栏「品牌区被页签压住」回归探针（2027-01-02）
// 背景：鸿蒙手机竖屏截图里，左上角 logo（.brand）右侧被第一个页签盖住，品牌文字被隐藏后
//       剩下的 30px logo 与 .tabs 重叠，视觉上像布局坏掉。上架截图前必须量清楚。
// 断言：①.brand 与 .tabs 的矩形不相交（允许 0.5px 误差）②.tabs 第一个页签不越到 .brand 左侧
//       ③#open-console 不与 .tabs 重叠
// 用法：node tools/probe-mobile-header.mjs [--url=...] [--shot=1]
import fs from 'node:fs';
import path from 'node:path';

const argUrl = (process.argv.find((a) => a.startsWith('--url=')) || '').slice(6)
    || 'http://127.0.0.1:5199/index.html';
const wantShot = process.argv.includes('--shot=1');
const PORT = 9222;
const OUT = path.resolve(import.meta.dirname, '..', 'shots');

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
let probe = list.find((t) => t.type === 'page' && t.url.includes('probe-mobile-header'));
if (!probe) {
  probe = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
}
const ws = new WebSocket(probe.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let rid = 0;
const send = (method, params) => new Promise((r) => {
  const id = ++rid;
  const h = (e) => { const m = JSON.parse(e.data); if (m.id === id) { ws.removeEventListener('message', h); r(m.result); } };
  ws.addEventListener('message', h);
  ws.send(JSON.stringify({ id, method, params: params || {} }));
});
const val = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value;
await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });

// 鸿蒙 Mate 90 Pro 模拟器 1280×2832，density 3 → CSS 约 427×944；另测几档常见手机宽度
const CASES = [[427, 944], [412, 915], [393, 873], [360, 780], [320, 640]];

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } };

for (const [w, h] of CASES) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 3, mobile: true });
  await send('Page.navigate', { url: argUrl + '?probe-mh=' + Date.now() });
  await new Promise((r) => setTimeout(r, 2600));
  const g = await val(`(() => {
    const R = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height }; };
    const tabs = document.querySelector('.tabs');
    const firstTab = tabs && tabs.querySelector('.tab');
    return {
      tb: R('.topbar'), brand: R('.brand'), logo: R('.logo'), tabs: R('.tabs'),
      firstTab: firstTab ? (() => { const r = firstTab.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width }; })() : null,
      con: R('#open-console'),
      brandTxtShown: !!document.querySelector('.brand-txt') && getComputedStyle(document.querySelector('.brand-txt')).display !== 'none',
      vw: innerWidth,
    };
  })()`);
  const tag = `${w}×${h}`;
  if (g.brand && g.tabs) {
    const overlap = Math.min(g.brand.r, g.tabs.r) - Math.max(g.brand.l, g.tabs.l);
    ok(overlap <= 0.5, `${tag}：品牌区与页签不重叠（重叠 ${overlap.toFixed(1)}px）`);
    ok(g.firstTab && g.firstTab.l >= g.brand.l - 0.5, `${tag}：首个页签起点不小于品牌区左缘（tab.l=${g.firstTab && g.firstTab.l.toFixed(1)} brand.l=${g.brand.l.toFixed(1)}）`);
  } else {
    fail++; console.log(`  ✗ ${tag}：找不到 .brand / .tabs`);
  }
  if (g.con && g.tabs) {
    const ov = Math.min(g.con.r, g.tabs.r) - Math.max(g.con.l, g.tabs.l);
    ok(ov <= 0.5, `${tag}：文件控制台按钮不与页签重叠（重叠 ${ov.toFixed(1)}px）`);
  }
  console.log(`    · ${tag} brand=[${g.brand.l.toFixed(0)},${g.brand.r.toFixed(0)}] logo.w=${g.logo.w.toFixed(0)} tabs=[${g.tabs.l.toFixed(0)},${g.tabs.r.toFixed(0)}] tab1.l=${g.firstTab.l.toFixed(0)} con.l=${g.con.l.toFixed(0)} brandTxt=${g.brandTxtShown}`);
  if (wantShot) {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, `probe-mobile-header-${w}x${h}.png`), Buffer.from(shot.data, 'base64'));
  }
}
console.log(`\n合计：通过 ${pass}，失败 ${fail}`);
ws.close();
process.exit(fail ? 1 : 0);
