/* mkprobe69 — v5.31 取证：弧向可切（顺时针/逆时针）、折点附近也能鼓包、属性卡弧向按钮 */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
window.__err = [];
window.addEventListener('error', e => window.__err.push(String(e.message) + ' @' + (e.filename||'').split('/').pop() + ':' + e.lineno));
window.addEventListener('unhandledrejection', e => window.__err.push('reject:' + e.reason));
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    await sleep(250);
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(120);

    /* ---- 场景：横线 #1 被竖线 #2 从中间穿过（一个交叉） ---- */
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0; S.P.hopFlip = null;
    const bat = A.addPart('battery'), res = A.addPart('resistor');
    const r2 = A.addPart('resistor'), amp = A.addPart('ammeter');
    bat.x = 40; bat.y = 60; res.x = 600; res.y = 60; r2.x = 40; r2.y = 480; amp.x = 600; amp.y = 480;
    S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(res.id, 0) });
    S.P.wires.push({ a: A.key(r2.id, 0), b: A.key(amp.id, 0) });
    const w0 = S.P.wires[0], w1 = S.P.wires[1];
    A.wireInsertPoint(w0, 0, 60, 180);
    A.wireInsertPoint(w0, 1, 640, 180);
    A.wireInsertPoint(w1, 0, 300, 480);
    A.wireInsertPoint(w1, 1, 300, 60);
    A.renderPhy();
    await sleep(60);
    const path0 = () => { A.renderPhy(); const p = document.querySelector('.wire-g[data-wire="0"] .wire'); return p ? p.getAttribute('d') : ''; };
    const crossList = () => A.wireCrossList(0, 1);

    /* ---- S1 默认弧向：sweep=1 ---- */
    const p1 = path0();
    const arc1 = (p1.match(/ A[\\d.]+,[\\d.]+ 0 0 (\\d) /) || [])[1];
    out.s1 = {
      crossCount: crossList().length,
      sweep: arc1,
      hasArc: / A/.test(p1),
      hopSide: A.wireHopSide(w0)
    };

    /* ---- S2 切到逆时针：sweep 变 0，路径整体不同 ---- */
    w0.hopSide = 0;
    const p2 = path0();
    const arc2 = (p2.match(/ A[\\d.]+,[\\d.]+ 0 0 (\\d) /) || [])[1];
    out.s2 = { sweep: arc2, changed: p1 !== p2, hopSide: A.wireHopSide(w0) };

    /* ---- S3 弧向 1 / 0 的凸起方向相反：沿路径采样，比较大弧处的 y 极值 ---- */
    /* 只在 y≈180 的横段附近采样：看弧往线上侧还是下侧凸 */
    const bulge = () => {
      A.renderPhy();
      const el = document.querySelector('.wire-g[data-wire="0"] .wire');
      if (!el || !el.getTotalLength) return null;
      const L = el.getTotalLength();
      let lo = 1e9, hi = -1e9;
      for (let i = 0; i <= 400; i++) {
        const q = el.getPointAtLength(L * i / 400);
        if (Math.abs(q.y - 180) < 8) { if (q.y < lo) lo = q.y; if (q.y > hi) hi = q.y; }
      }
      return [Math.round(lo * 10) / 10, Math.round(hi * 10) / 10];
    };
    w0.hopSide = 1; const upB = bulge();
    w0.hopSide = 0; const dnB = bulge();
    w0.hopSide = 1;
    out.s3 = {
      upBulge: upB, downBulge: dnB,
      upDown: upB ? upB[1] - 180 : null,
      downDown: dnB ? dnB[1] - 180 : null,
      upUp: upB ? 180 - upB[0] : null,
      dnUp: dnB ? 180 - dnB[0] : null,
      flipped: !!(upB && dnB && Math.abs(upB[0] - dnB[0]) + Math.abs(upB[1] - dnB[1]) > 2),
      lineY: 180
    };
    delete w0.hopSide;

    /* ---- S4 折点附近也能鼓包：弧半径自动缩到放得下（纯函数直测 wirePathHops） ---- */
    const ch = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    const dMid = A.wirePathHops(ch, [{ seg: 0, x: 50, y: 0 }], 6, 1);
    const dNear = A.wirePathHops(ch, [{ seg: 0, x: 97, y: 0 }], 6, 1);
    const dEdge = A.wirePathHops(ch, [{ seg: 0, x: 99.6, y: 0 }], 6, 1);
    out.s4 = {
      midR: (dMid.match(/ A([\\d.]+),/) || [])[1] || null,
      nearR: (dNear.match(/ A([\\d.]+),/) || [])[1] || null,
      nearHasArc: / A/.test(dNear),
      edgeHasArc: / A/.test(dEdge),
      nearShrunk: / A/.test(dNear) && parseFloat((dNear.match(/ A([\\d.]+),/) || [0, 99])[1]) < 6
    };

    /* ---- S5 属性卡：两个弧向按钮，点 ↺ 生效、点 ↻ 复原 ---- */
    S.P.selWire = 0; S.P.selPt = null; S.P.sel = null;
    A.renderPhy(); A.renderPhyInspector();
    await sleep(90);
    let box = document.getElementById('phy-inspector');
    const b1 = box.querySelector('[data-hopside="1"]'), b2 = box.querySelector('[data-hopside="0"]');
    const onBefore = { s1: b1 ? b1.className : null, s0: b2 ? b2.className : null };
    if (b2) { b2.click(); await sleep(80); }
    const sideAfter = A.wireHopSide(S.P.wires[0]);
    box = document.getElementById('phy-inspector');
    const b1b = box.querySelector('[data-hopside="1"]');
    if (b1b) { b1b.click(); await sleep(80); }
    out.s5 = {
      hasBoth: !!b1 && !!b2, onBefore,
      sideAfterClickBack: sideAfter,
      sideRestored: A.wireHopSide(S.P.wires[0]),
      hopSideCleared: S.P.wires[0].hopSide == null,
      status: document.getElementById('phy-status').textContent.slice(0, 34)
    };

    out.ver = window.NB.version;
    out.apiKeys = Object.keys(A).length;
    out.err = window.__err.slice(0, 5);
    document.getElementById('T').textContent = JSON.stringify(out);
  } catch (ex) {
    document.getElementById('T').textContent = JSON.stringify({ fatal: String(ex && ex.stack || ex), err: window.__err });
  }
}, 900);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('probe69.html', html.replace('</body>', inject + '</body>'));
console.log('probe69.html 已生成');
