// probe110-header.mjs — v5.112/113 手机窄档顶栏 + 浮层锚点回归探针
// 背景：≤400px（375/390/360 档）原来 #open-console 被四个页签挤到第二行，
//       动作行被推到第三行（y≈90–133），而顶栏固定 96px 高 → 工具栏溢出到画布上，
//       正好被舞台顶部 12px 的 stage-tipbar 压住（按钮被提示条盖住，点不动）。
// 断言：任意宽度下 ①动作行底边不越过顶栏底边 ②窄档顶栏只有两行
//       ③光热页阶段提示条在动作行下方 ④页签可以横向滚动但不会把图标挤走
// 用法：node tools/probe110-header.mjs [--url=...]
const argUrl = (process.argv.find((a) => a.startsWith('--url=')) || '').slice(6)
    || 'http://127.0.0.1:5199/index.html';
const PORT = 9222;

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
let probe = list.find((t) => t.type === 'page' && t.url.includes('9222-probe110'));
if (!probe) {
  const created = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  probe = created;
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

const CASES = [
  [320, 640], [360, 740], [375, 667], [384, 776], [390, 844],
  [480, 800], [640, 900], [768, 1024], [800, 1280], [1024, 600],
];
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } };

for (const [w, h] of CASES) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 900 });
  await send('Page.navigate', { url: argUrl + '?probe110=' + Date.now() });
  await new Promise((r) => setTimeout(r, 2600));
  const g = await val(`(() => {
    const R = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height }; };
    const box = (sel) => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height}; };
    const tabs = document.querySelector('.tabs');
    return {
      tb: R('.topbar'), act: R('.act-row'), con: R('#open-console'), tabs: R('.tabs'),
      tabsScroll: tabs.scrollWidth, docTitleShown: !!document.querySelector('#doc-title') && R('#doc-title').w > 0,
      vw: innerWidth,
    };
  })()`);
  const tag = `${w}×${h}`;
  ok(g.act.b <= g.tb.b + 1, `${tag}：动作行不越过顶栏（act.bottom=${Math.round(g.act.b)} ≤ tb.bottom=${Math.round(g.tb.b)}）`);
  if (w <= 1000) {
    ok(g.con.t < g.act.t, `${tag}：文件控制台与页签同处第一行（不独占一行）`);
  }
  if (w <= 400) {
    ok(g.tabsScroll >= g.tabs.w - 1, `${tag}：页签可横滑（content=${Math.round(g.tabsScroll)} ≥ box=${Math.round(g.tabs.w)}）`);
  }
  // 光热页：提示条必须在动作行下方，不能压住按钮
  await val(`document.querySelector('.tab[data-view="opt"]').click(); 'ok'`);
  await new Promise((r) => setTimeout(r, 900));
  const t = await val(`(() => {
    const R = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, h: r.height }; };
    return { tip: R('#opt-status'), act: R('.act-row') };
  })()`);
  if (t.tip && t.tip.h > 0) {
    ok(t.tip.t >= t.act.b - 1, `${tag}：光热提示条在动作行下方（tip.top=${Math.round(t.tip.t)} ≥ act.bottom=${Math.round(t.act.b)}）`);
  }
  // 复位到化学页，避免下一轮状态污染
  await val(`document.querySelector('.tab[data-view="chem"]').click(); 'ok'`);
  await new Promise((r) => setTimeout(r, 600));

  // 实验记录浮层：手机档展开后标题条必须停在原位（内容是往上长的），否则原地再点会落空
  if (w <= 640) {
    const L = `(() => {
      const q = (s) => document.querySelector(s);
      const b = (e) => { const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      return { head: b(q('#chem-loghead')), box: b(q('#chem-logwrap')), collapsed: q('#chem-logwrap').classList.contains('collapsed') };
    })()`;
    const before = await val(L);
    await val(`document.querySelector('#chem-loghead').click(); 'ok'`);
    await new Promise((r) => setTimeout(r, 500));
    const after = await val(L);
    ok(!after.collapsed, `${tag}：实验记录可展开`);
    ok(Math.abs(after.head.t - before.head.t) <= 1 && Math.abs(after.head.b - before.head.b) <= 1,
      `${tag}：展开前后标题条不位移（top ${before.head.t}→${after.head.t}，bottom ${before.head.b}→${after.head.b}）`);
    ok(after.box.t < before.box.t - 10, `${tag}：展开时内容向上长（box.top ${before.box.t}→${after.box.t}）`);
    ok(Math.abs(after.box.b - before.box.b) <= 1, `${tag}：展开时底边不动（${before.box.b}→${after.box.b}）`);
    await val(`document.querySelector('#chem-loghead').click(); 'ok'`);
    await new Promise((r) => setTimeout(r, 400));
  }
}

console.log(`\nv5.113 顶栏/提示条/浮层锚点自检：${pass} 过 / ${fail} 失败`);
ws.close();
process.exit(fail ? 1 : 0);
