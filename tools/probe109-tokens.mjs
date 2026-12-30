/* tools/probe109-tokens.mjs — v5.111（批 4）tokens 断言探针
 *
 * 目的：`styles/tokens.css` 是器材库位置的唯一出口，共 13 个变量。
 *       本探针直接在 6 个视口下读 :root 的 computed 自定义属性，
 *       逐项断言取值，再顺手验证「库到底在侧还是在底」与变量一致。
 *       任何一次改断点/改数字，只要和这里的期望表不一致就会红。
 *
 * 用法：node tools/probe109-tokens.mjs [url]
 * 前置：127.0.0.1:5199 静态服务 + 9222 无头 Chrome（同 audit602/probe107）
 */

const url = process.argv[2] || 'http://127.0.0.1:5199/index.html';

const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then((r) => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const send = (method, params) => new Promise((r) => {
  const rid = ++id;
  const h = (e) => { const m = JSON.parse(e.data); if (m.id === rid) { ws.removeEventListener('message', h); r(m.result); } };
  ws.addEventListener('message', h);
  ws.send(JSON.stringify({ id: rid, method, params: params || {} }));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.enable');
await send('Runtime.enable');
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __err: (r.exceptionDetails.exception || {}).description || r.exceptionDetails.text };
  return r.result.value;
};

let pass = 0, fail = 0;
const ck = (n, c, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); c ? pass++ : fail++; };

/* ── 13 个库位置变量的期望值 ──
   侧栏底栏两套「盘」：SIDE / BOTTOM，只有库宽随断点变。 */
const SIDE = (w) => ({
  '--lib-cols': `minmax(0,1fr) ${w}`,
  '--lib-rows': 'none',
  '--lib-rail-cols': 'minmax(0,1fr) 54px',
  '--lib-rail-rows': 'none',
  '--lib-border-left': '1px solid #313841',
  '--lib-border-top': '0',
  '--lib-top-dir': 'column',
  '--lib-top-jc': 'flex-start',
  '--lib-top-pad': '10px 7px',
  '--lib-rail-wm': 'vertical-rl',
  '--lib-rail-ls': '3px',
  '--lib-rail-fs': '11px',
  '--lib-rail-toggle': '40px',
});
const BOTTOM = {
  '--lib-cols': '1fr',
  '--lib-rows': 'minmax(0,1fr) 38%',
  '--lib-rail-cols': '1fr',
  '--lib-rail-rows': 'minmax(0,1fr) 52px',
  '--lib-border-left': '0',
  '--lib-border-top': '1px solid #313841',
  '--lib-top-dir': 'row',
  '--lib-top-jc': 'center',
  '--lib-top-pad': '6px 10px',
  '--lib-rail-wm': 'horizontal-tb',
  '--lib-rail-ls': '1px',
  '--lib-rail-fs': '12.5px',
  '--lib-rail-toggle': '44px',
};

/* ── 6 个视口：覆盖 5 个宽度档（>1180 / 881–1180 / ≤880 竖屏 / ≤880 横屏矮屏 / ≤640）+ 高 ≤480 ── */
const CASES = [
  { w: 1280, h: 800,  name: '桌面 1280×800',            pos: 'side',   libW: '268px' },
  { w: 1024, h: 600,  name: '窄桌面 1024×600（≤1180）',   pos: 'side',   libW: '224px' },
  { w: 900,  h: 1200, name: '平板竖屏 900×1200（>880）',  pos: 'side',   libW: '224px' },
  { w: 768,  h: 1024, name: '平板竖屏 768×1024（≤880）',  pos: 'bottom', libW: '224px' },
  { w: 390,  h: 844,  name: '手机竖屏 390×844',          pos: 'bottom', libW: '224px' },
  { w: 844,  h: 390,  name: '手机横屏 844×390（高≤480）', pos: 'side',   libW: '216px' },
];

const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const cssOf = `(() => {
  const cs = getComputedStyle(document.documentElement);
  const keys = ['--lib-cols','--lib-rows','--lib-rail-cols','--lib-rail-rows','--lib-border-left',
    '--lib-border-top','--lib-top-dir','--lib-top-jc','--lib-top-pad','--lib-rail-wm',
    '--lib-rail-ls','--lib-rail-fs','--lib-rail-toggle','--lib-w','--lib-pos'];
  const out = {};
  for (const k of keys) out[k] = cs.getPropertyValue(k);
  const v = document.querySelector('.view.active') || document.querySelector('.view');
  const lib = v.querySelector('.library');
  const cv = v.querySelector('.canvas-wrap');
  const lb = lib.getBoundingClientRect(), cb = cv.getBoundingClientRect();
  out.box = { libW: Math.round(lb.width), libH: Math.round(lb.height),
    underCanvas: lb.top >= cb.bottom - 2, rightOfCanvas: lb.left >= cb.right - 2,
    libRight: Math.round(lb.right), libBottom: Math.round(lb.bottom),
    vw: innerWidth, vh: innerHeight };
  return out;
})()`;

for (const c of CASES) {
  console.log(`\n[${c.name}]`);
  await send('Emulation.setDeviceMetricsOverride', { width: c.w, height: c.h, deviceScaleFactor: 1, mobile: c.w <= 900 });
  await send('Page.navigate', { url });
  await sleep(2400);
  const got = await ev(cssOf);
  if (!got || got.__err) { ck(c.name + ' 读取 token', false, got); continue; }

  const exp = c.pos === 'side' ? SIDE(c.libW) : BOTTOM;
  let bad = [];
  for (const [k, v] of Object.entries(exp)) {
    if (norm(got[k]) !== norm(v)) bad.push(`${k}: 期望 ${v} 实得 ${norm(got[k])}`);
  }
  ck(`${c.name}：13 个库位置 token 全部命中期望`, bad.length === 0, bad.length ? bad : undefined);

  ck(`${c.name}：--lib-w = ${c.libW}`, norm(got['--lib-w']) === c.libW, norm(got['--lib-w']));
  ck(`${c.name}：--lib-pos = ${c.pos}`, norm(got['--lib-pos']) === c.pos, norm(got['--lib-pos']));

  /* 变量说的位置，实际盒模型得对得上 */
  const b = got.box;
  if (c.pos === 'bottom') {
    ck(`${c.name}：库真的在画布下方`, b.underCanvas === true, b);
    ck(`${c.name}：底栏库横向铺满`, Math.abs(b.libW - b.vw) <= 2, { libW: b.libW, vw: b.vw });
  } else {
    ck(`${c.name}：库真的在画布右侧`, b.rightOfCanvas === true, b);
    ck(`${c.name}：侧栏宽 = ${c.libW}`, Math.abs(b.libW - parseFloat(c.libW)) <= 2, { libW: b.libW });
    ck(`${c.name}：侧栏贴右边缘`, Math.abs(b.libRight - b.vw) <= 2, { libRight: b.libRight, vw: b.vw });
  }
}

console.log(`\nv5.111 tokens 自检：${pass} 过 / ${fail} 失败`);
ws.close();
process.exit(fail ? 1 : 0);
