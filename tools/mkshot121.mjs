/* mkshot120.mjs — v5.71 除锈模板截图（载入模板 → 反应 → 烧杯黄色溶液） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(500);
  const chem = NB.catalog.chem;
  const d = chem.find(x => x.name === '铁钉与稀盐酸：冒气泡，溶液变浅绿色');
  NB.state.C.items = [];
  d.build();
  NB.api.renderChem();
  await sleep(2600);
  NB.api.renderChem();
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_121.html', page);
console.log('ok');
