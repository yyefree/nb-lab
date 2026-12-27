/* mkshot131.mjs — v5.76 截图二：点「填入画布表格」后，5 组数据落到画布表格里 */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const A = NB.api, P = NB.state.P, TB = NB.state.TB;
  const i = NB.catalog.phy.findIndex(d => d.name.indexOf('伏安法测未知电阻') === 0);
  A.expStart('phy', i);
  await sleep(1300);
  const sw = P.parts.find(p => p.type === 'switch');
  const rhe = P.parts.find(p => p.type === 'rheostat');
  const rx = P.parts.find(p => p.type === 'resistor');
  rhe.props.ratio = 1;
  sw.props.closed = true;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900);
  for (const ratio of [1, 0.8, 0.6, 0.4, 0.2]) {
    rhe.props.ratio = ratio;
    P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    P.sel = rx.id;
    A.dtRecord();
    await sleep(850);
  }
  rhe.props.ratio = 0.3;
  P.res = A.solveCircuit();
  TB.tables = [];
  document.getElementById('dt-filltable').click();
  await sleep(400);
  const t = TB.tables[0];
  if (t) { t.x = 350; t.y = 400; t.rev++; }
  P.sel = null;
  A.renderPhy(); A.renderPhyInspector();
  A.syncTbLayer();
  document.getElementById('phy-dtable').classList.remove('on');
  await sleep(1800);
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_131.html', page);
console.log('ok');
