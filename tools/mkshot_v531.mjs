/* mkshot_v531 — 出验收截图：跳弧弧向 ↻ / ↺ 对比（同一处交叉，弧翻到另一侧） */
import fs from 'fs';
const mk = (side, on, out, status) => {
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
  S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(res1.id, 0) });
  S.P.wires.push({ a: A.key(res2.id, 0), b: A.key(amp.id, 0) });
  const w0 = S.P.wires[0], w1 = S.P.wires[1];
  A.wireInsertPoint(w0, 0, 55, 250);
  A.wireInsertPoint(w0, 1, 420, 250);
  A.wireInsertPoint(w1, 0, 330, 430);
  A.wireInsertPoint(w1, 1, 330, 80);
  w0.corner = 8; w1.corner = 8;
  w0.hopR = 14;
  if (${side} === 0) w0.hopSide = 0;
  A.renderPhy();
  S.P.selWire = 0; S.P.selPt = null; S.P.sel = null;
  S.P.mode = 'real'; S.P.showCurrent = false;
  A.setPhyView(2.3, 300, 250);
  A.renderPhy();
  A.renderPhyInspector();
  document.getElementById('doc-title').textContent = '跳弧弧向 · ${side ? '顺时针 ↻' : '逆时针 ↺'}';
  const st = document.getElementById('phy-status');
  if (st) st.textContent = '${status}';
}, 700);
</script>
`;
  const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
  fs.writeFileSync(out, html.replace('</body>', inject + '</body>'));
  console.log(out + ' 已生成');
};
mk(1, 1, '_shot_a.html', '弧向 ↻（默认）：弧朝前进方向的右侧鼓，半径 R14');
mk(0, 2, '_shot_b.html', '弧向 ↺：同一条线、同一个交叉，弧翻到另一侧鼓，半径仍是 R14');
