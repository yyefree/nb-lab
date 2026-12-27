/* mkshot115.mjs — 截图：木炭还原氧化铜（红色铜 + 石灰水变浑浊） */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(260);
  const i = NB.catalog.chem.findIndex(e => e.name.indexOf('木炭还原氧化铜') === 0);
  A.expStart('chem', i);
  await sleep(11000);
  /* 实验结束：先把酒精灯移开（撤导管再熄灯），好看清生成的红色铜 */
  const l = window.NB.state.C.items.find(x => x.kind === 'lamp');
  if (l) { l.x = 552; l.y = 380; A.renderChem(); }
  await sleep(600);
  window.__shotReady = true;
})();
function waitShot(){ window.__shotReady = true; }
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_115.html', page);
console.log('ok');
