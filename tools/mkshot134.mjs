/* mkshot134.mjs — v5.77 截图一：小灯泡 I–U 曲线（5 组数据 · R 递增 · 曲线判定 · 填表） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const A = NB.api, P = NB.state.P, DT = NB.state.DT, TB = NB.state.TB;
  const i = NB.catalog.phy.findIndex(d => d.name.indexOf('小灯泡的 I–U 图线') === 0);
  A.expStart('phy', i);
  await sleep(1200);
  const b = P.parts.find(p => p.type === 'bulbt');
  const sw = P.parts.find(p => p.type === 'switch');
  const rhe = P.parts.find(p => p.type === 'rheostat');
  b.props.heatT = 0; rhe.props.ratio = 1;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(400);
  sw.props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(700);
  for (const r of [1, 0.75, 0.6, 0.45, 0.35]) {
    rhe.props.ratio = r;
    P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await sleep(2400);
    P.res = A.solveCircuit(); P.sel = b.id; A.dtRecord();
    await sleep(220);
  }
  TB.tables = [];
  document.getElementById('dt-filltable').click();
  await sleep(400);
  const t = TB.tables[0];
  if (t) { t.x = 350; t.y = 400; t.rev++; }
  P.sel = null;
  A.renderPhy(); A.renderPhyInspector(); A.syncTbLayer();
  document.getElementById('phy-dtable').classList.add('on');
  await sleep(2200);
})();
`;
fs.writeFileSync('_shot_134.html', dist.replace('</body>', `<script>${js}</script>\n</body>`));
console.log('ok');
