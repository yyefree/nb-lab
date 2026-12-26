/* mkshot_v528 — 出验收截图：逐点独立圆角（选中折点 R24，其余 R6）+ 锁定线虚线 */
import fs from 'fs';
const inject = `
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(140);
  S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
  const bat = A.addPart('battery');
  const bulb = A.addPart('bulb');
  const res = A.addPart('resistor');
  bat.x = 60; bat.y = 60;
  bulb.x = 520; bulb.y = 380;
  res.x = 300; res.y = 420;

  /* 线0：电池 + → 灯泡，走一条 4 拐点的阶梯线，逐点设不同圆角 */
  S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(bulb.id, 0) });
  const w0 = S.P.wires[0];
  const ab0 = A.wireAB(w0);
  A.wireInsertPoint(w0, 0, ab0.a.x + 90, ab0.a.y);
  A.wireInsertPoint(w0, 1, ab0.a.x + 90, 210);
  A.wireInsertPoint(w0, 2, ab0.b.x - 60, 210);
  w0.corner = 6;
  A.wireSetCornerAt(w0, 1, 24);          /* 只把第 2 个折点做成大圆角 */
  A.wireSetCornerAt(w0, 2, 0);           /* 第 3 个折点保持尖角 */

  /* 线1：灯泡 − → 电池 −，绕下方，锁定走向 */
  S.P.wires.push({ a: A.key(bulb.id, 1), b: A.key(bat.id, 1) });
  const w1 = S.P.wires[1];
  const ab1 = A.wireAB(w1);
  A.wireInsertPoint(w1, 0, ab1.a.x + 40, ab1.a.y + 70);
  A.wireInsertPoint(w1, 1, ab1.b.x - 40, ab1.b.y + 330);
  w1.corner = 14;
  A.wireLock(w1, true);

  /* 线2：电阻悬挂一小段，用来显示悬空 */
  S.P.wires.push({ a: A.key(res.id, 0), b: A.key(res.id, 1) });
  S.P.wires[2].corner = 10;

  S.P.selWire = 0;
  S.P.selPt = 1;                          /* 选中第 2 个折点 */
  S.P.sel = null;
  S.P.mode = 'real';
  S.P.showCurrent = true;
  S.P.res = A.solveCircuit();
  A.setPhyView(1.25, 330, 240);
  A.renderPhy();
  A.renderPhyInspector();
  document.getElementById('doc-title').textContent = '逐点圆角 · 锁定走向';
  const st = document.getElementById('phy-status');
  if (st) st.textContent = '第 2 个折点单设圆角 R24，第 3 点保持尖角，其余跟整线 R6 · 线2 走向已锁定（暖黄虚线，3D 视图同步）';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_a.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_a.html 已生成');
