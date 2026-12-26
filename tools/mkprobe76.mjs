/* mkprobe76 — v5.37 取证：3D 里拖导线端点改接头 */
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
      clientX: rc.left + x, clientY: rc.top + y, bubbles: true, pointerId: 11,
      pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1
    }));
    const hint = () => (document.getElementById('phy-3dhint') || {}).textContent || '';
    const Iof = () => {
      const r = A.solveCircuit(); let m = 0;
      Object.keys(r.branch || {}).forEach(k => { const b = r.branch[k]; if (Math.abs(b.I) > m) m = Math.abs(b.I); });
      return +m.toFixed(4);
    };

    /* s1 端点与端子都被识别出来 */
    const ends = F.ends(), terms = F.terms();
    out.s1 = { endCount: ends.length, termCount: terms.length, sample: ends.slice(0, 2) };

    /* s2 按住某根导线的 a 端，拖到别的接线柱上松手：导线 a 端必须改过去 */
    const base = S.P.wires.map(w => w.a + '|' + w.b);
    const e0 = ends[0];
    const fromKey = e0.key;
    const target = terms.find(t => t.key !== fromKey && t.key !== String(S.P.wires[e0.wi].b));
    const iBefore = Iof();
    ev('pointerdown', e0.x, e0.y);
    await sleep(120);
    const hintDown = hint();
    ev('pointermove', target.x, target.y);
    await sleep(160);
    ev('pointerup', target.x, target.y);
    await sleep(300);
    out.s2 = {
      fromKey, toKey: target.key,
      changed: String(S.P.wires[e0.wi][e0.which]) === target.key,
      cur: String(S.P.wires[e0.wi].a) + '|' + String(S.P.wires[e0.wi].b),
      hintDown, hintUp: hint(), iBefore, iAfter: Iof()
    };

    /* s3 拖到空白处松手：导线保持原样，并给出提示 */
    const ends2 = F.ends();
    const e1 = ends2.find(e => e.wi === e0.wi) || ends2[0];
    const keep = String(S.P.wires[e1.wi][e1.which]);
    ev('pointerdown', e1.x, e1.y);
    await sleep(100);
    ev('pointermove', 30, 30);
    await sleep(120);
    ev('pointerup', 30, 30);
    await sleep(250);
    out.s3 = { keep, now: String(S.P.wires[e1.wi][e1.which]), same: String(S.P.wires[e1.wi][e1.which]) === keep, hint: hint() };

    /* s4 撤销：改接这一步能回退 */
    A.undo();
    await sleep(600);
    const curKeys = S.P.wires.map(w => w.a + '|' + w.b).join(',');
    out.s4 = { backToBase: curKeys === base.join(','), curKeys: curKeys.slice(0, 90) };

    /* s5 T 接分支键不参与端点拖拽（避免把多级 T 接拖坏） */
    out.s5 = { allTerminalKeys: S.P.wires.every(w => String(w.a).charAt(0) !== 'w' && String(w.b).charAt(0) !== 'w') };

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
fs.writeFileSync('probe76.html', html.replace('</body>', inject + '</body>'));
console.log('probe76.html 已生成');
