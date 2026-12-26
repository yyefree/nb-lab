/* mkprobe65 — v5.27 取证：锁定走向（折点不再跟随器材 / 避障跳过）、跨线跳弧（交叉不连画弧，同电位不画） */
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
  const r2 = v => Math.round(v * 100) / 100;
  try {
    await sleep(250);
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(100);

    /* ---- S1 锁定走向：带折点的线，移动一端器材 ---- */
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
    const b1 = A.addPart('battery'), l1 = A.addPart('bulb');
    b1.x = 40; b1.y = 60; l1.x = 500; l1.y = 60;
    S.P.wires.push({ a: A.key(b1.id, 0), b: A.key(l1.id, 0) });
    const w1 = S.P.wires[0];
    A.wireInsertPoint(w1, 0, 270, 200);
    const pt0 = A.wireAnchors(w1)[1];
    /* 先看未锁定时：器材右移 60，折点跟着挪（相对形状） */
    l1.x = 560;
    const ptFree = A.wireAnchors(w1)[1];
    l1.x = 500;
    /* 锁定后再移 60：折点原地不动 */
    const lockRet = A.wireLock(w1, true);
    const isLocked = !!w1.lock;
    const ptLockA = A.wireAnchors(w1)[1];
    l1.x = 560;
    const ptLockB = A.wireAnchors(w1)[1];
    l1.x = 500;
    /* 解锁后又能跟着走 */
    A.wireLock(w1, false);
    l1.x = 560;
    const ptUnlock = A.wireAnchors(w1)[1];
    l1.x = 500;
    out.s1 = {
      lockRet, isLocked, unlocked: !w1.lock,
      freeMoved: r2(Math.abs(ptFree.x - pt0.x)),
      lockedMoved: r2(Math.abs(ptLockB.x - ptLockA.x)),
      lockedPt: [r2(ptLockA.x), r2(ptLockA.y)],
      unlockMoved: r2(Math.abs(ptUnlock.x - ptLockA.x)),
      ptsStyle: w1.pts && w1.pts[0] ? (w1.pts[0].t != null ? 'rel' : 'abs') : 'none'
    };

    /* ---- S2 自动避障跳过锁定线 ---- */
    A.wireLock(w1, true);
    const all = A.wireAutoRouteAll();
    out.s2 = { skipped: all.skipped, ok: all.ok, fail: all.fail, stillLocked: !!w1.lock };
    A.wireLock(w1, false);

    /* ---- S3 跨线跳弧：两条交叉但不连接的导线（1 个交点 → 1 个弧） ---- */
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
    const b3 = A.addPart('battery'), rB = A.addPart('resistor');
    const rC = A.addPart('resistor'), rD = A.addPart('resistor');
    b3.x = 130; b3.y = 40; rB.x = 560; rB.y = 300; rC.x = 60; rC.y = 470; rD.x = 600; rD.y = 470;
    /* 线0：电池 + 竖直下来 200 再拐到电阻 B（竖段是"被跨"的那条） */
    S.P.wires.push({ a: A.key(b3.id, 0), b: A.key(rB.id, 0) });
    const wc0 = S.P.wires[0];
    const ab0c = A.wireAB(wc0);
    const x0 = ab0c.a.x;
    A.wireInsertPoint(wc0, 0, x0, ab0c.a.y + 200);
    /* 线1：下方两只电阻之间横着走一条，y=160 处横穿线0 的竖段一次 */
    S.P.wires.push({ a: A.key(rC.id, 0), b: A.key(rD.id, 0) });
    const wc1 = S.P.wires[1];
    const ab1c = A.wireAB(wc1);
    A.wireInsertPoint(wc1, 0, ab1c.a.x, 160);
    A.wireInsertPoint(wc1, 1, ab1c.b.x, 160);
    A.renderPhy();
    const dA = document.querySelector('.wire-g[data-wire="0"] .wire').getAttribute('d');
    const dB = document.querySelector('.wire-g[data-wire="1"] .wire').getAttribute('d');
    const chains = S.P.wires.map(w => A.wireAnchors(w));
    const hops = A.wireHopList(0, chains);
    const hops1 = A.wireHopList(1, chains);
    out.s3 = {
      AhasArc: / A6,6 /.test(dA), Aarcs: (dA.match(/ A6,6 /g) || []).length,
      BhasArc: / A6,6 /.test(dB), Barcs: (dB.match(/ A6,6 /g) || []).length,
      hopCount: hops.length, hopAt: hops[0] ? [r2(hops[0].x), r2(hops[0].y)] : null,
      hopCountOther: hops1.length,
      sameNet: A.wireSameNet(wc0, wc1),
      crossY: 160, x0: r2(x0)
    };

    /* ---- S4 同电位（共用端点）的两条线交叉：不画弧 ---- */
    S.P.wires.length = 0;
    S.P.wires.push({ a: A.key(b3.id, 0), b: A.key(rB.id, 0) });
    const wa0 = S.P.wires[0], aba = A.wireAB(wa0);
    A.wireInsertPoint(wa0, 0, aba.a.x, aba.a.y + 200);
    /* 线1 也接电池 + 同一根柱子：与线0 同电位，交叉处不该鼓包 */
    S.P.wires.push({ a: A.key(b3.id, 0), b: A.key(rD.id, 0) });
    const wa1 = S.P.wires[1], abb = A.wireAB(wa1);
    A.wireInsertPoint(wa1, 0, aba.a.x, 160);
    A.wireInsertPoint(wa1, 1, abb.b.x, 160);
    A.renderPhy();
    const dC = document.querySelector('.wire-g[data-wire="0"] .wire').getAttribute('d');
    const chS4 = S.P.wires.map(w => A.wireAnchors(w));
    /* 另外验证 T 接分支与宿主同网 */
    const bc = A.wireBranchAt(0, { x: aba.a.x + 1, y: aba.a.y + 120 });
    S.P.wires.push({ a: A.jMake(bc.wi, bc.pi), b: A.key(rC.id, 0) });
    const branchW = S.P.wires[2];
    out.s4 = {
      sameBySharedEnd: A.wireSameNet(wa0, wa1),
      hopCountSameNet: A.wireHopList(0, chS4).length,
      arcOnSameNet: / A6,6 /.test(dC),
      branchSameAsHost: A.wireSameNet(branchW, wa0),
      branchIsJ: A.isJKey(branchW.a)
    };

    /* ---- S5 属性卡按钮 ---- */
    S.P.wires.length = 1;
    const w5 = S.P.wires[0];
    S.P.selWire = 0; S.P.sel = null;
    A.renderPhy(); A.renderPhyInspector();
    await sleep(80);
    const box = document.getElementById('phy-inspector');
    const lockBtn = box.querySelector('[data-wlock]');
    const btnText0 = lockBtn ? lockBtn.textContent : null;
    if (lockBtn) lockBtn.click();
    await sleep(80);
    const lockBtn2 = document.getElementById('phy-inspector').querySelector('[data-wlock]');
    out.s5 = {
      btnText0,
      lockedAfterClick: !!S.P.wires[0].lock,
      btnText1: lockBtn2 ? lockBtn2.textContent : null,
      kvText: (document.getElementById('phy-inspector').textContent.match(/走向[^线]*/) || [''])[0].slice(0, 24),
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
fs.writeFileSync('probe65.html', html.replace('</body>', inject + '</body>'));
console.log('probe65.html 已生成');
