/* mkshot_v538 — 截图：3D 里从接线柱拉一根新导线（悬空 + 吸附高亮） */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state, F = A.phy3d;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(300);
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
    clientX: rc.left + x, clientY: rc.top + y, bubbles: true, pointerId: 7,
    pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1
  }));
  /* 拆掉屏幕跨度最大的一根线，再从它的两个接线柱之间拉新线（悬在半空不松手） */
  const tm = F.terms();
  const at = k => tm.find(t => t.key === k);
  let best = null;
  S.P.wires.forEach((w, i) => {
    const a = at(String(w.a)), b = at(String(w.b));
    if (!a || !b) return;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (!best || d > best.d) best = { i, d, ka: String(w.a), kb: String(w.b) };
  });
  const ka = best.ka, kb = best.kb;
  S.P.wires.splice(best.i, 1);
  A.solveCircuit(); A.renderPhy();
  await sleep(400);
  const pa = at(ka), pb = at(kb);
  ev('pointerdown', pa.x, pa.y);
  await sleep(160);
  ev('pointermove', (pa.x + pb.x) / 2 + 30, (pa.y + pb.y) / 2 - 60);
  await sleep(200);
  ev('pointermove', pb.x + 6, pb.y - 6);
  await sleep(900);
  document.getElementById('doc-title').textContent = '3D 从接线柱拉新导线';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v538.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v538.html 已生成');
