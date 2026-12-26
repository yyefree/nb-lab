/* mkprobe50 — v5.13：测量工具（测距/测角/吸附/删除）+ 暂停-继续 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const early = `<script>window.__err = []; window.addEventListener('error', e => window.__err.push(String(e.message || e.error)));</script>`;
const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const svg = () => document.getElementById('phy-svg');
  const ctm = () => svg().getScreenCTM();
  const toClient = (wx, wy) => {
    const m = ctm(), p = svg().createSVGPoint();
    p.x = wx; p.y = wy;
    const q = p.matrixTransform(m);
    return { clientX: q.x, clientY: q.y };
  };
  const toWorld = (cx, cy) => {
    const m = ctm(), p = svg().createSVGPoint();
    p.x = cx; p.y = cy;
    const q = p.matrixTransform(m.inverse());
    return { x: q.x, y: q.y };
  };
  const clickWorld = (wx, wy) => {
    const c = toClient(wx, wy);
    svg().dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: c.clientX, clientY: c.clientY, button: 0 }));
  };
  const clickEl = (el) => {
    const rc = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: rc.left + rc.width / 2, clientY: rc.top + rc.height / 2, button: 0 }));
  };
  try {
    const A = window.NB.api, P = window.NB.state.P, M = A.MEAS;
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(350);
    A.preset('series');
    await sleep(350);
    const I0 = +Math.abs(P.res.battI).toFixed(4);

    /* 模式循环：关 → 测距 → 测角 → 关 */
    const btn = document.getElementById('phy-measure');
    btn.click(); await sleep(150);
    out.mode1 = { mode: M.mode, cls: svg().classList.contains('meas-on'), label: btn.textContent.trim() };
    btn.click(); await sleep(150);
    out.mode2 = { mode: M.mode, label: btn.textContent.trim() };
    btn.click(); await sleep(150);
    out.mode3 = { mode: M.mode, cls: svg().classList.contains('meas-on') };

    /* 测距：真点两下画布（空白处），验证吸附 + 读数 */
    btn.click(); await sleep(150);           // 回到测距
    clickWorld(200, 470); await sleep(150);
    out.p1 = { pending: M.pending.length, snap: M.pending[0] && M.pending[0].snap };
    clickWorld(400, 470); await sleep(200);
    out.dist = {
      items: M.items.length, kind: M.items[0] && M.items[0].kind,
      text: M.items[0] && A.measValue(M.items[0]).text,
      main: M.items[0] && +A.measValue(M.items[0]).main.toFixed(1),
      dom: document.querySelectorAll('.meas-g').length,
      lines: document.querySelectorAll('.meas-line').length,
      dots: document.querySelectorAll('.meas-dot').length,
    };

    /* 吸附接线柱：取一个真实接线柱的屏幕中心点一下，应吸附成 term 且坐标对齐 */
    const termEl = document.querySelector('.part-g .term');
    if (termEl) {
      const rc = termEl.getBoundingClientRect();
      const cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
      const w = toWorld(cx, cy);

      const sn = A.measSnap(w.x, w.y);
      M.pending = [];
      clickEl(termEl);
      await sleep(150);
      out.dbg = { cx: termEl.getAttribute('cx'), cy: termEl.getAttribute('cy'), ptAttr: termEl.getAttribute('data-t'), gt: termEl.parentNode.getAttribute('transform'), w: { x: +w.x.toFixed(1), y: +w.y.toFixed(1) }, sn: { x: sn.x, y: sn.y }, parts: P.parts.map(q => ({ id: q.id, t: q.type, x: q.x, y: q.y, rot: q.rot || 0, sc: q.scale || 1 })) };
      out.snapTerm = { snap: sn.snap, near: Math.hypot(sn.x - w.x, sn.y - w.y) < 18, pending: M.pending.length, got: M.pending[0] && M.pending[0].snap };
      M.pending = [];
      A.renderPhy();
    }

    /* 测角：三点成直角 90° */
    M.pending = [];
    document.getElementById('phy-measure').click(); await sleep(120);  // 测距 → 测角
    out.angleMode = { mode: M.mode };
    clickWorld(160, 470); await sleep(120);
    clickWorld(160, 350); await sleep(120);
    clickWorld(300, 350); await sleep(200);
    const ang = M.items.find(x => x.kind === 'angle');
    out.angle = {
      items: M.items.length, text: ang && A.measValue(ang).text,
      deg: ang && +A.measValue(ang).main.toFixed(1),
      arcs: document.querySelectorAll('.meas-arc').length,
    };

    /* 删除一条测量 */
    const delBtn = document.querySelector('.meas-del');
    if (delBtn) delBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await sleep(200);
    out.del = { items: M.items.length, dom: document.querySelectorAll('.meas-g').length };

    /* Esc 退出测量模式 */
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(200);
    out.esc = { mode: M.mode, cls: svg().classList.contains('meas-on') };

    /* 测量不影响电路 */
    out.circuit = { I: +Math.abs(P.res.battI).toFixed(4), same: Math.abs(Math.abs(P.res.battI) - I0) < 1e-4 };

    /* 暂停：电能累积停住、电流动画定住 */
    document.getElementById('phy-current').click(); await sleep(200);
    const W0 = A.energyOf(P.parts.find(p => p.type === 'bulb').id).W;
    const pb = document.getElementById('phy-pause');
    pb.click(); await sleep(150);
    const Wp0 = A.energyOf(P.parts.find(p => p.type === 'bulb').id).W;
    await sleep(1200);
    const Wp1 = A.energyOf(P.parts.find(p => p.type === 'bulb').id).W;
    out.pause = {
      flag: A.CLOCK.paused, bodyCls: document.body.classList.contains('paused'),
      label: pb.textContent.trim(),
      wFrozen: Math.abs(Wp1 - Wp0) < 1e-9, Wp0: +Wp0.toFixed(4), Wp1: +Wp1.toFixed(4),
      anim: (function () {
        const fl = document.querySelector('.wire-flow');
        if (!fl) return 'no-flow';
        return getComputedStyle(fl).animationPlayState;
      })(),
    };
    /* 继续后重新累加 */
    pb.click(); await sleep(150);
    const Wc0 = A.energyOf(P.parts.find(p => p.type === 'bulb').id).W;
    await sleep(1200);
    const Wc1 = A.energyOf(P.parts.find(p => p.type === 'bulb').id).W;
    out.resume = { flag: A.CLOCK.paused, growing: Wc1 > Wc0, Wc0: +Wc0.toFixed(4), Wc1: +Wc1.toFixed(4), W0: +W0.toFixed(4) };

    /* 拖拽精度：抓一个器材，屏幕移动 100px，看画布位移是否等于 100/缩放 */
    A.measClear(); M.pending = []; A.measSetMode(null);
    document.getElementById('phy-svg').classList.remove('meas-on');
    A.renderPhy();
    await sleep(150);
    const g0 = document.querySelector('.part-g[data-id="' + P.parts[0].id + '"]');
    const p0 = { x: P.parts[0].x, y: P.parts[0].y };
    const rc0 = g0.getBoundingClientRect();
    const sx0 = rc0.left + rc0.width / 2, sy0 = rc0.top + rc0.height / 2;
    g0.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: sx0, clientY: sy0, pointerId: 1, button: 0 }));
    svg().dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: sx0 + 100, clientY: sy0, pointerId: 1 }));
    svg().dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: sx0 + 100, clientY: sy0, pointerId: 1 }));
    await sleep(150);
    const sc = (function () {
      const m = ctm(); return m.a;  /* 每个画布单位对应多少 CSS 像素 */
    })();
    out.drag = { dx: +(P.parts[0].x - p0.x).toFixed(0), expect: +(100 / sc).toFixed(0), scale: +sc.toFixed(3) };
    A.undo();
    await sleep(100);    out.ver = window.NB.version;
    out.errs = window.__err || [];
  } catch (e) { out.errs = (window.__err || []).concat([String(e && e.stack || e)]); }
  const pre = document.createElement('pre'); pre.id = 'T';
  pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 1400);
</script>
`;
html = html.replace('</head>', early + '</head>');
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe50.html', html);
console.log('probe50 ok');
