/* mkprobe67 — v5.29 取证：交叉处指定哪条线鼓包（默认小序号 / 切换 / 点击热区 / 属性卡 / 撤销） */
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

    /* ---- 场景：两条线在 (300,280) 十字交叉（不共用端点、不同电位） ---- */
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
    const b1 = A.addPart('battery'), r1 = A.addPart('resistor'), r2 = A.addPart('resistor'), r3 = A.addPart('resistor');
    b1.x = 40; b1.y = 40; r1.x = 600; r1.y = 480; r2.x = 40; r2.y = 480; r3.x = 600; r3.y = 40;
    S.P.wires.push({ a: A.key(b1.id, 0), b: A.key(r1.id, 0) });
    S.P.wires.push({ a: A.key(r2.id, 0), b: A.key(r3.id, 0) });
    const wA = S.P.wires[0], wB = S.P.wires[1];
    /* 线 0 折成「左竖 + y=280 横」；线 1 折成「下横 + x=300 竖」：两线在 (300,280) 相交 */
    A.wireInsertPoint(wA, 0, 60, 280);
    A.wireInsertPoint(wA, 1, 620, 280);
    A.wireInsertPoint(wB, 0, 300, 500);
    A.wireInsertPoint(wB, 1, 300, 60);
    A.renderPhy();
    await sleep(60);

    const hopsOf = i => A.wireHopList(i, S.P.wires.map(w => A.wireAnchors(w)));
    const arcs = i => { const p = document.querySelector('.wire-g[data-wire="' + i + '"] .wire'); return p ? (p.getAttribute('d').match(/ A[\\d.]+,/g) || []).length : -1; };

    /* ---- S1 默认：序号小的（线 0）鼓包，线 1 不鼓 ---- */
    const H0 = hopsOf(0), H1 = hopsOf(1);
    out.s1 = {
      pairs: A.wireHopPairs().map(x => ({ key: x.key, owner: x.owner })),
      h0: H0.length, h1: H1.length,
      arc0: arcs(0), arc1: arcs(1),
      owner: A.wireHopOwner(0, 1),
      pairKeyOnHop: H0.length ? H0[0].pair : null,
      otherOnHop: H0.length ? H0[0].other : null
    };

    /* ---- S2 切换：改成线 1 鼓包，弧要移到线 1 上 ---- */
    const who = A.wireHopToggle(0, 1);
    A.renderPhy();
    await sleep(40);
    out.s2 = {
      who, flipInState: S.P.hopFlip ? Object.keys(S.P.hopFlip) : null,
      h0: hopsOf(0).length, h1: hopsOf(1).length,
      arc0: arcs(0), arc1: arcs(1),
      ownerBack: A.wireHopOwner(1, 0)
    };

    /* ---- S3 再点一次回到默认（小序号鼓） ---- */
    const who2 = A.wireHopToggle(1, 0);
    A.renderPhy();
    await sleep(40);
    out.s3 = { who: who2, flipGone: !S.P.hopFlip, arc0: arcs(0), arc1: arcs(1) };

    /* ---- S4 点画布上的交叉热区：要翻转并给出状态栏提示 ---- */
    const hit = document.querySelector('.hop-hit[data-hop]');
    let afterClick = null;
    if (hit) {
      hit.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
      await sleep(80);
      afterClick = { flip: S.P.hopFlip ? Object.keys(S.P.hopFlip) : null, arc0: arcs(0), arc1: arcs(1) };
    }
    out.s4 = {
      hitCount: document.querySelectorAll('.hop-hit[data-hop]').length,
      hopAttr: hit ? hit.getAttribute('data-hop') : null,
      afterClick,
      status: document.getElementById('phy-status').textContent.slice(0, 40)
    };
    if (S.P.hopFlip) { A.wireHopToggle(0, 1); A.renderPhy(); }

    /* ---- S5 属性卡：交叉行 + 按钮点击切换 ---- */
    S.P.selWire = 0; S.P.selPt = null; S.P.sel = null;
    A.renderPhy(); A.renderPhyInspector();
    await sleep(80);
    let box = document.getElementById('phy-inspector');
    const kv = Array.from(box.querySelectorAll('.kv')).map(d => d.textContent.replace(/\\s+/g, '')).filter(s => s.indexOf('交叉') === 0);
    const btn = box.querySelector('[data-hopflip]');
    const txt0 = btn ? btn.textContent : null;
    const ownerBefore = A.wireHopOwner(0, 1);
    if (btn) { btn.click(); await sleep(80); }
    box = document.getElementById('phy-inspector');
    const btn2 = box.querySelector('[data-hopflip]');
    out.s5 = {
      kv: kv[0] || null,
      btnText0: txt0, btnText1: btn2 ? btn2.textContent : null,
      ownerBefore, ownerAfter: A.wireHopOwner(0, 1),
      status: document.getElementById('phy-status').textContent.slice(0, 40)
    };

    /* ---- S6 撤销：hopFlip 要跟着回到上一状态（先让基线稳定，再翻一次，再撤销） ---- */
    if (S.P.hopFlip) { A.wireHopToggle(0, 1); A.renderPhy(); }
    await sleep(1500);
    const flipBase = S.P.hopFlip ? Object.keys(S.P.hopFlip) : null;
    A.wireHopToggle(0, 1);
    A.renderPhy();
    await sleep(1500);
    const flipMid = S.P.hopFlip ? Object.keys(S.P.hopFlip) : null;
    A.undo();
    await sleep(300);
    out.s6 = { flipBase, flipMid, flipAfterUndo: S.P.hopFlip ? Object.keys(S.P.hopFlip) : null, arc0: arcs(0) };

    /* ---- S7 同电位不产生交叉：两条线共用端点时不画弧、也不给热区 ---- */
    S.P.wires.length = 0; S.P.hopFlip = null;
    S.P.wires.push({ a: A.key(b1.id, 0), b: A.key(r1.id, 0) });
    S.P.wires.push({ a: A.key(r1.id, 0), b: A.key(r3.id, 0) });
    A.renderPhy();
    await sleep(60);
    out.s7 = { pairs: A.wireHopPairs().length, hits: document.querySelectorAll('.hop-hit').length };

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
fs.writeFileSync('probe67.html', html.replace('</body>', inject + '</body>'));
console.log('probe67.html 已生成');
