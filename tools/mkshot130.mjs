/* mkshot130.mjs — v5.76 截图一：伏安法取 5 组数据后的 U–I 拟合面板（R = 斜率 ≈ 10 Ω） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const A = NB.api, P = NB.state.P;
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
  P.sel = null;
  A.renderPhy(); A.renderPhyInspector(); A.dtRender();
  document.getElementById('phy-dtable').classList.add('on');
  await sleep(1800);
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_130.html', page);
console.log('ok');
