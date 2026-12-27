/* mkshot123.mjs — v5.72 复分解三现象截图（三只烧杯：蓝沉淀 / 白沉淀 / 气泡） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(500);
  const A = NB.api;
  const d = NB.catalog.chem.find(x => x.name === '复分解反应的条件：沉淀、气体、水');
  NB.state.C.items = []; NB.state.C.log = [];
  d.build();
  const bk = NB.state.C.items.filter(v => v.kind === 'beaker');
  A.addReagent(bk[0], 'naoh');
  A.addReagent(bk[1], 'na2so4');
  A.addReagent(bk[2], 'hcl');
  A.renderChem();
  await sleep(2600);
  A.renderChem();
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_123.html', page);
console.log('ok');
