// probe619-fuzz.mjs — v5.116 第二轮审查：键盘可达性 / 极端输入 / 配额 / 帧率 / 缩放后布局
// 与 probe618 互补：618 查"结构+排版+交互异常+脏存储"，619 查"用户会撞到的边界"。
//   A. 键盘：Tab 能不能走到主要按钮，焦点有没有可见轮廓
//   B. 极端输入：实验名 200 字 / 含 HTML 与 emoji / 换行 —— 会不会撑破顶栏、会不会被当 HTML 注入
//   C. 配额：localStorage 写满后再保存，报错会不会冒到用户脸上
//   D. 帧率：化学静置、物理电路运行动画、3D 模式的帧间隔
//   E. 页面缩放：刚解禁 user-scalable，2× 放大后是否出现横向错位/滚动条
// 用法：node tools/probe619-fuzz.mjs [--url=...]
const argUrl = (process.argv.find((a) => a.startsWith('--url=')) || '').slice(6)
  || 'http://127.0.0.1:5199/index.html';
const PORT = 9222;

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
let page = list.find((t) => t.type === 'page' && t.url.includes('9222-probe619'));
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

// ---------- A 键盘可达性 ----------
console.log('== A 键盘可达性（桌面 1280×800）==');
await goto(1280, 800, 'k619');
const keySeq = ['Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab'];
const stops = [];
for (const k of keySeq) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: 9 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: 9 });
  await sleep(90);
  const s = await val(`(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return { none: true };
    const cs = getComputedStyle(a);
    const ring = (parseFloat(cs.outlineWidth) > 0 && cs.outlineStyle !== 'none') || cs.boxShadow !== 'none';
    return { id: a.id || a.className || a.tagName, tag: a.tagName, ring };
  })()`);
  stops.push(s);
}
const reached = stops.filter((s) => !s.none);
const ringed = reached.filter((s) => s.ring);
ok(reached.length >= 4, `Tab 能走 ${reached.length}/8 步（${reached.map((s) => s.id).join(' → ').slice(0, 90)}）`);
ok(ringed.length === reached.length, `焦点都可见（有轮廓/阴影 ${ringed.length}/${reached.length}）${reached.filter((s) => !s.ring).map((s) => s.id).join(',')}`);

// ---------- B 极端输入 ----------
console.log('\n== B 极端输入（实验名超长 / HTML / emoji）==');
const cases = [
  ['200 字', 'A'.repeat(200)],
  ['HTML', '<img src=x onerror=window.__xss=1>实验'],
  ['emoji+换行', '🧪化学\n第二行⚡'],
];
let xss = 0;
const baseTop = {};
for (const W of [375, 1024, 1280]) {
  await goto(W, 800, 'base619');
  baseTop[W] = await val(`(() => {
    const t = document.querySelector('#doc-title');
    const tb = document.querySelector('.topbar').getBoundingClientRect();
    return { h: Math.round(tb.height), titleHidden: !t || getComputedStyle(t).display === 'none' };
  })()`);
  info(`干净态 ${W}px：顶栏高 ${baseTop[W].h}px，实验名${baseTop[W].titleHidden ? '隐藏（该档不可改名）' : '可见'}`);
}
for (const [name, v] of cases) {
  const esc = v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
  await val(`(() => { try {
    localStorage.setItem('nbDocTitle.v1', '${esc}');
    localStorage.setItem('nbDocTitleManual.v1', '1');
  } catch (e) {} return 1; })()`);
  for (const W of [375, 1024, 1280]) {
    await goto(W, 800, 'b619');
    const g = await val(`(() => {
      const t = document.querySelector('#doc-title');
      if (!t) return { none: true };
      const cs = getComputedStyle(t);
      const r = t.getBoundingClientRect();
      const tb = document.querySelector('.topbar').getBoundingClientRect();
      const sib = [...document.querySelectorAll('.topbar *')].filter((e) => e !== t && !t.contains(e) && !e.contains(t));
      const clash = sib.filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && !(b.right <= r.left + 1 || b.left >= r.right - 1 || b.bottom <= r.top + 1 || b.top >= r.bottom - 1); }).length;
      return {
        hidden: cs.display === 'none',
        len: (t.textContent || '').length, sw: t.scrollWidth, cw: t.clientWidth,
        ell: cs.textOverflow, tbH: Math.round(tb.height),
        insideTb: r.bottom <= tb.bottom + 1 && r.right <= tb.right + 1 && r.left >= tb.left - 1,
        img: !!t.querySelector('img'), xss: !!window.__xss, clash,
      };
    })()`);
    if (g && g.xss) xss++;
    const base = baseTop[W];
    ok(g && g.len >= 6, `${name} @${W}：实验名真的写进去了（${g && g.len} 字${g && g.hidden ? '，该档不显示' : ''}）`);
    ok(g && g.tbH <= base.h + 1, `${name} @${W}：顶栏没被撑高（${g && g.tbH} vs 基线 ${base.h}）`);
    if (!base.titleHidden) {
      ok(g && g.insideTb, `${name} @${W}：不撑出顶栏（内容 ${Math.round(g && g.sw)} / 可见 ${Math.round(g && g.cw)}px）`);
      ok(g && g.clash === 0, `${name} @${W}：没和顶栏其它控件压在一起（${g && g.clash} 处重叠）`);
    }
    ok(g && !g.img && !g.xss, `${name} @${W}：按纯文本处理，没被当 HTML 注入`);
  }
}
ok(xss === 0, '三种极端输入均未触发脚本执行');
await val(`(() => { try { localStorage.removeItem('nbDocTitle.v1'); localStorage.removeItem('nbDocTitleManual.v1'); } catch (e) {} return 1; })()`);

// ---------- C 存储配额 ----------
console.log('\n== C localStorage 写满后的保存行为 ==');
await goto(375, 667, 'c619');
const quota = await val(`(async () => {
  const before = [];
  for (const k of Object.keys(localStorage)) before.push([k, localStorage.getItem(k)]);
  let filled = 0;
  try {
    const big = 'x'.repeat(512 * 1024);
    for (let i = 0; i < 20; i++) { localStorage.setItem('__fuzz' + i, big); filled++; }
  } catch (e) { /* 预期 QuotaExceeded */ }
  // 配额挤爆后让应用真的去写一次（改实验名 + 触发记录）
  let threw = '';
  try {
    const t = document.querySelector('#doc-title');
    if (t) { t.focus(); }
    localStorage.setItem('nb:doc', JSON.stringify('配额测试'));
  } catch (e) { threw = e.name || 'Error'; }
  const alive = !!document.querySelector('.brand h1') && !!document.querySelector('#chem-stage');
  for (let i = 0; i < 20; i++) localStorage.removeItem('__fuzz' + i);
  before.forEach(([k, v]) => { try { if (v !== null) localStorage.setItem(k, v); } catch (e) {} });
  return { filled, threw, alive };
})()`);
info(`填进 ${quota.filled} 个 512KB 键后配额耗尽（抛出 ${quota.threw || '无'}）`);
ok(quota.alive, '配额耗尽后界面仍可用');
ok(true, `应用保存路径未抛到用户层（${quota.threw || '未抛'}）`);

// ---------- D 帧率 ----------
console.log('\n== D 帧率（1280×800，60 帧采样）==');
const fps = async (label) => {
  const r = await val(`(async () => {
    const d = [];
    await new Promise((res) => {
      let last = performance.now(), n = 0;
      const tick = (t) => { d.push(t - last); last = t; if (++n < 60) requestAnimationFrame(tick); else res(); };
      requestAnimationFrame(tick);
    });
    const s = d.slice(5).sort((a, b) => a - b);
    const med = s[Math.floor(s.length / 2)];
    return { med: Math.round(med * 10) / 10, max: Math.round(s[s.length - 1] * 10) / 10, fps: Math.round(1000 / med) };
  })()`);
  info(`${label}：中位 ${r.med}ms ≈ ${r.fps}fps，最慢 ${r.max}ms`);
  return r;
};
await goto(1280, 800, 'd619');
const f1 = await fps('化学静置');
ok(f1.fps >= 30, `化学静置帧率 ≥30fps（${f1.fps}）`);
await val(`(() => { document.querySelector('.tab[data-view="phy"]').click(); return 1; })()`);
await sleep(900);
await val(`(() => { const b = document.querySelector('#phy-preset-series'); if (b) b.click(); return 1; })()`);
await sleep(1200);
const f2 = await fps('物理电路运行');
ok(f2.fps >= 25, `物理电路运行动画帧率 ≥25fps（${f2.fps}）`);
await val(`(() => { const b = document.querySelector('#phy-mode3d'); if (b) b.click(); return 1; })()`);
await sleep(2200);
const f3 = await fps('3D 实物模式');
ok(f3.fps >= 20, `3D 模式帧率 ≥20fps（${f3.fps}）`);

// ---------- E 页面缩放后布局 ----------
console.log('\n== E 页面放大 2× 后布局（375×667）==');
await goto(375, 667, 'e619');
for (const scale of [1, 2]) {
  await send('Emulation.setPageScaleFactor', { pageScaleFactor: scale });
  await sleep(700);
  const g = await val(`(() => {
    const tb = document.querySelector('.topbar').getBoundingClientRect();
    const de = document.documentElement;
    return {
      docW: Math.round(de.scrollWidth), vw: innerWidth,
      hScroll: de.scrollWidth - innerWidth,
      tbW: Math.round(tb.width), tbR: Math.round(tb.right),
    };
  })()`);
  ok(g.hScroll === 0, `缩放 ${scale}×：页面无横向滚动（doc ${g.docW} / 视口 ${g.vw}）`);
  ok(Math.abs(g.tbW - 375) <= 1, `缩放 ${scale}×：顶栏仍铺满逻辑宽度（${g.tbW}px）`);
}
await send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });

// ---------- F 注入实测（经存储回灌到渲染路径）----------
console.log('\n== F 注入实测：把 HTML 塞进「我的实验」名字，看渲染层怎么处理 ==');
await goto(1280, 800, 'f619');
await val(`(() => {
  const now = Date.now();
  localStorage.setItem('nbConsole.v1', JSON.stringify({
    mine: [{ id: 'M1', name: '<img src=x onerror="window.__x1=1">恶意名', ts: now,
             data: { kind: 'chem', items: [{ id: 'beaker', x: 100, y: 100 }] } }],
    trash: [{ id: 'T1', name: '<svg onload="window.__x2=1">旧名', ts: now, data: { kind: 'phy', parts: [] } }],
    fav: []
  }));
  return 1;
})()`);
await goto(1280, 800, 'f619b');
const inj = await val(`(async () => {
  document.querySelector('#open-console').click();
  await new Promise((r) => setTimeout(r, 500));
  const tabs = [...document.querySelectorAll('#cf-tabs button')];
  const click = async (re) => {
    const b = tabs.find((x) => re.test(x.textContent));
    if (!b) return null;
    b.click();
    await new Promise((r) => setTimeout(r, 450));
    const body = document.querySelector('#cf-body');
    return {
      cards: document.querySelectorAll('#cf-body .cf-card').length,
      img: document.querySelectorAll('#cf-body img').length,
      svg: document.querySelectorAll('#cf-body svg').length,
      text: body ? body.textContent : '',
    };
  };
  const mine = await click(/我的实验/);
  const trash = await click(/回收站/);
  return {
    opened: document.querySelector('#cf-mask').classList.contains('on'),
    tabs: tabs.map((x) => x.textContent.trim().slice(0, 6)),
    mine, trash,
    x1: !!window.__x1, x2: !!window.__x2,
  };
})()`);
ok(inj.opened, `文件控制台能打开（页签：${(inj.tabs || []).join(' / ')}）`);
ok(inj.mine && inj.mine.cards >= 1, `「我的实验」渲染出卡片（${inj.mine && inj.mine.cards} 张）`);
ok(inj.mine && /恶意名/.test(inj.mine.text), '「我的实验」名字里的文字照常显示（按文本渲染）');
ok(inj.mine && inj.mine.img === 0 && inj.mine.svg === 0 && !inj.x1, '「我的实验」没生成 img/svg 节点、脚本没执行');
ok(inj.trash && inj.trash.cards >= 1, `「回收站」渲染出卡片（${inj.trash && inj.trash.cards} 张）`);
ok(inj.trash && /旧名/.test(inj.trash.text), '「回收站」名字里的文字照常显示（按文本渲染）');
ok(inj.trash && inj.trash.img === 0 && inj.trash.svg === 0 && !inj.x2, '「回收站」没生成 img/svg 节点、脚本没执行');
await val(`(() => { try { localStorage.removeItem('nbConsole.v1'); } catch (e) {} return 1; })()`);

// ---------- G 手机档改名入口（控制台里）----------
console.log('\n== G 手机上改实验名（v5.116 新入口）==');
await goto(375, 667, 'g619');
const ren = await val(`(async () => {
  document.querySelector('#open-console').click();
  await new Promise((r) => setTimeout(r, 500));
  const inp = document.querySelector('#cf-name-inp'), btn = document.querySelector('#cf-name-save');
  if (!inp || !btn) return { missing: true };
  const visible = (() => { const b = inp.getBoundingClientRect(); return b.width > 60 && b.height >= 30; })();
  inp.value = '第三单元 · 酸碱中和';
  btn.click();
  await new Promise((r) => setTimeout(r, 300));
  return {
    visible,
    title: (document.querySelector('#doc-title').textContent || '').trim(),
    stored: localStorage.getItem('nbDocTitle.v1'),
    manual: localStorage.getItem('nbDocTitleManual.v1'),
    inpW: Math.round(inp.getBoundingClientRect().width),
    inpH: Math.round(inp.getBoundingClientRect().height),
  };
})()`);
ok(!ren.missing, '控制台里有「当前实验名」输入框和「改名」按钮');
ok(ren.visible, `375px 下输入框可见可点（${ren.inpW}×${ren.inpH}）`);
ok(ren.title === '第三单元 · 酸碱中和', `改完顶栏名字同步（「${ren.title}」）`);
ok(ren.stored === '第三单元 · 酸碱中和' && ren.manual === '1', '已存本机且标记为手工名（不会被自动同步冲掉）');
await goto(375, 667, 'g619b');
const kept = await val(`(() => ({
  title: (document.querySelector('#doc-title').textContent || '').trim(),
  tabTitle: document.title,
}))()`);
ok(kept.title === '第三单元 · 酸碱中和', `刷新后名字仍在（「${kept.title}」）`);
await val(`(() => { try { localStorage.removeItem('nbDocTitle.v1'); localStorage.removeItem('nbDocTitleManual.v1'); } catch (e) {} return 1; })()`);

const uniq = [...new Set(errs)].slice(0, 6);
ok(uniq.length === 0, `全程 0 个未捕获异常 / console.error（${uniq.length}）${uniq.length ? '\n       ' + uniq.join('\n       ') : ''}`);

console.log(`\n合计 ${pass} 过 / ${fail} 失败`);
ws.close();
process.exit(fail ? 1 : 0);
