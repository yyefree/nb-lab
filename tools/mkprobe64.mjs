/* mkprobe64 — v5.26 取证：折线圆角（可调 R）、多级 T 接（分支线再引分支）、环保护 */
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
  const r3 = v => Math.round(v * 1000) / 1000;
  try {
    await sleep(250);
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(100);

    /* ---- S1 圆角：拐点处出现二次贝塞尔 Q；改成尖角后回到纯 L ---- */
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
    A.addPart('battery'); A.addPart('bulb');
    const [b1, l1] = S.P.parts;
    b1.x = 40; b1.y = 60; l1.x = 540; l1.y = 60;
    S.P.wires.push({ a: A.key(b1.id, 0), b: A.key(l1.id, 0) });
    const w1 = S.P.wires[0];
    const ab1 = A.wireAB(w1);
    A.wireInsertPoint(w1, 0, 280, 220);
    A.renderPhy();
    const pathOf = () => {
      A.renderPhy();
      const p = document.querySelector('.wire-g[data-wire="0"] .wire');
      return p ? p.getAttribute('d') : '';
    };
    const dDef = pathOf();
    const dSharp = (() => { w1.corner = 0; return pathOf(); })();
    const dR24 = (() => { w1.corner = 24; return pathOf(); })();
    out.s1 = {
      defaultHasQ: /Q/.test(dDef),
      defaultR: (dDef.match(/L([\\d.]+),([\\d.]+) Q/) || []).slice(1).map(Number),
      sharpHasQ: /Q/.test(dSharp),
      sharpOnlyL: !/Q/.test(dSharp),
      r24HasQ: /Q/.test(dR24),
      /* 半径不小于上限时被前后段长一半截断，但仍是圆角 */
      r24Len: (dR24.match(/Q/g) || []).length,
      defaultPathSample: dDef.slice(0, 90)
    };
    w1.corner = 10;

    /* ---- S2 多级 T 接：主线 → 支线1 → 支线2，三级并联，电流叠加 ---- */
    S.P.parts.length = 0; S.P.wires.length = 0;
    A.addPart('battery'); A.addPart('bulb'); A.addPart('resistor'); A.addPart('resistor');
    const [bt, bl, ra, rb] = S.P.parts;
    bt.x = 40; bt.y = 60; bl.x = 560; bl.y = 60;
    ra.x = 200; ra.y = 300; rb.x = 420; rb.y = 300;
    /* 主线：电池 + → 灯泡左 */
    S.P.wires.push({ a: A.key(bt.id, 0), b: A.key(bl.id, 0) });
    const host = S.P.wires[0];
    const abH = A.wireAB(host);
    const pA = A.wireBranchAt(0, { x: abH.a.x + (abH.b.x - abH.a.x) * 0.3, y: abH.a.y + 4 });
    S.P.wires.push({ a: A.jMake(pA.wi, pA.pi), b: A.key(ra.id, 0) });     // 支线1
    /* 在支线1 上再引一条：二级 T 接 */
    const w2 = S.P.wires[1];
    const ab2 = A.wireAB(w2);
    const pB = A.wireBranchAt(1, { x: (ab2.a.x + ab2.b.x) / 2, y: (ab2.a.y + ab2.b.y) / 2 });
    S.P.wires.push({ a: A.jMake(1, pB.pi), b: A.key(rb.id, 0) });         // 支线2（接在支线1 身上）
    S.P.wires.push({ a: A.key(ra.id, 1), b: A.key(bt.id, 1) });
    S.P.wires.push({ a: A.key(rb.id, 1), b: A.key(bt.id, 1) });
    S.P.wires.push({ a: A.key(bl.id, 1), b: A.key(bt.id, 1) });
    S.P.res = A.solveCircuit();
    await sleep(120);
    const I = id => Math.abs((S.P.res.branch[id] || {}).I || 0);
    out.s2 = {
      keys: S.P.wires.map(w => w.a + '>' + w.b),
      depth2: A.isJKey(S.P.wires[2].a) ? A.jParse(S.P.wires[2].a).wi === 1 : false,
      battI: r3(S.P.res.battI || 0),
      bulbI: r3(I(bl.id)), rA: r3(I(ra.id)), rB: r3(I(rb.id)),
      sumOK: Math.abs((S.P.res.battI || 0) - (I(bl.id) + I(ra.id) + I(rb.id))) < 0.005,
      rAEqualsB: Math.abs(I(ra.id) - I(rb.id)) < 0.004,
      /* 二级支线的端点应落在支线1 的折点上（几何可解析） */
      pos2: (() => { const q = A.wireEndPos(S.P.wires[2].a, S.P.wires[2]); return q ? { x: r3(q.x), y: r3(q.y) } : null; })()
    };

    /* ---- S3 环保护：再让支线1 反过来接在支线2 身上，不得死循环、不得崩 ---- */
    const before = S.P.wires.map(w => w.a + '>' + w.b);
    S.P.wires.push({ a: A.jMake(2, 0), b: A.key(ra.id, 0) });
    let crashed = null;
    try { S.P.res = A.solveCircuit(); A.renderPhy(); } catch (e) { crashed = String(e && e.message || e); }
    const ab3 = A.wireAB(S.P.wires[2]);
    out.s3 = { crashed, guardWorked: crashed == null, abOfLoopWire: ab3 ? 'ok' : 'null', wires: S.P.wires.length, prev: before.length };

    /* ---- S4 面板：拐角按钮存在且能改（走真实 DOM 点击） ---- */
    S.P.wires.length = 0; S.P.parts.length = 0;
    A.addPart('battery'); A.addPart('bulb');
    const [b4, l4] = S.P.parts;
    b4.x = 40; b4.y = 60; l4.x = 540; l4.y = 60;
    S.P.wires.push({ a: A.key(b4.id, 0), b: A.key(l4.id, 0) });
    A.wireInsertPoint(S.P.wires[0], 0, 280, 200);
    S.P.selWire = 0; S.P.sel = null;
    A.renderPhy(); A.renderPhyInspector();
    await sleep(80);
    const box = document.getElementById('phy-inspector');
    const btns = Array.from(box.querySelectorAll('[data-corner]')).map(b => b.textContent);
    const target = box.querySelector('[data-corner="0"]');
    if (target) target.click();
    await sleep(60);
    const dAfter = document.querySelector('.wire-g[data-wire="0"] .wire').getAttribute('d');
    out.s4 = {
      btns, cornerAfterClick: S.P.wires[0].corner,
      pathHasQ: /Q/.test(dAfter),
      status: document.getElementById('phy-status').textContent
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
fs.writeFileSync('probe64.html', html.replace('</body>', inject + '</body>'));
console.log('probe64.html 已生成');
