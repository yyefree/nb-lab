/* mkshot135.mjs — v5.78 截图一：两挡加热（高温挡 S₂ 闭合，电流 0.59 A，两组数据） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const A = NB.api, P = NB.state.P, DT = NB.state.DT;
  const i = NB.catalog.phy.findIndex(d => d.name.indexOf('两挡加热') === 0);
  A.expStart('phy', i);
  await sleep(1200);
  const ss = P.parts.filter(p => p.type === 'switch');
  const r1 = P.parts.filter(p => p.type === 'resistor')[0];
  ss[0].props.closed = false; ss[1].props.closed = false;
  P.res = A.solveCircuit(); A.renderPhy(); await sleep(300);
  ss[0].props.closed = true;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(700);
  P.sel = r1.id; A.dtRecord(); await sleep(400);
  ss[1].props.closed = true;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(700);
  P.sel = r1.id; A.dtRecord(); await sleep(400);
  P.sel = null;
  A.renderPhy(); A.renderPhyInspector();
  document.getElementById('phy-dtable').classList.add('on');
  /* 点开一次「资料 → 电路计算」再关掉，让最后一步（第 6 步）结算满分 */
  document.getElementById('chem-kb').click();
  await sleep(300);
  document.querySelector('#kb-tabs button[data-tab="gear"]').click();
  await sleep(900);
  document.getElementById('kb-close').click();
  await sleep(4200);
})();
`;
fs.writeFileSync('_shot_135.html', dist.replace('</body>', `<script>${js}</script>\n</body>`));
console.log('ok');
