/* mkshot_v527 — 出验收截图：跨线跳弧（交叉不连接处鼓半圆）+ 锁定走向（虚线暖光、不再跟器材动） */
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
  const rB = A.addPart('resistor');
  const rC = A.addPart('resistor');
  const rD = A.addPart('resistor');
  bat.x = 120; bat.y = 40;
  rB.x = 520; rB.y = 250;
  rC.x = 20;  rC.y = 380;
  rD.x = 560; rD.y = 380;

  /* 线0：电池 + 竖着下来再拐进电阻B（这条竖段会被线1 跨过去） */
  S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(rB.id, 0) });
  const w0 = S.P.wires[0];
  const ab0 = A.wireAB(w0);
  A.wireInsertPoint(w0, 0, ab0.a.x, ab0.a.y + 230);

  /* 线1：下方两只电阻横向走一条，y=200 处横穿线0 竖段（不连接，画半圆跨过去） */
  S.P.wires.push({ a: A.key(rC.id, 0), b: A.key(rD.id, 0) });
  const w1 = S.P.wires[1];
  const ab1 = A.wireAB(w1);
  A.wireInsertPoint(w1, 0, ab1.a.x, 200);
  A.wireInsertPoint(w1, 1, ab1.b.x, 200);

  /* 线2：电阻B 另一脚回电源负极 —— 手工画好后锁定走向 */
  S.P.wires.push({ a: A.key(rB.id, 1), b: A.key(bat.id, 1) });
  const w2 = S.P.wires[2];
  const ab2 = A.wireAB(w2);
  A.wireInsertPoint(w2, 0, ab2.a.x - 40, ab2.a.y + 60);
  A.wireInsertPoint(w2, 1, ab2.a.x - 40, ab2.b.y + 36);

  S.P.wires.forEach(w => { w.corner = 12; });
  A.wireLock(w2, true);                        /* 锁定线2 的走向 */

  S.P.selWire = 2;
  S.P.sel = null;
  S.P.mode = 'real';
  S.P.showCurrent = true;
  S.P.res = A.solveCircuit();
  A.renderPhy();
  const chs = S.P.wires.map(w => A.wireAnchors(w));
  const hopN = S.P.wires.reduce((s, w, k) => s + A.wireHopList(k, chs).length, 0);
  if (hopN) { const hp = A.wireHopList(0, chs)[0]; A.setPhyView(1.35, hp.x + 40, hp.y + 30); }
  A.renderPhy();
  A.renderPhyInspector();
  document.getElementById('doc-title').textContent = '跨线跳弧 · 锁定走向';
  const st = document.getElementById('phy-status');
  if (st) st.textContent = '交叉不连接处鼓半圆跨过（只在小序号线鼓包，同电位不画） · 线3 走向已锁定 · 跳弧 ' + hopN + ' 处 · 干路 ' + (S.P.res.battI || 0).toFixed(3) + ' A';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_a.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_a.html 已生成');
