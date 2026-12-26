/* mkshot_v537 — 截图：3D 里拖导线端点、靠近接线柱时亮圈吸附 */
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
    clientX: rc.left + x, clientY: rc.top + y, bubbles: true, pointerId: 5,
    pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1
  }));
  const ends = F.ends(), terms = F.terms();
  /* 挑一根导线端点，拖到"电流表另一个接线柱"旁边，制造吸附提示 */
  const e0 = ends[0];
  const tgt = terms.find(t => t.key !== e0.key && t.key !== String(S.P.wires[e0.wi].b));
  ev('pointerdown', e0.x, e0.y);
  await sleep(150);
  ev('pointermove', (e0.x + tgt.x) / 2, (e0.y + tgt.y) / 2 + 10);
  await sleep(150);
  ev('pointermove', tgt.x + 6, tgt.y + 4);
  await sleep(800);
  document.getElementById('doc-title').textContent = '3D 拖导线端点 · 松手吸附接线柱';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v537.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v537.html 已生成');
