// probe618-review.mjs — v5.114 全面审查探针（静态质量 + 交互健壮性 + 容错）
// 覆盖此前探针都没管的五类问题：
//   A. 结构：重复 id、图标按钮缺可访问名、meta viewport 是否禁缩放、lang
//   B. 排版：可见正文 < 11px、被裁切却没有省略号的文本、整页纵向溢出
//   C. 运行时：切页签 / 逐个打开全部浮层 / 器材库开合时的 JS 异常与 console.error
//   D. 容错：localStorage 塞脏数据（非法 JSON）后重载是否白屏
//   E. 横屏手机（844×390）：canvas 剩余高度、浮层是否高过视口
// 用法：node tools/probe618-review.mjs [--url=...]
const argUrl = (process.argv.find((a) => a.startsWith('--url=')) || '').slice(6)
  || 'http://127.0.0.1:5199/index.html';
const PORT = 9222;

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
let page = list.find((t) => t.type === 'page' && t.url.includes('9222-probe618'));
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- 运行时错误收集 ----------
const errs = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    errs.push('异常: ' + (d.exception && d.exception.description ? d.exception.description.split('\n')[0] : d.text));
  }
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
    errs.push('console.' + m.params.type + ': ' + (m.params.args || []).map((a) => a.value ?? a.description ?? '').join(' | ').slice(0, 160));
  }
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
    errs.push('log: ' + m.params.entry.text.slice(0, 160));
  }
});

const STATIC_VIEWPORTS = [[320, 640], [375, 667], [844, 390], [1024, 600], [1280, 800]];

const STATIC_CHECK = `(() => {
  const out = { dupIds: [], noName: [], tiny: [], tinySvg: [], clipped: [], pageScroll: 0, vp: '', lang: document.documentElement.lang || '' };
  const seen = {}, dup = new Set();
  document.querySelectorAll('[id]').forEach((e) => { if (seen[e.id]) dup.add(e.id); seen[e.id] = 1; });
  out.dupIds = [...dup];
  const nameOf = (e) => (e.getAttribute('aria-label') || e.getAttribute('title') || (e.innerText || '').trim());
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  document.querySelectorAll('button,.tbtn,.tab').forEach((e) => {
    if (!vis(e) || e.offsetParent === null) return;
    if (!nameOf(e)) out.noName.push((e.id ? '#' + e.id : e.className) + ' "' + (e.textContent || '').trim().slice(0, 16) + '"');
  });
  const mv = document.querySelector('meta[name=viewport]');
  out.vp = mv ? mv.getAttribute('content') : '(none)';
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seenEl = new Set();
  let n;
  while ((n = walk.nextNode())) {
    const t = (n.nodeValue || '').trim();
    if (!t) continue;
    const e = n.parentElement;
    if (!e || seenEl.has(e)) continue;
    seenEl.add(e);
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const fs = parseFloat(cs.fontSize);
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (fs && fs < 11) {
      const label = fs.toFixed(1) + 'px ' + (e.id ? '#' + e.id : (typeof e.className === 'string' ? e.className : e.tagName)) + ' "' + t.slice(0, 14) + '"';
      // SVG 里的字号是用户坐标（随 viewBox 缩放），不算真实像素，单独归一类
      (e.closest('svg') ? out.tinySvg : out.tiny).push(label);
    }
  }
  out.tiny = out.tiny.slice(0, 12);
  out.tinyHard = out.tiny.filter((s) => parseFloat(s) < 9);
  out.tinySoft = out.tiny.filter((s) => parseFloat(s) >= 9);
  out.tinySvg = out.tinySvg.slice(0, 6);
  document.querySelectorAll('.tbtn,.tab,.doc-title,.lib-item,.chip,.status-pill,.zoom-btn').forEach((e) => {
    if (e.offsetParent === null) return;
    const cs = getComputedStyle(e);
    const clipped = e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2;
    const ell = cs.textOverflow === 'ellipsis' || cs.overflow === 'auto' || cs.overflow === 'scroll'
      || cs.overflowX === 'auto' || cs.overflowY === 'auto';
    if (clipped && !ell) out.clipped.push((e.id ? '#' + e.id : e.className) + ' ' + e.clientWidth + '<' + e.scrollWidth);
  });
  out.clipped = out.clipped.slice(0, 12);
  out.pageScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  return out;
})()`;

console.log('== A/B 静态质量 ==');
for (const [w, h] of STATIC_VIEWPORTS) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 900 });
  await send('Page.navigate', { url: argUrl + '?r618=' + Date.now() });
  await sleep(2600);
  const g = await val(STATIC_CHECK);
  const tag = `${w}×${h}`;
  ok(g.dupIds.length === 0, `${tag}：无重复 id${g.dupIds.length ? '（' + g.dupIds.join(',') + '）' : ''}`);
  ok(g.noName.length === 0, `${tag}：图标按钮都有可访问名${g.noName.length ? '（' + g.noName.join(' / ') + '）' : ''}`);
  ok(!/user-scalable\s*=\s*no/.test(g.vp), `${tag}：未禁用缩放（viewport="${g.vp}"）`);
  ok(g.lang !== '', `${tag}：html 有 lang 属性（"${g.lang}"）`);
  ok(g.tinyHard.length === 0, `${tag}：无 < 9px 的可见文字${g.tinyHard.length ? '（' + g.tinyHard.join(' ; ') + '）' : ''}`);
  console.log(`  ·  ${tag}：9–11px 次级文字 ${g.tinySoft.length} 处${g.tinySoft.length ? '（' + g.tinySoft.join(' ; ') + '）' : ''}`);
  console.log(`  ·  ${tag}：SVG 内标注字号 ${g.tinySvg.length} 处（随 viewBox 缩放，不计）`);
  ok(g.clipped.length === 0, `${tag}：无静默裁切的文本${g.clipped.length ? '（' + g.clipped.join(' ; ') + '）' : ''}`);
  ok(g.pageScroll === 0, `${tag}：整页无纵向溢出（+${g.pageScroll}px）`);
}

// ---------- C 交互健壮性 ----------
// 在页面里跑一串操作：每个页签都切过去，把当前组里所有可见动作按钮点一遍（每次点完 Esc 关浮层），
// 再开合器材库、开合文件控制台抽屉、进 3D 模式。任何一层抛异常都会被 Runtime.exceptionThrown 抓到。
const INTERACT = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  const log = [];
  const tabs = [...document.querySelectorAll('.tab')].map((t) => t.dataset.view);
  for (const v of tabs) {
    const tab = document.querySelector('.tab[data-view="' + v + '"]');
    if (tab) { tab.click(); await wait(320); log.push('tab:' + v); }
    const grp = document.querySelector('.grp[data-grp="' + v + '"]');
    const btns = grp ? [...grp.querySelectorAll('button')] : [];
    for (const b of btns) {
      try { b.click(); } catch (e) { log.push('click-fail:' + (b.id || b.textContent.trim())); }
      await wait(140);
      esc();
      await wait(120);
    }
    log.push('btns:' + btns.length);
  }
  // 器材库开合
  for (const v of tabs) {
    const t = document.querySelector('.lib-toggle[id$="libtoggle"]');
    const cur = document.querySelector('.tab[data-view="' + v + '"]');
    if (cur) { cur.click(); await wait(260); }
    const tl = { chem: '#chem-libtoggle', phy: '#phy-libtoggle', mech: '#mech-libtoggle', opt: '#opt-libtoggle' }[v];
    const e = document.querySelector(tl);
    if (e) { e.click(); await wait(260); e.click(); await wait(260); log.push('lib:' + v); }
  }
  // 文件控制台抽屉
  const oc = document.querySelector('#open-console');
  if (oc) { oc.click(); await wait(300); const c = document.querySelector('#drawer-close'); if (c) c.click(); await wait(240); log.push('console'); }
  // 3D
  const t3 = document.querySelector('#phy-mode3d');
  if (t3) { document.querySelector('.tab[data-view="phy"]').click(); await wait(300); t3.click(); await wait(600); log.push('3d'); }
  return log.join(' ');
})()`;

console.log('\n== C 交互健壮性（每档把全部动作按钮点一遍）==');
for (const [w, h] of [[375, 667], [844, 390]]) {
  errs.length = 0;
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: argUrl + '?r618i=' + Date.now() });
  await sleep(2800);
  const seq = await val(INTERACT);
  await sleep(600);
  const uniq = [...new Set(errs)].slice(0, 8);
  ok(!seq.__err, `${w}×${h}：交互序列本身跑通${seq.__err ? '（' + seq.__err + '）' : ''}`);
  ok(uniq.length === 0, `${w}×${h}：全程 0 个 JS 异常 / console.error（${uniq.length}）${uniq.length ? '\n       ' + uniq.join('\n       ') : ''}`);
  if (w === 844) ok(true, `  交互覆盖：${(seq || '').toString().slice(0, 120)}`);
}

// ---------- D localStorage 脏数据容错 ----------
console.log('\n== D 容错：存储里塞脏数据 ==');
await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true });
errs.length = 0;
for (const k of ['nbQuest.v1', 'nbReport.v1', 'nbLab.lic.v1', 'nb:doc', 'nblab.state']) {
  await send('Page.navigate', { url: argUrl + '?r618d=' + Date.now() });
  await sleep(2200);
  await val(`(() => { try { localStorage.setItem('${k}', '{{{坏数据!!!'); } catch (e) {} return 1; })()`);
}
await send('Page.navigate', { url: argUrl + '?r618d2=' + Date.now() });
await sleep(2800);
const survived = await val(`(() => ({
  brand: !!document.querySelector('.brand h1'),
  view: !!document.querySelector('#view-chem .stage'),
  tabs: document.querySelectorAll('.tab').length,
}))()`);
const uniqD = [...new Set(errs)].slice(0, 6);
ok(survived && survived.brand && survived.view && survived.tabs === 4,
  `脏存储后仍能正常渲染（brand=${survived && survived.brand} stage=${survived && survived.view} tabs=${survived && survived.tabs}）`);
ok(uniqD.length === 0, `脏存储后无未捕获异常（${uniqD.length}）${uniqD.length ? '\n       ' + uniqD.join('\n       ') : ''}`);

// 收尾：把故意写坏的键清掉，别污染后续 audit612 的「localStorage 全可解析」检查
await val(`(() => { ['nbQuest.v1','nbReport.v1','nbLab.lic.v1','nb:doc','nblab.state','nbDocTitle.v1']
  .forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} }); return 1; })()`);

// ---------- E 横屏手机可用性 ----------
console.log('\n== E 横屏手机（844×390）==');
await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
await send('Page.navigate', { url: argUrl + '?r618e=' + Date.now() });
await sleep(2800);
const e844 = await val(`(() => {
  const st = document.querySelector('#view-chem .stage');
  const r = st.getBoundingClientRect();
  const lib = document.querySelector('#chem-lib').getBoundingClientRect();
  // 打开实验记录浮层，量它是否高过视口
  const pill = document.querySelector('#chem-logwrap .float-log-head');
  if (pill) pill.click();
  return { stageH: Math.round(r.height), stageW: Math.round(r.width), libW: Math.round(lib.width), libH: Math.round(lib.height), vh: innerHeight };
})()`);
await sleep(500);
const fl = await val(`(() => {
  const w = document.querySelector('#chem-logwrap');
  const r = w.getBoundingClientRect();
  const body = document.querySelector('#chem-log');
  return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), vh: innerHeight, bodyScroll: body ? body.scrollHeight : 0 };
})()`);
ok(e844.stageH >= 200, `画布高度够用（stage=${e844.stageH}px / 视口 ${e844.vh}，宽 ${e844.stageW}，库 ${e844.libW}×${e844.libH}）`);
ok(fl.t >= 0 && fl.b <= fl.vh + 1, `实验记录浮层不越视口（top=${fl.t} bottom=${fl.b} vh=${fl.vh}）`);
ok(fl.h <= fl.vh * 0.8, `浮层高度不超过视口 80%（${fl.h} ≤ ${Math.round(fl.vh * 0.8)}）`);

console.log(`\n合计 ${pass} 过 / ${fail} 失败`);
ws.close();
process.exit(fail ? 1 : 0);
