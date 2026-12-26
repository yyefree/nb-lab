/* mkshot_v524 — 出验收截图：一条被器材挡住的路由，自动避障后绕过它
   基于 dist 单文件注入 */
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
  const rs = A.addPart('rheostat');       /* 只当障碍，不接线（个头高，绕行看得出来） */
  const rh = A.addPart('resistor');
  bat.x = 36; bat.y = 70;
  bulb.x = 366; bulb.y = 66;
  rs.x = 190; rs.y = 44;                  /* 正好挡在电源与灯泡之间 */
  rh.x = 250; rh.y = 330;
  S.P.wires.push({ a: bat.id + ':0', b: bulb.id + ':1' });   /* 这条被挡住 → 自动避障 */
  const wMain = S.P.wires[0];
  S.P.wires.push({ a: bat.id + ':1', b: bulb.id + ':0' });   /* 下面这条直连，构成回路 */
  S.P.selWire = 0;
  S.P.sel = null;
  S.P.mode = 'real';
  const n = A.wireAutoRoute(wMain);
  S.P.res = A.solveCircuit();
  A.renderPhy();
  A.renderPhyInspector();
  document.getElementById('doc-title').textContent = '导线自动避障 · ' + n + ' 折点';
  const st = document.getElementById('phy-status');
  if (st) st.textContent = '导线已绕过中间的器材（正交走向，' + n + ' 个折点）';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_a.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_a.html 已生成');
