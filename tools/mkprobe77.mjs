/* mkprobe77 — v5.38 取证：3D 里从接线柱拉一根新导线 */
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
    A.solveCircuit(); A.renderPhy();
    F.on(true);
    await sleep(1100);

    const cvs = document.getElementById('phy3d');
    const rc = cvs.getBoundingClientRect();
    const ev = (type, x, y) => cvs.dispatchEvent(new PointerEvent(type, {
      clientX: rc.left + x, clientY: rc.top + y, bubbles: true, pointerId: 21,
      pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1
    }));
    const hint = () => (document.getElementById('phy-3dhint') || {}).textContent || '';
    const Iof = () => {
      const r = A.solveCircuit(); let m = 0;
      Object.keys(r.branch || {}).forEach(k => { const b = r.branch[k]; if (Math.abs(b.I) > m) m = Math.abs(b.I); });
      return +m.toFixed(4);
    };
    const at = key => {
      const t = F.terms().find(t => t.key === key);
      return t ? t : null;
    };

    /* s1 起线探针：柱上给 key、空白给 null */
    const anyT = F.terms()[0];
    out.s1 = {
      onTerm: (F.news(anyT.x, anyT.y) || {}).term,
      onBlank: (F.news(5, 5) || {}).term,
      wires: S.P.wires.length
    };

    /* s2 先拆掉一根线让电路断开，再从两个接线柱之间重新拉一根，电路必须恢复 */
    const iBase = Iof();
    const idx = 0;
    const w0 = S.P.wires[idx];
    const ka = String(w0.a), kb = String(w0.b);
    S.P.wires.splice(idx, 1);
    const iCut = Iof();
    const pa = at(ka), pb = at(kb);
    ev('pointerdown', pa.x, pa.y);
    await sleep(140);
    const hintDown = hint();
    ev('pointermove', (pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - 20);
    await sleep(160);
    ev('pointerup', pb.x, pb.y);
    await sleep(320);
    const last = S.P.wires[S.P.wires.length - 1];
    out.s2 = {
      iBase, iCut, iBack: Iof(),
      ka, kb, got: last ? String(last.a) + '|' + String(last.b) : null,
      wires: S.P.wires.length, hintDown, hintUp: hint()
    };

    /* s3 再拉同一对：应判重、导线数不变 */
    const n1 = S.P.wires.length;
    ev('pointerdown', pa.x, pa.y);
    await sleep(120);
    ev('pointermove', (pa.x + pb.x) / 2, (pa.y + pb.y) / 2);
    await sleep(120);
    ev('pointerup', pb.x, pb.y);
    await sleep(280);
    out.s3 = { before: n1, after: S.P.wires.length, hint: hint() };

    /* s4 拖到空白处松手：不生成导线 */
    const n2 = S.P.wires.length;
    ev('pointerdown', pa.x, pa.y);
    await sleep(110);
    ev('pointermove', 40, 40);
    await sleep(110);
    ev('pointerup', 40, 40);
    await sleep(260);
    out.s4 = { before: n2, after: S.P.wires.length, hint: hint() };

    /* s5 按住已有导线端点仍是"改接"，不会被当成拉新线 */
    const e0 = F.ends()[0];
    const n3 = S.P.wires.length;
    ev('pointerdown', e0.x, e0.y);
    await sleep(120);
    const h5 = hint();
    ev('pointermove', e0.x + 60, e0.y + 40);
    await sleep(120);
    ev('pointerup', e0.x + 60, e0.y + 40);
    await sleep(220);
    out.s5 = { wiresBefore: n3, wiresAfter: S.P.wires.length, hintDown: h5, hintUp: hint() };

    out.ver = window.NB.version;
    out.apiKeys = Object.keys(A).length;
    out.err = window.__err.slice(0, 5);
    document.getElementById('T').textContent = JSON.stringify(out);
  } catch (ex) {
    document.getElementById('T').textContent = JSON.stringify({ fatal: String(ex && ex.stack || ex), partial: out, err: window.__err });
  }
}, 900);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('probe77.html', html.replace('</body>', inject + '</body>'));
console.log('probe77.html 已生成');
