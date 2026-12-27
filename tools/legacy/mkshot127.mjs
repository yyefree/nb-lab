/* mkshot127.mjs — v5.74 截图二：加水稀释模板（20% → 加水 20 mL → 14.3%） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(500);
  const A = NB.api;
  const idx = NB.catalog.chem.findIndex(d => d.name.indexOf('加水稀释') === 0);
  A.expStart('chem', idx);
  const bk = () => NB.state.C.items.find(v => v.kind === 'beaker');
  for (let i = 0; i < 40 && NB.state.EXP.step < 2; i++) await sleep(300);
  let v = bk();
  if (v) { A.addReagent(v, 'h2o'); A.renderChem(); }
  for (let i = 0; i < 40 && NB.state.EXP.step < 4; i++) await sleep(300);
  await sleep(600);
  v = bk();
  NB.state.C.sel = v.id;
  const lw = document.getElementById('chem-logwrap');
  if (lw) lw.classList.remove('collapsed');
  A.renderLog(); A.renderInspector(); A.renderChem();
  await sleep(900);
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_127.html', page);
console.log('ok');
