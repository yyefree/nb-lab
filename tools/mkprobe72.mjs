/* mkprobe72 — v5.33 取证：弧向逐交点分设（同一根线两处交叉各走各的方向） */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
window.__err = [];
window.addEventListener('error', e => window.__err.push(String(e.message) + ' @' + (e.filename||'').split('/').pop() + ':' + e.lineno));
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    await sleep(250);
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(120);
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0; S.P.hopFlip = null;
    const bat = A.addPart('battery'), res = A.addPart('resistor');
    const r2 = A.addPart('resistor'), amp = A.addPart('ammeter');
    bat.x = 40; bat.y = 60; res.x = 600; res.y = 470; r2.x = 40; r2.y = 480; amp.x = 600; amp.y = 60;
    S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(res.id, 0) });
    S.P.wires.push({ a: A.key(r2.id, 0), b: A.key(amp.id, 0) });
    S.P.wires.push({ a: A.key(res.id, 1), b: A.key(amp.id, 1) });
    const w0 = S.P.wires[0], w1 = S.P.wires[1], w2 = S.P.wires[2];
    A.wireInsertPoint(w0, 0, 120, 60);
    A.wireInsertPoint(w0, 1, 120, 250);
    A.wireInsertPoint(w0, 2, 560, 250);
    A.wireInsertPoint(w0, 3, 560, 470);
    A.wireInsertPoint(w1, 0, 300, 480);
    A.wireInsertPoint(w1, 1, 300, 60);
    A.wireInsertPoint(w2, 0, 430, 499);
    A.wireInsertPoint(w2, 1, 430, 60);
    w0.corner = 10; w1.corner = 10; w2.corner = 10;
    A.renderPhy();
    await sleep(80);
    const pathOf = i => { A.renderPhy(); const p = document.querySelector('.wire-g[data-wire="' + i + '"] .wire'); return p ? p.getAttribute('d') : ''; };
    const sweeps = d => (d.match(/ A[0-9.]+,/g) || []).length + ':' + (d.match(/ 0 0 ([01]) /g) || []).map(s => s.trim().split(' ')[2]).join('');
    const pl = A.wireHopList(0, S.P.wires.map(w => A.wireAnchors(w)));
    out.s1 = { hops: pl.length, keys: pl.map(h => h.key), defaultSides: pl.map(h => A.wireHopSide(w0, h.key)), hopSideAt: w0.hopSideAt || null };

    /* 只把第 2 处交叉单独改成逆时针 */
    const k2 = pl[1].key;
    w0.hopSideAt = {}; w0.hopSideAt[k2] = 0;
    const d2 = pathOf(0);
    out.s2 = {
      sw: sweeps(d2),
      side1: A.wireHopSide(w0, pl[0].key),
      side2: A.wireHopSide(w0, k2),
      mixed: (d2.match(/ 0 0 1 /) || []).length === 1 && (d2.match(/ 0 0 0 /) || []).length === 1
    };

    /* 整线改成逆时针：没单设的那处跟着变，单设的保持不变 */
    w0.hopSide = 0;
    const d3 = pathOf(0);
    out.s3 = {
      sw: sweeps(d3),
      bothCCW: sweeps(d3).endsWith(':00'),
      side2Kept: A.wireHopSide(w0, k2) === 0,
      side1Follows: A.wireHopSide(w0, pl[0].key) === 0
    };

    /* 属性卡：每处交叉一对按钮 + 「跟整线」复位 */
    w0.hopSide = null; delete w0.hopSide; w0.hopSideAt = {}; w0.hopSideAt[k2] = 1;
    S.P.selWire = 0; S.P.sel = null; S.P.selPt = null;
    A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await sleep(60);
    const box = document.getElementById('phy-inspector');
    const btns = [...box.querySelectorAll('[data-hopsideat]')];
    const before = { n: btns.length, sides: btns.map(b => b.dataset.sideat), on: btns.filter(b => b.classList.contains('on')).map(b => b.dataset.sideat) };
    const ccw = btns.find(b => b.dataset.sideat === '0');
    ccw.click();
    await sleep(60);
    const afterClick = JSON.parse(JSON.stringify(w0.hopSideAt || {}));
    const resets = [...box.querySelectorAll('[data-sideat-reset]')];
    const resetKeys = resets.map(b => b.dataset.sideatReset);
    if (resets[0]) { resets[0].click(); await sleep(60); }
    out.s4 = {
      beforeN: before.n, beforeSides: before.sides, beforeOn: before.on,
      afterClick, resetKeys, afterReset: w0.hopSideAt || null
    };

    /* 撤销：把单设撤掉后应回到没有 hopSideAt 的状态 */
    await sleep(1400);
    w0.hopSideAt = {}; w0.hopSideAt[k2] = 0;
    A.renderPhy();
    await sleep(400);
    A.undo();
    await sleep(300);
    out.s5 = { afterUndo: (S.P.wires[0] && S.P.wires[0].hopSideAt) || null, undoWorked: !(S.P.wires[0] && S.P.wires[0].hopSideAt) };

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
fs.writeFileSync('probe72.html', html.replace('</body>', inject + '</body>'));
console.log('probe72.html 已生成');
