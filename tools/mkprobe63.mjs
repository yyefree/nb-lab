/* mkprobe63 — v5.25 取证：导线中段 T 接分支（电气等价 + 序号重排 + 交互）、45° 吸附、多线互为障碍 */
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

    /* ---- S1 T 接电气等价：主线（电池+ → 灯泡）中段引支线到电压表，电压表跨在主线与电池- 之间。
       分支点与主线同电位，所以整个电路仍是「电池 - 灯泡 - 电阻」串联，电流应与纯串联一致。 ---- */
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
    A.addPart('battery'); A.addPart('bulb'); A.addPart('resistor'); A.addPart('voltmeter');
    const [ba, bl, rs, vm] = S.P.parts;
    ba.x = 40; ba.y = 60; bl.x = 520; bl.y = 60;
    rs.x = 300; rs.y = 60; rs.x = 300; rs.y = 330;
    vm.x = 300; vm.y = 60;
    /* 先按纯串联量一次基准（电池 - 灯泡 - 电阻） */
    S.P.wires.push({ a: A.key(ba.id, 0), b: A.key(bl.id, 0) });
    S.P.wires.push({ a: A.key(bl.id, 1), b: A.key(rs.id, 0) });
    S.P.wires.push({ a: A.key(rs.id, 1), b: A.key(ba.id, 1) });
    S.P.res = A.solveCircuit();
    const seriesI = Math.abs((S.P.res.branch[rs.id] || {}).I || 0);
    /* 清掉基准电路的导线，重建为「主线 + 中段分支」：主线 电池+ → 灯泡左，支线 主线中段 → 电阻左，电阻右 → 电池- */
    S.P.wires.length = 0;
    S.P.parts = S.P.parts.filter(p => p.id !== vm.id);
    const rs2 = rs;
    rs2.x = 300; rs2.y = 330;
    S.P.wires.push({ a: A.key(ba.id, 0), b: A.key(bl.id, 0) });   // 主线（干路）
    const host2 = S.P.wires[0];
    const ab2 = A.wireAB(host2);
    const br2 = A.wireBranchAt(0, { x: ab2.a.x + (ab2.b.x - ab2.a.x) * 0.45, y: ab2.a.y + (ab2.b.y - ab2.a.y) * 0.45 });
    const bk2 = A.jMake(br2.wi, br2.pi);
    S.P.wires.push({ a: bk2, b: A.key(rs2.id, 0) });              // 支线：主线中段 → 电阻左（与主线同电位 = 电池+）
    S.P.wires.push({ a: A.key(rs2.id, 1), b: A.key(ba.id, 1) });   // 电阻右 → 电池-
    S.P.res = A.solveCircuit();
    await sleep(150);
    const Ibat = Math.abs(S.P.res.battI || 0);
    const Irs2 = Math.abs((S.P.res.branch[rs2.id] || {}).I || 0);
    const Ibl = Math.abs((S.P.res.branch[bl.id] || {}).I || 0);
    const brWire = S.P.wires.find(w => A.isJKey(w.a) || A.isJKey(w.b));
    out.s1 = {
      branchKey: brWire ? (A.isJKey(brWire.a) ? brWire.a : brWire.b) : null,
      hostPts: (host2.pts || []).length,
      branchPos: { x: r3(br2.pos.x), y: r3(br2.pos.y) },
      battI: r3(Ibat),
      hostI: r3(A.wireCurrentOf(host2) == null ? -1 : A.wireCurrentOf(host2)),
      branchI: brWire ? r3(A.wireCurrentOf(brWire) == null ? -1 : A.wireCurrentOf(brWire)) : null,
      resistorI: r3(Irs2),
      bulbI: r3(Ibl),
      /* 电阻与灯泡并联在电池上：I总 = I电阻 + I灯泡 */
      sumOK: Math.abs(Ibat - (Irs2 + Ibl)) < 0.004,
      /* 支线与主线中段同电位：支线电流应等于电阻电流 */
      branchSameAsRes: brWire ? Math.abs((A.wireCurrentOf(brWire) || 0) - Irs2) < 0.004 : false,
      seriesI: r3(seriesI)
    };
    /* ---- S2 删宿主导线：分支线一并删除；后面的导线序号前移，键仍指向正确导线 ---- */
    const beforeN = S.P.wires.length;
    const tailKeyBefore = S.P.wires[2].a;
    const dr = A.wireDrop(0);
    const afterN = S.P.wires.length;
    const jLeft = S.P.wires.filter(w => A.isJKey(w.a) || A.isJKey(w.b)).length;
    const badRefs = S.P.wires.filter(w => {
      const k = A.isJKey(w.a) ? w.a : (A.isJKey(w.b) ? w.b : null);
      if (!k) return false;
      const h = A.jParse(k);
      const hw = S.P.wires[h.wi];
      return !hw || !(hw.pts || [])[h.pi];
    }).length;
    out.s2 = { beforeN, afterN, dropped: dr.dropped, branches: dr.branches, jLeft, badRefs, tailKeyBefore, tailKeyAfter: S.P.wires[0] ? S.P.wires[0].a : null };

    /* ---- S3 删折点：接在该点上的分支被删，接在后面折点上的序号自动 -1 ---- */
    S.P.parts.length = 0; S.P.wires.length = 0;
    A.addPart('battery'); A.addPart('bulb'); A.addPart('resistor');
    const p3 = S.P.parts;
    p3[0].x = 40; p3[0].y = 60; p3[1].x = 500; p3[1].y = 60; p3[2].x = 300; p3[2].y = 300;
    S.P.wires.push({ a: A.key(p3[0].id, 0), b: A.key(p3[1].id, 0) });
    const hw = S.P.wires[0];
    const ab3 = A.wireAB(hw);
    A.wireInsertPoint(hw, 0, 200, 160);   // 折点 0
    A.wireInsertPoint(hw, 1, 400, 160);   // 折点 1
    S.P.wires.push({ a: A.jMake(0, 0), b: A.key(p3[2].id, 0) });   // 接折点 0
    S.P.wires.push({ a: A.jMake(0, 1), b: A.key(p3[2].id, 1) });   // 接折点 1
    const n3before = S.P.wires.length;
    A.wireDelPoint(hw, 0);
    const keys3 = S.P.wires.map(w => w.a + '|' + w.b);
    const bad3 = S.P.wires.filter(w => {
      const k = A.isJKey(w.a) ? w.a : (A.isJKey(w.b) ? w.b : null);
      if (!k) return false;
      const h = A.jParse(k);
      return !(hw.pts || [])[h.pi];
    }).length;
    out.s3 = { before: n3before, after: S.P.wires.length, keys: keys3, ptsLeft: (hw.pts || []).length, badRefs: bad3 };

    /* ---- S4 45° 吸附：把折点拖到接近 45° 的位置，dx≈dy ---- */
    S.P.parts.length = 0; S.P.wires.length = 0;
    A.addPart('battery'); A.addPart('bulb');
    const q4 = S.P.parts;
    q4[0].x = 40; q4[0].y = 60; q4[1].x = 560; q4[1].y = 60;
    S.P.wires.push({ a: A.key(q4[0].id, 0), b: A.key(q4[1].id, 0) });
    const w4 = S.P.wires[0], ab4 = A.wireAB(w4);
    A.wireInsertPoint(w4, 0, ab4.a.x + 100, ab4.a.y + 60);
    A.wireMovePoint(w4, 0, ab4.a.x + 100, ab4.a.y + 104);   // dx=100 dy=104 → 应吸成 45°
    const snapped4 = A.wireSnapPoint(w4, 0, 10);
    const ch4 = A.wireAnchors(w4);
    out.s4 = {
      snapped: snapped4,
      dx: r3(ch4[1].x - ch4[0].x), dy: r3(ch4[1].y - ch4[0].y),
      diag45: Math.abs(Math.abs(ch4[1].x - ch4[0].x) - Math.abs(ch4[1].y - ch4[0].y)) < 0.6
    };

    /* ---- S5 多线互为障碍：两条并行导线，第二条避障后不得压到第一条上 ---- */
    S.P.parts.length = 0; S.P.wires.length = 0;
    A.addPart('battery'); A.addPart('bulb'); A.addPart('resistor');
    const m5 = S.P.parts;
    m5[0].x = 40; m5[0].y = 240;
    m5[1].x = 560; m5[1].y = 240;
    m5[2].x = 300; m5[2].y = 330;
    S.P.wires.push({ a: A.key(m5[0].id, 0), b: A.key(m5[1].id, 0) });
    const nA = A.wireAutoRoute(S.P.wires[0]);
    const chA = A.wireAnchors(S.P.wires[0]);
    /* 第二条：同一对器材的另一个柱，直线就会与第一条重叠 */
    S.P.wires.push({ a: A.key(m5[0].id, 1), b: A.key(m5[1].id, 1) });
    const nB = A.wireAutoRoute(S.P.wires[1]);
    const chB = A.wireAnchors(S.P.wires[1]);
    const dist = (p, a, b2) => {
      const vx = b2.x - a.x, vy = b2.y - a.y, L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2));
      return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
    };
    let minD = Infinity;
    for (let i = 0; i < chB.length - 1; i++) {
      for (let t = 0; t <= 1.0001; t += 0.1) {
        const q = { x: chB[i].x + (chB[i + 1].x - chB[i].x) * t, y: chB[i].y + (chB[i + 1].y - chB[i].y) * t };
        const e0 = chB[0], e1 = chB[chB.length - 1];
        /* 跳过两端 12 单位：两条线本来就要汇到同一件器材的两个柱上 */
        if (Math.hypot(q.x - e0.x, q.y - e0.y) < 12 || Math.hypot(q.x - e1.x, q.y - e1.y) < 12) continue;
        for (let k = 0; k < chA.length - 1; k++) minD = Math.min(minD, dist(q, chA[k], chA[k + 1]));
      }
    }
    out.s5 = { wireA: chA.length, wireB: chB.length, minDist: r3(minD), noOverlap: minD > 4, nA, nB, chA, chB };

    /* ---- S6 交互：待接状态点导线 → 自动 T 接出支线（走真实 pointer 事件） ---- */
    S.P.parts.length = 0; S.P.wires.length = 0;
    A.addPart('battery'); A.addPart('bulb'); A.addPart('resistor');
    const i6 = S.P.parts;
    i6[0].x = 40; i6[0].y = 60; i6[1].x = 560; i6[1].y = 60; i6[2].x = 300; i6[2].y = 320;
    S.P.wires.push({ a: A.key(i6[0].id, 0), b: A.key(i6[1].id, 0) });
    A.renderPhy();
    await sleep(60);
    const svg = document.getElementById('phy-svg');
    const pe = (t, x, y) => new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 5, clientX: x, clientY: y, button: 0, buttons: t === 'pointerup' ? 0 : 1 });
    const term = svg.querySelector('.term[data-part="' + i6[2].id + '"]');
    let rect = term.getBoundingClientRect();
    term.dispatchEvent(pe('pointerdown', rect.left + rect.width / 2, rect.top + rect.height / 2));
    await sleep(60);
    const wireHit = svg.querySelector('.wire-hit');
    rect = wireHit.getBoundingClientRect();
    /* 点在这条导线中点附近 */
    wireHit.dispatchEvent(pe('pointerdown', rect.left + rect.width / 2, rect.top + rect.height / 2));
    await sleep(80);
    const last = S.P.wires[S.P.wires.length - 1];
    out.s6 = {
      wires: S.P.wires.length,
      newWire: last ? last.a + '|' + last.b : null,
      isBranch: last ? (A.isJKey(last.a) || A.isJKey(last.b)) : false,
      status: document.getElementById('phy-status').textContent,
      hostPts: (S.P.wires[0].pts || []).length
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
fs.writeFileSync('probe63.html', html.replace('</body>', inject + '</body>'));
console.log('probe63.html 已生成');
