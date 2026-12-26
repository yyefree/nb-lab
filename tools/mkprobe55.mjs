/* mkprobe55 — 导线自由布线（折点插入 / 拖动 / 删除 / 清空 / 撤销 / 复制偏移） */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const early = `<script>window.__err = []; window.addEventListener('error', e => window.__err.push(String(e.message || e.error)));</script>`;
const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const q = s => document.querySelector(s);
  const qa = s => Array.from(document.querySelectorAll(s));
  const A = window.NB.api, P = window.NB.state.P;
  const svg = () => document.getElementById('phy-svg');
  const scr = (x, y) => { const m = svg().getScreenCTM(); return { x: m.a * x + m.e, y: m.d * y + m.f }; };
  const ev = (type, wx, wy, extra) => {
    const s = scr(wx, wy);
    svg().dispatchEvent(new PointerEvent(type, Object.assign({ clientX: s.x, clientY: s.y, bubbles: true, pointerId: 1, pointerType: 'mouse' }, extra || {})));
  };
  const onEl = (el, type, wx, wy) => {
    const s = scr(wx, wy);
    el.dispatchEvent(new PointerEvent(type, { clientX: s.x, clientY: s.y, bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0 }));
  };
  const pathOf = i => { const p = qa('.wire-g path.wire')[i]; return p ? p.getAttribute('d') : null; };
  try {
    const tab = document.querySelector('.tab[data-view="phy"]'); if (tab) tab.click();
    await sleep(200);
    A.preset('series', true);
    await sleep(400);
    out.base = { parts: P.parts.length, wires: P.wires.length, I: +A.solveCircuit().battI.toFixed(4), d0: pathOf(0) };

    /* ① 选中导线 → 出现每段中点「＋」手柄 */
    P.selWire = 0; P.sel = null; A.renderPhy(); A.renderPhyInspector();
    await sleep(200);
    out.selWire = {
      add: qa('.wh.add').length,
      mv: qa('.wh.mv').length,
      title: (q('#phy-inspector .insp-title .k') || {}).textContent,
      kv: qa('#phy-inspector .kv').map(r => r.textContent.replace(/\\s+/g, ' ').trim()),
      hasClear: !!q('#phy-inspector [data-act="wclear"]')
    };

    /* ② 点住「＋」拖出 → 插入折点并拖动 */
    const h0 = q('.wh.add');
    onEl(h0, 'pointerdown', 300, 300);
    onEl(svg(), 'pointermove', 300, 360);
    onEl(svg(), 'pointerup', 300, 360);
    await sleep(250);
    out.insert = {
      pts: (P.wires[0].pts || []).length,
      pt0: P.wires[0].pts && P.wires[0].pts[0],
      d: pathOf(0),
      straight: !/ C/.test(pathOf(0) || ''),
      mv: qa('.wh.mv').length,
      I: +A.solveCircuit().battI.toFixed(4)
    };

    /* ③ 拖已有折点改形状 */
    const mv0 = q('.wh.mv');
    const before = JSON.parse(JSON.stringify(P.wires[0].pts[0]));
    onEl(mv0, 'pointerdown', before.x, before.y);
    onEl(svg(), 'pointermove', 420, 200);
    onEl(svg(), 'pointerup', 420, 200);
    await sleep(250);
    const after = P.wires[0].pts[0];
    out.move = { before, after, changed: before.x !== after.x || before.y !== after.y, len: +A.wireLenOf(P.wires[0]).toFixed(1) };

    /* ④ 再加一个折点 → 双折点自由折线 */
    const h1 = qa('.wh.add')[1];
    if (h1) { onEl(h1, 'pointerdown', 200, 260); onEl(svg(), 'pointerup', 200, 260); }
    await sleep(220);
    out.twoPts = { n: (P.wires[0].pts || []).length, add: qa('.wh.add').length, mv: qa('.wh.mv').length, I: +A.solveCircuit().battI.toFixed(4) };

    /* ⑤ 撤销一次：先等过合并窗口，让每个折点各自成为一步 */
    await sleep(1100);
    A.wireInsertPoint(P.wires[0], 0, 260, 460); A.renderPhy();
    await sleep(1100);
    const nBeforeUndo = (P.wires[0].pts || []).length;
    A.undo();
    await sleep(400);
    out.undo = { before: nBeforeUndo, after: (P.wires[0] && P.wires[0].pts ? P.wires[0].pts.length : 0), I: +A.solveCircuit().battI.toFixed(4) };

    /* ⑥ 双击圆柄删折点 */
    const mv1 = qa('.wh.mv')[0];
    if (mv1) mv1.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await sleep(220);
    out.dbl = { n: (P.wires[0].pts || []).length, d: pathOf(0) };

    /* ⑦ 属性卡「清空折点」→ 回到自动走向 */
    P.selWire = 0; P.sel = null; A.renderPhy(); A.renderPhyInspector();
    await sleep(200);
    const cb = q('#phy-inspector [data-act="wclear"]');
    out.beforeClear = { selWire: P.selWire, n: (P.wires[0].pts || []).length };
    if (cb) cb.click();
    await sleep(220);
    out.clear = { n: (P.wires[0].pts || []).length, hasPts: !!P.wires[0].pts, d: pathOf(0), backSame: pathOf(0) === out.base.d0 };

    /* ⑧ 有折点时按 W → 换走向并清折点 */
    P.selWire = 0; A.wireInsertPoint(P.wires[0], 0, 320, 380); A.renderPhy();
    await sleep(150);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', bubbles: true }));
    await sleep(220);
    out.keyW = { pts: (P.wires[0].pts || []).length, route: P.wires[0].route || 0, d: pathOf(0) };

    /* ⑨ 复制整组：折点跟着一起偏移 */
    A.wireClearPoints(P.wires[0]);
    A.wireInsertPoint(P.wires[0], 0, 300, 420);
    A.renderPhy();
    A.preset('series', true);
    await sleep(300);
    A.wireInsertPoint(P.wires[0], 0, 300, 430);
    const g = A.groupNew();
    P.parts.forEach(p => A.groupJoin(g, p));
    await sleep(120);
    const src0 = P.wires[0].pts[0];
    const beforeN = P.parts.length;
    A.duplicateGroup(g);
    await sleep(250);
    const copied = P.wires.filter(w => w.pts && w.pts.length);
    out.dup = { parts: beforeN + '→' + P.parts.length, copyWires: copied.length, srcY: src0.y,
                copyY: copied.length > 1 ? copied[1].pts[0].y : null,
                dyOk: copied.length > 1 ? copied[1].pts[0].y - src0.y : null, I: +A.solveCircuit().battI.toFixed(4) };

    out.ver = window.NB.version;
    out.errs = window.__err || [];
  } catch (err) {
    out.fatal = String(err && err.stack || err);
  }
  const pre = document.createElement('pre'); pre.id = 'T'; pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 600);
</script>`;
html = html.replace('</head>', early + '</head>').replace('</body>', script + '</body>');
fs.writeFileSync('probe55.html', html);
console.log('probe55.html 已生成');
