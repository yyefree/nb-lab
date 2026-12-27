/* mkshot135.mjs — v5.77 截图二：灯泡点亮后电流下降（属性卡导体温升 · 6/6 100 分） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const A = NB.api, P = NB.state.P, DT = NB.state.DT;
  const i = NB.catalog.phy.findIndex(d => d.name.indexOf('小灯泡和定值电阻') === 0);
  A.expStart('phy', i);
  await sleep(1200);
  const b = P.parts.find(p => p.type === 'bulbt');
  const sw = P.parts.find(p => p.type === 'switch');
  const rhe = P.parts.find(p => p.type === 'rheostat');
  b.props.heatT = 0; rhe.props.ratio = 1;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(500);
  sw.props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900);
  rhe.props.ratio = 0.45;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(5000);
  P.res = A.solveCircuit(); P.sel = b.id; A.dtRecord();
  await sleep(600);
  b.props.heatT = 30; P.res = A.solveCircuit();
  P.sel = b.id;
  A.renderPhy(); A.renderPhyInspector();
  document.getElementById('phy-dtable').classList.remove('on');
  await sleep(2200);
})();
`;
fs.writeFileSync('_shot_135.html', dist.replace('</body>', `<script>${js}</script>\n</body>`));
console.log('ok');
