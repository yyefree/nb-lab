/* mkshot_v525 — 出验收截图：主线中段 T 接引出一条支线，接点画实心圆，支线选中显示属性卡 */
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
  const rs = A.addPart('resistor');
  bat.x = 36; bat.y = 70;
  bulb.x = 366; bulb.y = 66;
  rs.x = 190; rs.y = 300;
  /* 主线：电池 + → 灯泡左（长导线，中间 T 接出去） */
  S.P.wires.push({ a: bat.id + ':0', b: bulb.id + ':0' });
  const host = S.P.wires[0];
  const ab = A.wireAB(host);
  const q = { x: ab.a.x + (ab.b.x - ab.a.x) * 0.55, y: ab.a.y + (ab.b.y - ab.a.y) * 0.55 };
  const br = A.wireBranchAt(0, q);
  const bk = A.jMake(br.wi, br.pi);
  S.P.wires.push({ a: bk, b: rs.id + ':0' });          /* 支线：主线中段 → 电阻 */
  S.P.wires.push({ a: rs.id + ':1', b: bat.id + ':1' }); /* 电阻 → 电池 −，构成通路 */
  S.P.wires.push({ a: bulb.id + ':1', b: bat.id + ':1' });
  S.P.selWire = 1;                                      /* 选中支线，属性卡显示「主线 #1 第 1 折点」 */
  S.P.sel = null;
  S.P.mode = 'real';
  S.P.showCurrent = true;
  S.P.res = A.solveCircuit();
  A.renderPhy();
  A.renderPhyInspector();
  document.getElementById('doc-title').textContent = '导线中段 T 接分支';
  const st = document.getElementById('phy-status');
  if (st) st.textContent = '已从导线中段引出支线（T 接点，与主线同电位） · 电流 ' + (A.wireCurrentOf(S.P.wires[1]) || 0).toFixed(3) + ' A';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_a.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_a.html 已生成');
