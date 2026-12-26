/* mkprobe70 — v5.32 取证：跳弧与折点圆角并存（同一条线既有 Q 圆角又有 A 跳弧） */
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

    /* ---- 场景：一根 4 折点的阶梯线（#1）被一根竖线（#2）穿过其中一个拐段 ---- */
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0; S.P.hopFlip = null;
    const bat = A.addPart('battery'), res = A.addPart('resistor');
    const r2 = A.addPart('resistor'), amp = A.addPart('ammeter');
    bat.x = 40; bat.y = 60; res.x = 600; res.y = 470; r2.x = 40; r2.y = 480; amp.x = 600; amp.y = 60;
    S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(res.id, 0) });
    S.P.wires.push({ a: A.key(r2.id, 0), b: A.key(amp.id, 0) });
    const w0 = S.P.wires[0], w1 = S.P.wires[1];
    /* #1：阶梯 —— 右、下、右、下，中间横段 y=250 被竖线穿过 */
    A.wireInsertPoint(w0, 0, 120, 60);
    A.wireInsertPoint(w0, 1, 120, 250);
    A.wireInsertPoint(w0, 2, 500, 250);
    A.wireInsertPoint(w0, 3, 500, 470);
    /* #2：竖线 x=300 */
    A.wireInsertPoint(w1, 0, 300, 480);
    A.wireInsertPoint(w1, 1, 300, 60);
    w0.corner = 10; w1.corner = 10;
    A.renderPhy();
    await sleep(60);
    const d0 = () => { A.renderPhy(); const p = document.querySelector('.wire-g[data-wire="0"] .wire'); return p ? p.getAttribute('d') : ''; };

    /* ---- S1 同一条路径里既有 Q（圆角）又有 A（跳弧） ---- */
    const path = d0();
    out.s1 = {
      q: (path.match(/ Q/g) || []).length,
      a: (path.match(/ A/g) || []).length,
      hasBoth: / Q/.test(path) && / A/.test(path),
      cross: A.wireCrossList(0, 1).length
    };

    /* ---- S2 旧实现（纯 wirePathHops）没有圆角：对照 ---- */
    const chT2 = [{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 120 }];
    const hopsT = [{ seg: 0, x: 60, y: 0 }];
    const legacy = A.wirePathHops(chT2, hopsT, 6, 1);
    const mixed = A.wirePathMix(w0, chT2, hopsT, 6, 1);
    out.s2 = {
      legacyQ: (legacy.match(/ Q/g) || []).length,
      mixedQ: (mixed.match(/ Q/g) || []).length,
      legacyA: (legacy.match(/ A/g) || []).length,
      mixedA: (mixed.match(/ A/g) || []).length,
      differ: legacy !== mixed
    };

    /* ---- S3 把整线圆角改成尖角：Q 应全部消失，A 仍保留 ---- */
    w0.corner = 0;
    const sharp = d0();
    out.s3 = {
      q: (sharp.match(/ Q/g) || []).length,
      a: (sharp.match(/ A/g) || []).length,
      stillArc: / A/.test(sharp)
    };

    /* ---- S4 逐点圆角仍然生效：只把某个折点设尖，Q 数量减少 ---- */
    w0.corner = 10;
    const qAll = (d0().match(/ Q/g) || []).length;
    A.wireSetCornerAt(w0, 2, 0);
    const qOne = (d0().match(/ Q/g) || []).length;
    out.s4 = { qAll, qOneSharp: qOne, fewer: qOne === qAll - 1 };

    /* ---- S5 半径自适应与圆角共存：弧紧贴折点时自动缩小，且仍在弧后接着画 ---- */
    w0.corner = 10; delete w0.corners;
    const chT = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
    const nearT = [{ seg: 0, x: 97, y: 0 }];
    const dMidT = A.wirePathMix(w0, chT, [{ seg: 0, x: 50, y: 0 }], 6, 1);
    const dNearRound = A.wirePathMix(w0, chT, nearT, 6, 1);
    w0.corner = 0;
    const dNearSharp = A.wirePathMix(w0, chT, nearT, 6, 1);
    const nearSharpR = (dNearSharp.match(/ A([0-9.]+),/) || [])[1] || null;
    w0.corner = 10;
    out.s5 = {
      midR: (dMidT.match(/ A([0-9.]+),/) || [])[1] || null,
      nearRoundArc: / A/.test(dNearRound),
      nearRoundWhySkipped: !/ A/.test(dNearRound),
      nearSharpR,
      nearSharpShrunk: nearSharpR != null && parseFloat(nearSharpR) < 6,
      midHasQ: / Q/.test(dMidT),
      dbgMid: dMidT,
      dbgNear: dNearRound,
      dbgSharp: dNearSharp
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
fs.writeFileSync('probe70.html', html.replace('</body>', inject + '</body>'));
console.log('probe70.html 已生成');
