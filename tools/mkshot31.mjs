/* mkshot31 — v5.4 交流电压挡：acv10 并联读数 / acv250 指针偏小 / exp 模板14 满分 */
import fs from 'fs';

const mode = process.argv[2] || 'acv10';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const PHY = `document.querySelector('.tab[data-view="phy"]').click(); await sleep(400);`;
const body = mode === 'expand'
  ? `
  ${PHY}
  A.preset('ac');
  await sleep(500);
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  P.sel = mm.id;
  mm.props.acv = 250;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1400);
  A.setStatus2('换成 250 V~ 挡：读数还是 6.00 V，但指针只偏到 2.4%——量程选得过大，读数不易看准', true);
  await sleep(1200);`
  : mode === 'exp'
  ? `
  A.expStart('phy', 13);
  await sleep(500);
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  const sw = P.parts.find(p => p.type === 'switch');
  P.sel = mm.id;
  mm.props.mode = 'acv'; mm.props.acv = 10;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900); await sleep(900);
  sw.props.closed = true;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900); await sleep(900);
  await sleep(900);
  mm.props.acv = 250;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(2600);
  A.setStatus2('交流电压挡测出有效值 6.00 V，峰值 Uₘ = √2·U ≈ 8.49 V；5/5 步全部完成，100 分', true);
  await sleep(1400);`
  : `
  ${PHY}
  A.preset('ac');
  await sleep(500);
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  P.sel = mm.id;
  mm.props.mode = 'acv'; mm.props.acv = 10;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1400);
  A.setStatus2('交流电压挡并联在交流电源两端：读数是有效值 6.00 V，指针指在 60% 处（AC 10V 刻度）', true);
  await sleep(1200);`;

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const A = window.NB.api, P = window.NB.state.P, DT = window.NB.state.DT;
    ${body}
  } catch (e) {
    const pre = document.createElement('pre'); pre.id = 'ERR'; pre.textContent = String(e.stack || e);
    document.body.appendChild(pre);
  }
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot31.html', html);
console.log('_shot31.html →', mode);
