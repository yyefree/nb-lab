/* mkshot_v529 — 出验收截图：交叉处指定哪条线鼓包（默认小序号鼓 / 切到大序号鼓 对比） */
import fs from 'fs';
const mk = (flip, title, status, out) => {
  const inject = `
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(140);
  S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
  S.P.hopFlip = null;
  const bat = A.addPart('battery'), res1 = A.addPart('resistor');
  const res2 = A.addPart('resistor'), amp = A.addPart('ammeter');
  bat.x = 30; bat.y = 30; res1.x = 520; res1.y = 430;
  res2.x = 30; res2.y = 470; amp.x = 500; amp.y = 30;

  /* 线0：电池 → 电阻1，折成「左竖 + y=250 横」 */
  S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(res1.id, 0) });
  /* 线1：电阻2 → 电流表，折成「下横 + x=250 竖」：两线在 (250,250) 十字交叉 */
  S.P.wires.push({ a: A.key(res2.id, 0), b: A.key(amp.id, 0) });
  const w0 = S.P.wires[0], w1 = S.P.wires[1];
  A.wireInsertPoint(w0, 0, 55, 250);
  A.wireInsertPoint(w0, 1, 420, 250);
  A.wireInsertPoint(w1, 0, 330, 430);
  A.wireInsertPoint(w1, 1, 330, 80);
  w0.corner = 8; w1.corner = 8;

  if (${flip}) A.wireHopToggle(0, 1);      /* 改成序号大的那条（竖线）鼓包 */
  A.renderPhy();

  S.P.selWire = 0; S.P.selPt = null; S.P.sel = null;
  S.P.mode = 'real'; S.P.showCurrent = false;
  A.setPhyView(2.2, 320, 250);
  A.renderPhy();
  A.renderPhyInspector();
  document.getElementById('doc-title').textContent = '${title}';
  const st = document.getElementById('phy-status');
  if (st) st.textContent = '${status}';
}, 700);
</script>
`;
  const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
  fs.writeFileSync(out, html.replace('</body>', inject + '</body>'));
  console.log(out + ' 已生成');
};
mk(0, '交叉处鼓包 · 默认', '默认让序号小的那条（横线 #1）鼓包跨过交叉点；点交叉处的小半圆即可换成另一条', '_shot_a.html');
mk(1, '交叉处鼓包 · 已指定', '交叉处已指定由导线 #2（竖线）鼓包跨过；再点一下换回 #1，属性卡里也能直接切', '_shot_b.html');
