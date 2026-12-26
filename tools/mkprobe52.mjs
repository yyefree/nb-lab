/* mkprobe52 — 控件工具栏：固定 / 弹簧 / 推力 / 挥动 / 绘制 / 切割 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const early = `<script>window.__err = []; window.addEventListener('error', e => window.__err.push(String(e.message || e.error)));</script>`;
const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const svg = () => document.getElementById('phy-svg');
  const box = () => document.getElementById('phy-inspector');
  const pt = () => { const r = svg().getBoundingClientRect(); const s = Math.min(r.width / 700, r.height / 560);
    return { s, ox: r.left + (r.width - 700 * s) / 2, oy: r.top + (r.height - 560 * s) / 2 }; };
  const toClient = (wx, wy) => { const k = pt(); return { clientX: k.ox + wx * k.s, clientY: k.oy + wy * k.s }; };
  const down = (el, c, id) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: c.clientX, clientY: c.clientY, pointerId: id, button: 0 }));
  const move = (c, id) => svg().dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: c.clientX, clientY: c.clientY, pointerId: id }));
  const up = (c, id) => svg().dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: c.clientX, clientY: c.clientY, pointerId: id }));
  const panelBtn = t => document.querySelector('[data-ctltool="' + t + '"]');
  const clickPart = async part => {
    const bg = document.querySelector('.part-g[data-id="' + part.id + '"]');
    if (!bg) return;
    const r = bg.getBoundingClientRect();
    const c = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    down(bg, c, 21); await sleep(50); up(c, 21); await sleep(160);
  };
  try {
    const A = window.NB.api, P = window.NB.state.P, C = A.CTL;
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(300);
    A.preset('series');
    await sleep(350);
    const I0 = +Math.abs(P.res.battI).toFixed(4);
    const bat = P.parts.find(p => p.type === 'battery');
    const bulb = P.parts.find(p => p.type === 'bulb');

    /* ① 面板：按钮打开、6 个控件、默认无选中 */
    document.getElementById('phy-ctl').click();
    await sleep(150);
    out.panel = {
      open: !document.getElementById('phy-ctlpanel').hidden,
      tools: document.querySelectorAll('[data-ctltool]').length,
      names: Array.from(document.querySelectorAll('[data-ctltool]')).map(b => b.textContent.trim()),
    };

    /* ② 固定：点电源 → 挂固定；再拖电源应挪不动 */
    panelBtn('pin').click(); await sleep(120);
    out.toolPin = { tool: C.tool, onBtn: panelBtn('pin').classList.contains('on'), svgOn: svg().classList.contains('ctl-on') };
    const batG = document.querySelector('.part-g[data-id="' + bat.id + '"]');
    let rc = batG.getBoundingClientRect();
    down(batG, { clientX: rc.left + rc.width / 2, clientY: rc.top + rc.height / 2 }, 11);
    await sleep(60);
    up({ clientX: rc.left + rc.width / 2, clientY: rc.top + rc.height / 2 }, 11);
    await sleep(200);
    out.pinAdd = { pinned: A.ctlIsPinned(bat.id), badge: document.querySelectorAll('.ctl-pin').length, x: bat.x, y: bat.y };
    /* 拖动被钉住的电源 */
    rc = document.querySelector('.part-g[data-id="' + bat.id + '"]').getBoundingClientRect();
    const p0 = { x: bat.x, y: bat.y };
    down(document.querySelector('.part-g[data-id="' + bat.id + '"]'), { clientX: rc.left + rc.width / 2, clientY: rc.top + rc.height / 2 }, 12);
    move({ clientX: rc.left + rc.width / 2 + 90, clientY: rc.top + rc.height / 2 + 60 }, 12);
    up({ clientX: rc.left + rc.width / 2 + 90, clientY: rc.top + rc.height / 2 + 60 }, 12);
    await sleep(200);
    out.pinDrag = { moved: bat.x !== p0.x || bat.y !== p0.y, x: bat.x, y: bat.y };

    /* ③ 弹簧：挂在小灯泡上，拉开 60px 后应被拉回 */
    panelBtn('spring').click(); await sleep(100);
    const bulbG = document.querySelector('.part-g[data-id="' + bulb.id + '"]');
    rc = bulbG.getBoundingClientRect();
    down(bulbG, { clientX: rc.left + rc.width / 2, clientY: rc.top + rc.height / 2 }, 13);
    await sleep(50);
    up({ clientX: rc.left + rc.width / 2, clientY: rc.top + rc.height / 2 }, 13);
    await sleep(200);
    const sp = C.items.find(it => it.kind === 'spring');
    const ax = sp ? sp.ax : 0;
    bulb.x = bulb.x + 60; A.renderPhy();
    const far = bulb.x;
    for (let i = 0; i < 400; i++) A.ctlStep(P.parts, 0.033);
    out.spring = {
      has: !!sp, dom: document.querySelectorAll('.ctl-spring').length,
      anchor: Math.round(ax), far: Math.round(far), back: Math.round(bulb.x),
      backOK: Math.abs(bulb.x + 39 - ax) < 4, I: +Math.abs(P.res.battI).toFixed(4),
    };

    /* ④ 推力：挂在小灯泡上，推进 60 帧应位移 */
    panelBtn('push').click(); await sleep(100);
    await clickPart(bulb);
    out.pushDom = { has: !!C.items.find(it => it.kind === 'push'), arrows: document.querySelectorAll('.ctl-push').length };
    const px0 = bulb.x;
    for (let i = 0; i < 60; i++) A.ctlStep(P.parts, 0.033);
    out.push = { from: Math.round(px0), to: Math.round(bulb.x), movedOK: Math.abs(bulb.x - px0) > 3 };

    /* ⑤ 挥动：应在 baseX 附近往复 */
    panelBtn('wave').click(); await sleep(100);
    await clickPart(bulb);
    const wv = C.items.find(it => it.kind === 'wave');
    const xs = [];
    for (let i = 0; i < 40; i++) { A.ctlStep(P.parts, 0.033); xs.push(bulb.x); }
    out.wave = {
      has: !!wv, dom: document.querySelectorAll('.ctl-wave').length,
      amp: Math.round((Math.max.apply(null, xs) - Math.min.apply(null, xs))),
    };

    /* ⑥ 绘制：按住拖一条折线 */
    panelBtn('draw').click(); await sleep(120);
    const a1 = toClient(90, 500), a2 = toClient(220, 470), a3 = toClient(330, 510);
    down(svg(), a1, 14); move(a2, 14); move(a3, 14); up(a3, 14);
    await sleep(200);
    out.draw = { paths: C.paths.length, dom: document.querySelectorAll('.ctl-draw').length, pts: (C.paths[0] || []).length };

    /* ⑦ 切割：横穿电源与开关之间的导线 */
    panelBtn('cut').click(); await sleep(120);
    const wires0 = P.wires.length;
    const wpath = document.querySelectorAll('.wire-g .wire')[0];
    const L = wpath.getTotalLength();
    const mid = wpath.getPointAtLength(L / 2);
    const c1 = toClient(mid.x, mid.y - 26), c2 = toClient(mid.x, mid.y + 26);
    down(svg(), c1, 15); move(c2, 15); up(c2, 15);
    await sleep(300);
    out.cut = {
      before: wires0, after: P.wires.length, cutOK: P.wires.length === wires0 - 1,
      I: P.res && P.res.battI != null ? +Math.abs(P.res.battI).toFixed(4) : null,
      status: (document.getElementById('phy-status') || {}).textContent,
    };

    /* ⑧ 清除全部控件 */
    document.querySelector('[data-ctlact="clearall"]').click();
    await sleep(200);
    out.clear = { items: C.items.length, paths: C.paths.length, pinDom: document.querySelectorAll('.ctl-pin').length, drawDom: document.querySelectorAll('.ctl-draw').length };
    /* ⑨ 退出控件模式 + 预设清空 */
    A.ctlSetTool(null);
    A.preset('series'); await sleep(250);
    out.reset = { items: C.items.length, tool: C.tool, parts: P.parts.length, I: +Math.abs(P.res.battI).toFixed(4), base: I0 };
    out.sum = A.ctlSummary(P.parts);
    out.ver = window.NB.version;
    out.errs = window.__err || [];
  } catch (e) { out.errs = (window.__err || []).concat([String(e && e.stack || e)]); }
  const pre = document.createElement('pre'); pre.id = 'T';
  pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 1400);
</script>
`;
html = html.replace('<head>', '<head>' + early);
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe52.html', html);
console.log('probe52 ok');
