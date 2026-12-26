/* mkshot_v532 — 截图：同一条线上折点圆角与跨线跳弧并存（电路真实通路） */
import fs from 'fs';
const inject = `
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(300);
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(150);
  S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0; S.P.hopFlip = null;
  const bat = A.addPart('battery'), res = A.addPart('resistor');
  bat.x = 40; bat.y = 60; res.x = 600; res.y = 460;
  S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(res.id, 0) });
  S.P.wires.push({ a: A.key(bat.id, 1), b: A.key(res.id, 1) });
  const w0 = S.P.wires[0], w1 = S.P.wires[1];
  A.wireInsertPoint(w0, 0, 120, 60);
  A.wireInsertPoint(w0, 1, 120, 250);
  A.wireInsertPoint(w0, 2, 500, 250);
  A.wireInsertPoint(w0, 3, 500, 460);
  A.wireInsertPoint(w1, 0, 300, 60);
  A.wireInsertPoint(w1, 1, 300, 460);
  w0.corner = 16; w1.corner = 12;
  w0.hopR = 10;
  S.P.selWire = 0; S.P.sel = null; S.P.selPt = null;
  A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(250);
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v532.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v532.html 已生成');
