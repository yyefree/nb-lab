/* mkprobe68 — v5.30 取证：圆角/跳弧半径可填任意数值、单个交点单独翻转 */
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

    /* ---- 场景：U 形线（#1）× 横线（#2）交两次：(120,360) 与 (500,360) ---- */
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0; S.P.hopFlip = null;
    const bat = A.addPart('battery'), res = A.addPart('resistor');
    const r2 = A.addPart('resistor'), amp = A.addPart('ammeter');
    bat.x = 40; bat.y = 470; res.x = 500; res.y = 470; r2.x = 40; r2.y = 300; amp.x = 620; amp.y = 300;
    S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(res.id, 0) });
    S.P.wires.push({ a: A.key(r2.id, 0), b: A.key(amp.id, 0) });
    const w0 = S.P.wires[0], w1 = S.P.wires[1];
    A.wireInsertPoint(w0, 0, 120, 260);
    A.wireInsertPoint(w0, 1, 500, 260);
    A.wireInsertPoint(w1, 0, 80, 360);
    A.wireInsertPoint(w1, 1, 600, 360);
    A.renderPhy();
    await sleep(60);
    const chains = () => S.P.wires.map(w => A.wireAnchors(w));
    const arcsOf = i => { const p = document.querySelector('.wire-g[data-wire="' + i + '"] .wire'); return p ? (p.getAttribute('d').match(/ A[\\d.]+,/g) || []) : []; };

    /* ---- S1 两个交点，默认都归小序号（#1） ---- */
    const cl = A.wireCrossList(0, 1);
    out.s1 = {
      crossCount: cl.length,
      crossPts: cl.map(c => [c.x, c.y]),
      pairs: A.wireHopPairs().map(x => ({ key: x.key, k: x.k, owner: x.owner })),
      h0: A.wireHopList(0, chains()).length, h1: A.wireHopList(1, chains()).length,
      arc0: arcsOf(0).length, arc1: arcsOf(1).length
    };

    /* ---- S2 只翻第 2 个交点（k=1）：弧分居两条线 ---- */
    const who = A.wireHopToggle(0, 1, 1);
    A.renderPhy();
    await sleep(40);
    const h0b = A.wireHopList(0, chains()), h1b = A.wireHopList(1, chains());
    out.s2 = {
      who, flipKeys: Object.keys(S.P.hopFlip || {}),
      h0: h0b.length, h1: h1b.length,
      h0keys: h0b.map(h => h.key), h1keys: h1b.map(h => h.key),
      h0pts: h0b.map(h => [Math.round(h.x), Math.round(h.y)]),
      h1pts: h1b.map(h => [Math.round(h.x), Math.round(h.y)]),
      owners: A.wireHopPairs().map(x => x.owner)
    };

    /* ---- S3 再单独翻第 1 个交点：两点都归 #2 ---- */
    A.wireHopToggle(0, 1, 0);
    A.renderPhy();
    await sleep(40);
    out.s3 = {
      flipKeys: Object.keys(S.P.hopFlip || {}),
      h0: A.wireHopList(0, chains()).length, h1: A.wireHopList(1, chains()).length,
      owners: A.wireHopPairs().map(x => x.owner)
    };
    /* 收回来，后面用默认态 */
    A.wireHopToggle(0, 1, 0); A.wireHopToggle(0, 1, 1);
    A.renderPhy();

    /* ---- S4 跳弧半径任意值：R12 要真的写进路径 ---- */
    const d6 = document.querySelector('.wire-g[data-wire="0"] .wire').getAttribute('d');
    w0.hopR = 12;
    A.renderPhy();
    await sleep(40);
    const d12 = document.querySelector('.wire-g[data-wire="0"] .wire').getAttribute('d');
    out.s4 = {
      hopR6: A.wireHopR(w0), arcs6: (d6.match(/ A6,6/g) || []).length,
      arcs12: (d12.match(/ A12,12/g) || []).length,
      changed: d6 !== d12, rounded: Math.round(A.wireHopR(w0))
    };
    delete w0.hopR;
    A.renderPhy();

    /* ---- S5 圆角任意数值：13 与 10、16 都要不同（用没有跳弧的 #2 线测，否则路径走弧线不看圆角） ---- */
    const path1 = () => { A.renderPhy(); const p = document.querySelector('.wire-g[data-wire="1"] .wire'); return p ? p.getAttribute('d') : ''; };
    w1.corner = 10; const e10 = path1();
    w1.corner = 13; const e13 = path1();
    w1.corner = 16; const e16 = path1();
    A.wireSetCornerAt(w1, 1, 9);
    const ePt9 = path1();
    out.s5 = {
      d13diff10: e13 !== e10, d13diff16: e13 !== e16, d16diff10: e16 !== e10,
      cornerAt1: A.wireCornerAt(w1, 1), ptDiffWhole: ePt9 !== e13,
      cornersKey: w1.corners ? Object.keys(w1.corners) : null,
      hasQ10: / Q/.test(e10), hasQ13: / Q/.test(e13)
    };
    w1.corner = 10; delete w1.corners;

    /* ---- S6 属性卡：两个交点两个按钮 + 两个数字输入框 ---- */
    w0.corner = 10; delete w0.corners; A.wireHopToggle(0, 1, 1); A.wireHopToggle(0, 1, 0);
    S.P.selWire = 0; S.P.selPt = null; S.P.sel = null;
    A.renderPhy(); A.renderPhyInspector();
    await sleep(90);
    let box = document.getElementById('phy-inspector');
    const flipBtns = Array.from(box.querySelectorAll('[data-hopflip]'));
    const crIn = box.querySelector('[data-crin]');
    const hopIn = box.querySelector('[data-hoprin]');
    const hopR6 = box.querySelector('[data-hopr="6"]');
    let crAfter = null, hopAfter = null, hopRAfter = null;
    if (crIn) { crIn.value = '17'; crIn.dispatchEvent(new Event('change')); await sleep(60); crAfter = S.P.wires[0].corner; }
    if (hopIn) { hopIn.value = '9'; hopIn.dispatchEvent(new Event('change')); await sleep(60); hopAfter = S.P.wires[0].hopR; }
    box = document.getElementById('phy-inspector');
    const hopR6b = box.querySelector('[data-hopr="6"]');
    if (hopR6b) { hopR6b.click(); await sleep(60); hopRAfter = S.P.wires[0].hopR == null ? 'cleared' : S.P.wires[0].hopR; }
    box = document.getElementById('phy-inspector');
    const flipBtn0 = box.querySelector('[data-hopflip]');
    const flipTxt0 = flipBtn0 ? flipBtn0.textContent : null;
    if (flipBtn0) { flipBtn0.click(); await sleep(70); }
    out.s6 = {
      flipBtnCount: flipBtns.length,
      flipKeys: flipBtns.map(b => b.dataset.hopflip),
      hasCrInput: !!crIn, hasHopInput: !!hopIn, hasHopR6: !!hopR6,
      crAfter, hopAfter, hopRAfter,
      flipTxt0, flipAfterClick: Object.keys(S.P.hopFlip || {}),
      status: document.getElementById('phy-status').textContent.slice(0, 40)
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
fs.writeFileSync('probe68.html', html.replace('</body>', inject + '</body>'));
console.log('probe68.html 已生成');
