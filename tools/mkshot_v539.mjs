/* mkshot_v539 — 截图：3D 里拖导线折点（选中线折点变亮青方块，正拖着一个） */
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
  /* 一根导线手工绕两个折点，并选中它（选中后折点放大成亮青方块） */
  const w0 = S.P.wires[0];
  w0.pts = [{ x: 250, y: 40 }, { x: 470, y: 40 }, { x: 470, y: 150 }];
  S.P.selWire = 0;
  A.solveCircuit(); A.renderPhy();
  F.on(true);
  await sleep(1200);
  const cvs = document.getElementById('phy3d');
  const rc = cvs.getBoundingClientRect();
  const ev = (type, x, y) => cvs.dispatchEvent(new PointerEvent(type, {
    clientX: rc.left + x, clientY: rc.top + y, bubbles: true, pointerId: 9,
    pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1
  }));
  const list = F.pts();
  const p2 = list[1];
  ev('pointerdown', p2.x, p2.y);
  await sleep(160);
  ev('pointermove', p2.x + 50, p2.y + 40);
  await sleep(180);
  ev('pointermove', p2.x + 110, p2.y + 95);
  await sleep(900);
  document.getElementById('doc-title').textContent = '3D 拖导线折点';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v539.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v539.html 已生成');
