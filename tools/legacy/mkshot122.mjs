/* mkshot122.mjs — v5.72 中和反应截图（载入模板 → 酚酞红 → 加酸褪色） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(500);
  const chem = NB.catalog.chem;
  const d = chem.find(x => x.name === '酸碱中和：酚酞由红变无色');
  NB.state.C.items = []; NB.state.C.log = [];
  d.build();
  NB.api.renderChem();
  await sleep(2500);
  NB.api.renderChem();
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_122.html', page);
console.log('ok');
