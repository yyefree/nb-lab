/* mkshot129.mjs — v5.75 截图二：饱和溶液实物 + 属性卡「饱和度」行（关掉资料面板） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const A = NB.api;
  const chem = NB.catalog.chem;
  const i = chem.findIndex(d => d.name.indexOf('饱和还是不饱和') === 0);
  A.expStart('chem', i);
  await sleep(1500);
  const t0 = Date.now();
  while (NB.state.EXP.step < 3 && Date.now() - t0 < 12000) await sleep(300);
  const b = NB.state.C.items.find(v => v.kind === 'beaker');
  if (b) { A.addReagent(b, 'nacl', 5); A.renderChem(); }
  await sleep(4200);
  const m = document.getElementById('kb-modal');
  if (m) m.classList.remove('on');
  await sleep(900);
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_129.html', page);
console.log('ok');
