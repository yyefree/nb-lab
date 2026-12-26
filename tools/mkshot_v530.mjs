/* mkshot_v530 — 出验收截图：两个交叉分别指定鼓包方 + 跳弧半径 R12 + 自定义圆角输入框 */
import fs from 'fs';
const inject = `
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(140);
  S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
  S.P.hopFlip = null;
  const bat = A.addPart('battery'), res = A.addPart('resistor');
  const r2 = A.addPart('resistor'), amp = A.addPart('ammeter');
  bat.x = 30; bat.y = 455; res.x = 400; res.y = 455;
  r2.x = 30; r2.y = 40; amp.x = 430; amp.y = 40;

  /* #1：U 形（左腿 x≈180、右腿 x≈430），#2：横线 y≈300：两处交叉 */
  S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(res.id, 0) });
  S.P.wires.push({ a: A.key(r2.id, 0), b: A.key(amp.id, 0) });
  const w0 = S.P.wires[0], w1 = S.P.wires[1];
  A.wireInsertPoint(w0, 0, 180, 200);
  A.wireInsertPoint(w0, 1, 430, 200);
  A.wireInsertPoint(w1, 0, 120, 330);
  A.wireInsertPoint(w1, 1, 560, 330);
  w0.corner = 8; w1.corner = 8;

  /* 第 1 个交叉翻给 #2 鼓（单点），第 2 个交叉仍由 #1 鼓：一条线上两种状态都看得到 */
  A.wireHopToggle(0, 1, 0);
  w0.hopR = 12;
  A.renderPhy();

  S.P.selWire = 0; S.P.selPt = null; S.P.sel = null;
  S.P.mode = 'real'; S.P.showCurrent = false;
  A.setPhyView(1.15, 300, 270);
  A.renderPhy();
  A.renderPhyInspector();
  document.getElementById('doc-title').textContent = '单点指定鼓包 · 自定义半径';
  const st = document.getElementById('phy-status');
  if (st) st.textContent = '同一条线上两个交叉分别指定：#1 左边由导线 #2 鼓（大弧 R12），右边仍由 #1 自己鼓；圆角与跳弧半径都能填任意数值';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_a.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_a.html 已生成');
