/* mkprobe78 — v5.39 取证：3D 里拖导线折点 */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
window.__err = [];
window.addEventListener('error', e => window.__err.push(String(e.message) + ' @' + (e.filename||'').split('/').pop() + ':' + e.lineno));
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state, F = A.phy3d;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    await sleep(250);
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(150);
    A.preset('series', true);
    await sleep(200);
    (S.P.parts || []).forEach(p => { if (p.type === 'switch') p.props.closed = true; });
    /* 给第一根导线加两个手工折点，模拟"2D 里已经绕过线"的路径 */
    const w0 = S.P.wires[0];
    w0.pts = [{ x: 210, y: 46 }, { x: 430, y: 46 }];
    A.solveCircuit(); A.renderPhy();
    F.on(true);
    await sleep(1100);

    const cvs = document.getElementById('phy3d');
    const rc = cvs.getBoundingClientRect();
    const ev = (type, x, y) => cvs.dispatchEvent(new PointerEvent(type, {
      clientX: rc.left + x, clientY: rc.top + y, bubbles: true, pointerId: 31,
      pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1
    }));
    const hint = () => (document.getElementById('phy-3dhint') || {}).textContent || '';
    const ptsOf = wi => JSON.stringify((S.P.wires[wi].pts || []).map(p => (p.t != null
      ? ['t', p.t, Math.round(p.dx), Math.round(p.dy)]
      : [Math.round(p.x), Math.round(p.y)])));
    const chainLen = () => (S.P.wires[0].pts || []).length;

    /* s1 折点探针能列出两个折点的屏幕位置 */
    const list = F.pts();
    out.s1 = { count: list.length, list };

    /* s2 按住第二个折点往右下拖，折点存储与屏幕位置都要跟着变 */
    const t0 = ptsOf(0);
    const p2 = list[1];
    ev('pointerdown', p2.x, p2.y);
    await sleep(130);
    const hDown = hint();
    ev('pointermove', p2.x + 40, p2.y + 60);
    await sleep(160);
    ev('pointermove', p2.x + 90, p2.y + 110);
    await sleep(200);
    const tMid = ptsOf(0);
    ev('pointerup', p2.x + 90, p2.y + 110);
    await sleep(300);
    const l2 = F.pts();
    out.s2 = {
      before: t0, after: ptsOf(0), mid: tMid,
      pt2ScreenBefore: [p2.x, p2.y],
      pt2ScreenAfter: l2[1] ? [l2[1].x, l2[1].y] : null,
      hintDown: hDown, hintUp: hint(), ptCount: chainLen()
    };

    /* s3 拖完之后 3D 里画出的折点屏幕位置要贴近松手处（真被路径采纳） */
    const pb = F.pts()[1] || null;
    const rel = pb ? Math.hypot(pb.x - (p2.x + 90), pb.y - (p2.y + 110)) : -1;
    out.s3 = { pt2: pb, dropPx: [p2.x + 90, p2.y + 110], gapPx: +rel.toFixed(1) };

    /* s4 拖折点不会改接、也不会增删导线 */
    out.s4 = { wires: S.P.wires.length, a: String(S.P.wires[0].a), b: String(S.P.wires[0].b) };

    /* s5 直线（没有折点）上按下不应进入折点拖动，而是照旧能拖器材 */
    const nopts = S.P.wires.findIndex(w => !w.pts || !w.pts.length);
    out.s5 = { straightWire: nopts, ptCount: F.pts().length };

    /* s6 撤销：折点移位能退回去 */
    A.undo();
    await sleep(600);
    out.s6 = { ptsAfterUndo: ptsOf(0), changedByUndo: JSON.stringify(ptsOf(0)) !== JSON.stringify(ptsOf(0)) };

    out.ver = window.NB.version;
    out.apiKeys = Object.keys(A).length;
    document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: window.__err.slice(0, 4) }, out));
  } catch (ex) {
    document.getElementById('T').textContent = JSON.stringify({ fatal: String(ex && ex.stack || ex), partial: out, err: window.__err });
  }
}, 900);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('probe78.html', html.replace('</body>', inject + '</body>'));
console.log('probe78.html 已生成');
