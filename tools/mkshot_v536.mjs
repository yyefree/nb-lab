/* mkshot_v536 — 截图：3D 里手抓住滑动变阻器的滑片拖动 */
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
  const rh = S.P.parts.find(p => p.type === 'rheostat');
  const cvs = document.getElementById('phy3d');
  const rc = cvs.getBoundingClientRect();
  const ev = (type, x, y) => cvs.dispatchEvent(new PointerEvent(type, {
    clientX: rc.left + x, clientY: rc.top + y, bubbles: true, pointerId: 3,
    pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1
  }));
  const pose = F.ppose(rh.id);
  const r0 = rh.props.ratio == null ? 0.5 : rh.props.ratio;
  const sx = -pose.w * 0.4 + r0 * pose.w * 0.8;
  const q = F.proj(pose.cx + sx, 0.40, pose.cz);
  ev('pointerdown', q.x, q.y);
  await sleep(120);
  ev('pointermove', q.x + 62, q.y);
  await sleep(120);
  ev('pointermove', q.x + 96, q.y);
  await sleep(700);
  document.getElementById('doc-title').textContent = '3D 手拖滑片 · 电阻连续可调';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v536.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v536.html 已生成');
