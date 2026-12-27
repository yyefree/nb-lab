/* mkshot110.mjs — 截图：金属活动性顺序（铁/铜/银）+ 新物料绘制 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(260);
  const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('金属活动性顺序') === 0);
  A.expStart('chem', i1);
  await sleep(7000);
  S.C.sel = null; A.renderChem(); A.renderInspector();
  await sleep(500);
  window.__shotReady = true;
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_110.html', page);
console.log('ok');
