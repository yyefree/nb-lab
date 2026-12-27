/* mkshot116.mjs — 截图：二氧化碳与水（石蕊变红，右侧为加热前状态） */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(260);
  const i = NB.catalog.chem.findIndex(e => e.name.indexOf('二氧化碳与水') === 0);
  A.expStart('chem', i);
  await sleep(7000);
  window.__shotReady = true;
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_116.html', page);
console.log('ok');
