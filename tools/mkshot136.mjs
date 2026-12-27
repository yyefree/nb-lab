/* mkshot136.mjs — v5.78 截图二：并联分流（干路 0.88 A / 支路 0.59 A）+ 资料面板「电路计算」 */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const A = NB.api, P = NB.state.P, DT = NB.state.DT;
  const i = NB.catalog.phy.findIndex(d => d.name.indexOf('并联分流') === 0);
  A.expStart('phy', i);
  await sleep(1200);
  const sw = P.parts.find(p => p.type === 'switch');
  sw.props.closed = true;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(600);
  const r1 = P.parts.filter(p => p.type === 'resistor')[0];
  P.sel = r1.id; A.dtRecord(); await sleep(300);
  P.sel = null;
  A.renderPhy(); A.renderPhyInspector();
  document.getElementById('phy-dtable').classList.add('on');
  await sleep(600);
  /* 打开资料面板的「电路计算」标签页，展示串并联 / 两挡加热两张计算卡 */
  document.getElementById('chem-kb').click();
  await sleep(400);
  document.querySelector('#kb-tabs button[data-tab="gear"]').click();
  await sleep(1800);
})();
`;
fs.writeFileSync('_shot_136.html', dist.replace('</body>', `<script>${js}</script>\n</body>`));
console.log('ok');
