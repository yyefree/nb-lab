// probe621-typography.mjs — v5.117 排版批次审查：字号下限 / 浮层钉底 / 横向溢出 / 顶栏基线
//   A. 字号：全站可见文字（除 SVG 画布文字）≥ 12px，四个模块页都查，五档宽度都查
//   B. 横向溢出：每档每页 document 不出横向滚动条
//   C. 浮层钉底：实验记录标题条收起/展开同一位置（上下差 ≤2px），展开时标题条在内容下方
//   D. 顶栏：各档高度仍在基线上（1280→52、1024→100、375→96、横屏→56）
//   E. 文字不裁切：顶栏页签/按钮/库分类/改名按钮的文字没有被裁掉
// 用法：node tools/probe621-typography.mjs [--url=...]
const argUrl = (process.argv.find((a) => a.startsWith('--url=')) || '').slice(6)
  || 'http://127.0.0.1:5199/index.html';
const PORT = 9222;

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
let page = list.find((t) => t.type === 'page' && t.url.includes('9222-probe621'));
if (!page) page = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let rid = 0;
const send = (method, params) => new Promise((r) => {
  const id = ++rid;
  const h = (e) => { const m = JSON.parse(e.data); if (m.id === id) { ws.removeEventListener('message', h); r(m.result); } };
  ws.addEventListener('message', h);
  ws.send(JSON.stringify({ id, method, params: params || {} }));
});
const val = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __err: r.exceptionDetails.text };
  return r.result.value;
};
await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } };
const info = (m) => console.log('  ·  ' + m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const errs = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    errs.push(d.exception && d.exception.description ? d.exception.description.split('\n')[0] : d.text);
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    errs.push('console.error: ' + (m.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 120));
  }
});

const goto = async (w, h, tag) => {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 900 });
  await send('Page.navigate', { url: argUrl + '?' + tag + '=' + Date.now() });
  await sleep(2700);
};

// 走一遍四个模块页签，右侧按 id 记录
const clickTab = async (i) => {
  await val(`(() => { const t = document.querySelectorAll('.tab')[${i}]; if (t) t.click(); return !!(t); })()`);
  await sleep(600);
};

// 统计当前页（含所有可见子元素）里字号 <12 的文字元素
const SMALL_AUDIT = `(() => {
  const out = [];
  const root = document.body;
  const all = root.querySelectorAll('*');
  for (const el of all) {
    if (el.namespaceURI && el.namespaceURI.includes('svg')) continue;   // SVG 画布文字随 viewBox 缩放，另算
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    // 只统计自己有直接文字的元素
    let txt = '';
    for (const n of el.childNodes) if (n.nodeType === 3) txt += n.nodeValue;
    txt = txt.trim();
    if (!txt) continue;
    const fs = parseFloat(cs.fontSize);
    if (fs < 11.95) out.push({ sel: (el.id ? '#' + el.id : el.className || el.tagName), fs: +fs.toFixed(2), txt: txt.slice(0, 18) });
  }
  return out;
})()`;

const OVERFLOW = `(() => {
  const se = document.scrollingElement || document.documentElement;
  return { sw: se.scrollWidth, iw: innerWidth, sh: se.scrollHeight, ih: innerHeight };
})()`;

const HEAD_RECT = `(() => {
  const w = document.getElementById('chem-logwrap');
  const h = document.getElementById('chem-loghead');
  if (!w || !h) return null;
  const c = w.classList.contains('collapsed');
  const hr = h.getBoundingClientRect(), br = document.querySelector('#chem-log').getBoundingClientRect();
  return { collapsed: c, head: { t: +hr.top.toFixed(1), b: +hr.bottom.toFixed(1), h: +hr.height.toFixed(1) },
           body: { t: +br.top.toFixed(1), b: +br.bottom.toFixed(1) } };
})()`;

const VIEWS = [
  ['1280×800', 1280, 800],
  ['1024×768', 1024, 768],
  ['800×1280', 800, 1280],
  ['667×375', 667, 375],
  ['480×1000', 480, 1000],
  ['375×667', 375, 667],
];

// ---------- A+B 字号与横向溢出：六档 × 四页 ----------
console.log('== A 字号下限 / B 横向溢出（六档 × 四模块页）==');
const smallAll = {};
const ofAll = {};
for (const [name, w, h] of VIEWS) {
  await goto(w, h, 'ty621');
  const smalls = [], ofs = [];
  for (let i = 0; i < 4; i++) {
    await clickTab(i);
    const s = await val(SMALL_AUDIT);
    if (Array.isArray(s)) smalls.push(...s.map((x) => ({ ...x, page: i })));
    const o = await val(OVERFLOW);
    if (o && o.sw > o.iw + 1) ofs.push({ page: i, sw: o.sw, iw: o.iw });
  }
  smallAll[name] = smalls;
  ofAll[name] = ofs;
  // 去重同一元素（跨页重复出现）
  const uniq = [...new Map(smalls.map((x) => [x.sel + '|' + x.fs + '|' + x.txt, x])).values()];
  ok(uniq.length === 0, `${name} 字号 <12px 的可见文字 ${uniq.length} 处${uniq.length ? '：' + uniq.slice(0, 6).map((x) => `${x.sel}@${x.fs}`).join(' , ') : ''}`);
  ok(ofs.length === 0, `${name} 无横向滚动条${ofs.length ? '（溢出页 ' + ofs.map((o) => `p${o.page}:${o.sw}>${o.iw}`).join(',') + '）' : ''}`);
}

// ---------- C 浮层钉底 ----------
console.log('\n== C 实验记录标题条钉底（收起/展开同位置）==');
for (const [name, w, h] of VIEWS) {
  await goto(w, h, 'pin621');
  const c0 = await val(HEAD_RECT);
  if (!c0) { ok(false, `${name} 找不到实验记录浮层`); continue; }
  // 展开
  await val(`document.getElementById('chem-loghead').click()`);
  await sleep(420);
  const c1 = await val(HEAD_RECT);
  // 再收起
  await val(`document.getElementById('chem-loghead').click()`);
  await sleep(420);
  const c2 = await val(HEAD_RECT);
  const d1 = Math.abs(c0.head.b - c1.head.b);
  const d2 = Math.abs(c0.head.b - c2.head.b);
  ok(!c1.collapsed, `${name} 点击后确实展开了`);
  ok(d1 <= 2 && d2 <= 2, `${name} 标题条上下位移 ${d1.toFixed(1)}px / 回位 ${d2.toFixed(1)}px（≤2）`);
  ok(c1.head.t >= c1.body.t - 0.5, `${name} 展开时标题条在内容下方（head.top ${c1.head.t} ≥ body.top ${c1.body.t}）`);
  ok(c1.head.b <= h + 1, `${name} 标题条没被挤出屏幕（bottom ${c1.head.b} ≤ ${h}）`);
  info(`   两态标题条高 ${c0.head.h} / ${c1.head.h}px`);
}

// ---------- D 顶栏基线 ----------
console.log('\n== D 顶栏高度基线 ==');
const base = { '1280×800': 52, '1024×768': 52, '800×1280': 100, '667×375': 56, '480×1000': 96, '375×667': 96 };
for (const [name, w, h] of VIEWS) {
  await goto(w, h, 'tb621');
  const r = await val(`(() => { const t = document.querySelector('.topbar').getBoundingClientRect(); return { h: +t.height.toFixed(1), w: +t.width.toFixed(1) }; })()`);
  ok(Math.abs(r.h - base[name]) <= 1, `${name} 顶栏高 ${r.h}px（基线 ${base[name]}）`);
  ok(r.w <= w + 1, `${name} 顶栏未超宽 ${r.w} ≤ ${w}`);
}

// ---------- E 文字不裁切 ----------
console.log('\n== E 控件文字不裁切（字号抬到 12px 后是否撑破）==');
for (const [name, w, h] of VIEWS) {
  await goto(w, h, 'clip621');
  const clipped = await val(`(() => {
    const sels = '.tab,.tbtn,.lib-cat,.cf-name-save,#cf-name-inp,.seg button,.lib-sec,.stage-status .env-info,.qz-chip';
    const out = [];
    for (const el of document.querySelectorAll(sels)) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (el.scrollWidth > el.clientWidth + 2) out.push((el.id ? '#' + el.id : el.className) + ' ' + el.scrollWidth + '>' + el.clientWidth);
      const cs = getComputedStyle(el);
      if (parseFloat(cs.fontSize) < 11.95) out.push('fs ' + (el.id ? '#' + el.id : el.className) + ' ' + cs.fontSize);
    }
    return out.slice(0, 8);
  })()`);
  ok(clipped.length === 0, `${name} 控件文字完整${clipped.length ? '：' + clipped.join(' , ') : ''}`);
}

// ---------- 运行期报错 ----------
console.log('\n== F 运行期报错 ==');
const realErrs = errs.filter((e) => !/favicon|net::ERR_FILE/i.test(e));
ok(realErrs.length === 0, `无 console.error / 未捕获异常${realErrs.length ? '：' + realErrs.slice(0, 3).join(' | ') : ''}`);

console.log(`\nprobe621 结果：通过 ${pass}，失败 ${fail}`);
ws.close();
process.exit(fail ? 1 : 0);
