/* mkshot_v526 — 出验收截图：折线圆角（R16）+ 多级 T 接（一级支线上再引二级支线） */
import fs from 'fs';
const inject = `
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(120);
  S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
  const bat = A.addPart('battery');
  const bulb = A.addPart('bulb');
  const ra = A.addPart('resistor');
  const rb = A.addPart('resistor');
  bat.x = 40; bat.y = 60;
  bulb.x = 430; bulb.y = 60;
  ra.x = 130; ra.y = 320;
  rb.x = 380; rb.y = 330;

  /* 主线：电池 + → 灯泡左（横直线） */
  S.P.wires.push({ a: bat.id + ':0', b: bulb.id + ':0' });
  const host = S.P.wires[0];
  const ab = A.wireAB(host);

  /* 一级支线：从主线 30% 处下来，先竖直再拐进电阻 A（有直角可看圆角） */
  const pA = A.wireBranchAt(0, { x: ab.a.x + (ab.b.x - ab.a.x) * 0.3, y: ab.a.y });
  S.P.wires.push({ a: A.jMake(pA.wi, pA.pi), b: ra.id + ':0' });
  const w1 = S.P.wires[1];
  const ab1 = A.wireAB(w1);
  A.wireInsertPoint(w1, 0, ab1.a.x, ab1.b.y);

  /* 二级支线：从一级支线的中段再引出去（多级 T 接） */
  const ch1 = A.wireAnchors(w1);
  const midY = ch1[1] ? ch1[1].y : (ch1[0].y + ch1[2].y) / 2;
  const pB = A.wireBranchAt(1, { x: ch1[1].x, y: midY });
  S.P.wires.push({ a: A.jMake(1, pB.pi), b: rb.id + ':0' });
  const w2 = S.P.wires[2];
  const ab2 = A.wireAB(w2);
  A.wireInsertPoint(w2, 0, (ab2.a.x + ab2.b.x) / 2, ab2.a.y);

  /* 回电源负极 */
  S.P.wires.push({ a: ra.id + ':1', b: bat.id + ':1' });
  S.P.wires.push({ a: rb.id + ':1', b: bat.id + ':1' });
  S.P.wires.push({ a: bulb.id + ':1', b: bat.id + ':1' });

  S.P.wires.forEach(w => { w.corner = 16; });
  S.P.selWire = 2;          /* 选二级支线：属性卡显示「拐角 · 圆角 R16」 */
  S.P.sel = null;
  S.P.mode = 'real';
  S.P.showCurrent = true;
  S.P.res = A.solveCircuit();
  A.renderPhy();
  A.renderPhyInspector();
  document.getElementById('doc-title').textContent = '圆角折线 · 多级 T 接';
  const st = document.getElementById('phy-status');
  if (st) st.textContent = '拐角圆角化 R16 · 支线上再引支线（三级 T 接同电位） · 干路 ' + (S.P.res.battI || 0).toFixed(3) + ' A';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_a.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_a.html 已生成');
