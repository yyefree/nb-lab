/* mkshot_v528b — 3D 视图里锁定走向的导线（暖黄虚线）
   node tools/mkshot_v528b.mjs */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const inject = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const A = window.NB.api, S = window.NB.state;
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(260);
  S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
  const bat = A.addPart('battery'), bulb = A.addPart('bulb'), sw = A.addPart('switch');
  bat.x = 60; bat.y = 170; sw.x = 300; sw.y = 170; bulb.x = 520; bulb.y = 170;
  S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(sw.id, 0) });
  S.P.wires.push({ a: A.key(sw.id, 1), b: A.key(bulb.id, 0) });
  S.P.wires.push({ a: A.key(bulb.id, 1), b: A.key(bat.id, 1) });
  /* 第三条回路线绕到下方再回来，锁定走向 */
  const w2 = S.P.wires[2];
  const ab2 = A.wireAB(w2);
  A.wireInsertPoint(w2, 0, ab2.a.x + 30, ab2.a.y + 120);
  A.wireInsertPoint(w2, 1, ab2.b.x - 30, ab2.b.y + 120);
  S.P.wires.forEach(w => { w.corner = 12; });
  A.wireLock(w2, true);
  sw.props.closed = true;
  S.P.res = A.solveCircuit();
  S.P.res = A.solveCircuit();
  A.renderPhy();
  S.P.sel = sw.id;
  A.renderPhyInspector();
  await sleep(200);
  A.phy3d.on(true);
  A.phy3d.orbit(-0.28, 0.03); A.phy3d.zoom(0.62);
  await sleep(600);
  A.setStatus2('3D 实物视图：锁定了走向的那根导线同样是暖黄虚线，和 2D 画布一一对应', true);
  await sleep(500);
}, 600);
</script>`;
fs.writeFileSync('_shot_b.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_b.html 已生成');
