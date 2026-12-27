/* mkshot104.mjs — 截图：模板「测定空气中氧气的含量」加载后 + 红磷点燃的白烟状态 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(250);
  const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('测定空气中氧气') === 0);
  A.expStart('chem', i1);
  await sleep(1200);
  const sp = S.C.items.find(v => v.kind === 'spoon');
  A.igniteAir(sp);
  await sleep(900);
  A.renderChem();
  window.__shotReady = true;
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_103.html', page);
console.log('ok');
