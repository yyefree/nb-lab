/* mkprobe66 — v5.28 取证：逐点独立圆角（单设 / 跟整线 / 删点重排 / 插点后移）、3D 锁定标记的数据来源 */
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

    /* ---- 场景：一条线 3 个折点，形成 4 个拐角 ---- */
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
    const b1 = A.addPart('battery'), l1 = A.addPart('bulb');
    b1.x = 40; b1.y = 60; l1.x = 520; l1.y = 400;
    S.P.wires.push({ a: A.key(b1.id, 0), b: A.key(l1.id, 0) });
    const w = S.P.wires[0];
    const ab = A.wireAB(w);
    A.wireInsertPoint(w, 0, ab.a.x, 180);
    A.wireInsertPoint(w, 1, 380, 180);
    A.wireInsertPoint(w, 2, 380, 330);
    const pathOf = () => { A.renderPhy(); const p = document.querySelector('.wire-g[data-wire="0"] .wire'); return p ? p.getAttribute('d') : ''; };

    /* ---- S1 整线 R10：每个拐点弧长应一致 ---- */
    w.corner = 10;
    const dAll10 = pathOf();
    const arcQ = d => (d.match(/L([\\d.]+),([\\d.]+) Q([\\d.]+),([\\d.]+) ([\\d.]+),([\\d.]+)/g) || []);
    const segLens = d => (d.match(/L([\\d.]+),([\\d.]+) Q/g) || []).length;

    /* ---- S2 只把第 2 个折点（下标 1）改成 R24 ---- */
    A.wireSetCornerAt(w, 1, 24);
    const dMix = pathOf();
    out.s2 = {
      cornerAt0: A.wireCornerAt(w, 0), cornerAt1: A.wireCornerAt(w, 1), cornerAt2: A.wireCornerAt(w, 2),
      cornersKeys: w.corners ? Object.keys(w.corners) : null,
      arcCount: (dMix.match(/ Q/g) || []).length,
      changedVsAll10: dMix !== dAll10,
      hasCornersInPath: /Q/.test(dMix)
    };

    /* ---- S3 「本点跟整线」：恢复后路径应和整线 R10 完全一致 ---- */
    A.wireSetCornerAt(w, 1, null);
    const dReset = pathOf();
    out.s3 = { sameAsAll10: dReset === dAll10, cornersGone: !w.corners, cornerAt1: A.wireCornerAt(w, 1) };

    /* ---- S4 删折点后逐点设置要跟着下标重排 ---- */
    A.wireSetCornerAt(w, 2, 6);       /* 第 3 个折点 = R6 */
    const before = { keys: Object.keys(w.corners), at2: A.wireCornerAt(w, 2) };
    A.wireDelPoint(w, 0);             /* 删掉第 1 个折点：原下标 2 的应变成 1 */
    out.s4 = {
      before,
      afterKeys: w.corners ? Object.keys(w.corners) : null,
      afterAt1: A.wireCornerAt(w, 1),
      afterAt0: A.wireCornerAt(w, 0),
      ptsLeft: (w.pts || []).length
    };

    /* ---- S5 插入折点后下标后移 ---- */
    A.wireSetCornerAt(w, 0, 24);
    const keyBefore = Object.keys(w.corners).join(',');
    A.wireInsertPoint(w, 0, 200, 300);
    out.s5 = {
      keyBefore,
      keyAfter: w.corners ? Object.keys(w.corners) : null,
      at1: A.wireCornerAt(w, 1),        /* 原来是 0 的那个点挪到 1 */
      at0: A.wireCornerAt(w, 0),        /* 新插的点用整线值 R10 */
      whole: w.corner
    };

    /* ---- S6 属性卡：单击折点圆柄选中 → 出现「单设」与「本点跟整线」 ---- */
    S.P.selWire = 0; S.P.selPt = 1; S.P.sel = null;
    A.renderPhy(); A.renderPhyInspector();
    await sleep(80);
    const box = document.getElementById('phy-inspector');
    const resetBtn = box.querySelector('[data-ptcorner="reset"]');
    const kvText = (box.textContent.match(/单设[^本]*/) || [''])[0].slice(0, 40);
    const beforeV = A.wireCornerAt(S.P.wires[0], 1);
    const r24 = box.querySelector('[data-corner="24"]');
    if (r24) r24.click();
    await sleep(60);
    const afterV = A.wireCornerAt(S.P.wires[0], 1);
    const box2 = document.getElementById('phy-inspector');
    const reset2 = box2.querySelector('[data-ptcorner="reset"]');
    if (reset2) reset2.click();
    await sleep(60);
    out.s6 = {
      hasResetBtn: !!resetBtn, kvText,
      beforeV, afterClickR24: afterV,
      afterReset: A.wireCornerAt(S.P.wires[0], 1),
      pselHandle: !!document.querySelector('.wh.mv.psel'),
      handleCr: (document.querySelector('.wh.mv.psel') || { dataset: {} }).dataset.cr,
      status: document.getElementById('phy-status').textContent
    };

    /* ---- S7 3D：锁定线在 3D 里带 lock 标记（取 p3 数据源所见即所得的方式：检查 2D 状态与 api） ---- */
    A.wireLock(S.P.wires[0], true);
    out.s7 = { locked: !!S.P.wires[0].lock, apiHas: typeof A.wireLock === 'function' };
    A.wireLock(S.P.wires[0], false);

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
fs.writeFileSync('probe66.html', html.replace('</body>', inject + '</body>'));
console.log('probe66.html 已生成');
