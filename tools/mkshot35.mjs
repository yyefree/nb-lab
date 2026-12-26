/* mkshot35 — v5.8：spdt 双掷开关切换 / cell 电池组 6 节 / exp 模板18 满分 */
import fs from 'fs';

const mode = process.argv[2] || 'spdt';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const PHY = `document.querySelector('.tab[data-view="phy"]').click(); await sleep(400);`;

const body = mode === 'spdt' ? `
  ${PHY}
  A.preset('spdt'); await sleep(500);
  const sd = P.parts.find(p => p.type === 'spdt');
  sd.props.pos = 1;
  P.sel = sd.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1400);
  A.setStatus2('双掷开关扳向第 2 掷：公共端接通 20 Ω 支路（电流 0.15 A），10 Ω 支路彻底断开——同一时刻只有一条支路有电流', true);
  await sleep(1000);`
  : mode === 'cell' ? `
  ${PHY}
  A.preset('cell'); await sleep(500);
  const bt = P.parts.find(p => p.type === 'battery2');
  bt.props.cells = 6; bt.props.voltage = 9; bt.props.r = 1.8;
  P.sel = bt.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1400);
  A.setStatus2('电池组改成 6 节：电动势 9.0 V、内阻 1.8 Ω，电流只有 0.76 A（不是 3 节时的两倍），路端电压被内阻吃掉 1.4 V', true);
  await sleep(1000);`
  : `
  ${PHY}
  A.expStart('phy', 17); await sleep(700);
  const sd = P.parts.find(p => p.type === 'spdt');
  sd.props.pos = 0; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1000);
  sd.props.pos = 1; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1800);
  sd.props.pos = 0; P.res = A.solveCircuit(); A.renderPhy();
  P.sel = sd.id; A.renderPhyInspector();
  await sleep(1600);
  A.setStatus2('双掷开关五步走完：第 1 掷 0.30 A → 扳向第 2 掷 0.15 A（第 1 路归零） → 扳回 0.30 A，同一时刻只有一条支路接通，5/5 步、100 分', true);
  await sleep(1200);`;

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
fs.writeFileSync('_shot35.html', html);
console.log('_shot35.html →', mode);
