/* mkshot118.mjs — v5.69 截图：一氧化碳还原氧化铁（红棕色→黑色，石灰水浑浊） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(300);
  const i = NB.catalog.chem.findIndex(e => e.name.indexOf('一氧化碳还原氧化铁') === 0);
  NB.api.expStart('chem', i);
  await sleep(9000);
  /* 把酒精灯移到试管右侧偏下，别挡住黑色铁粉 */
  const lamp = NB.state.C.items.find(v => v.kind === 'lamp');
  if (lamp) { lamp.x = 330; lamp.y = 402; }
  NB.api.renderChem();
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_118.html', page);
console.log('ok');
