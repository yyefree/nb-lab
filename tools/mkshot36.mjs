/* mkshot36 — v5.9：rot 旋转+缩放 / route 导线换走向 / sym 符号视图 */
import fs from 'fs';

const mode = process.argv[2] || 'rot';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const PHY = `document.querySelector('.tab[data-view="phy"]').click(); await sleep(400);`;

const body = mode === 'rot' ? `
  ${PHY}
  A.preset('series'); await sleep(500);
  const bulb = P.parts.find(p => p.type === 'bulb');
  const rheo = P.parts.find(p => p.type === 'rheostat');
  const am = P.parts.find(p => p.type === 'ammeter');
  bulb.rot = 90; bulb.scale = 1.2;
  rheo.rot = 180;
  am.scale = 1.15;
  P.sel = bulb.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1200);
  A.setStatus2('器材可旋转（90° 步进）与等比缩放：接线柱跟着转、导线自动重连，电流不变（0.142 A）。选中后按 R 旋转、+ / − 缩放', true);
  await sleep(900);`
  : mode === 'route' ? `
  ${PHY}
  A.preset('parallel'); await sleep(500);
  P.wires[2].route = 1;
  P.wires[4].route = 2;
  P.wires[6] && (P.wires[6].route = 3);
  P.sel = null; P.selWire = 3;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1400);
  A.setStatus2('导线可换四种走向：顺滑弯线 / 向上绕行 / 向下绕行 / 正交折线。选中导线按 W 循环切换，交叉太多时不再糊成一团', true);
  await sleep(900);`
  : `
  ${PHY}
  document.getElementById('phy-mode').click();
  A.preset('series'); await sleep(500);
  const bulb = P.parts.find(p => p.type === 'bulb');
  bulb.rot = 90;
  P.wires[0].route = 3;
  P.wires[2].route = 1;
  P.sel = bulb.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1300);
  A.setStatus2('电路图（符号）视图同样支持旋转与四向走线，可直接导出成规范电路图 PNG', true);
  await sleep(900);`;

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const A = window.NB.api, P = window.NB.state.P;
    ${body}
  } catch (e) {
    const pre = document.createElement('pre'); pre.id = 'ERR'; pre.textContent = String(e.stack || e);
    document.body.appendChild(pre);
  }
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot36.html', html);
console.log('_shot36.html →', mode);
