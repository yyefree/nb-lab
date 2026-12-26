/* mkshot_v533 — 截图：同一根线两处交叉，一处向上鼓、一处向下鼓 */
import fs from 'fs';
const inject = `
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(320);
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(150);
  S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0; S.P.hopFlip = null;
  const bat = A.addPart('battery'), res = A.addPart('resistor');
  const r2 = A.addPart('resistor'), amp = A.addPart('ammeter');
  bat.x = 30; bat.y = 40; res.x = 560; res.y = 460; r2.x = 30; r2.y = 470; amp.x = 560; amp.y = 40;
  S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(res.id, 0) });
  S.P.wires.push({ a: A.key(r2.id, 0), b: A.key(amp.id, 0) });
  S.P.wires.push({ a: A.key(res.id, 1), b: A.key(amp.id, 1) });
  const w0 = S.P.wires[0], w1 = S.P.wires[1], w2 = S.P.wires[2];
  A.wireInsertPoint(w0, 0, 110, 40);
  A.wireInsertPoint(w0, 1, 110, 250);
  A.wireInsertPoint(w0, 2, 520, 250);
  A.wireInsertPoint(w0, 3, 520, 460);
  A.wireInsertPoint(w1, 0, 280, 480);
  A.wireInsertPoint(w1, 1, 280, 40);
  A.wireInsertPoint(w2, 0, 400, 499);
  A.wireInsertPoint(w2, 1, 400, 40);
  w0.corner = 14; w1.corner = 10; w2.corner = 10;
  w0.hopR = 14;
  /* 两处交叉：第一处（280）顺时针向上鼓，第二处（400）单独改成逆时针向下鼓 */
  w0.hopSideAt = { '0>2#0': 0 };
  S.P.selWire = 0; S.P.sel = null; S.P.selPt = null;
  A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  document.getElementById('doc-title').textContent = '同一根线 · 两处交叉各走各的弧向';
  await sleep(220);
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v533.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v533.html 已生成');
