/* mkshot125.mjs — v5.73 降温结晶截图：真实加热到近沸 → 撤火冷却 → 晶体析出 */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(500);
  const A = NB.api;
  const d = NB.catalog.chem.find(x => x.name === '降温结晶：热溶冷析，提纯硝酸钾');
  NB.state.C.items = []; NB.state.C.log = [];
  d.build();
  const bk = NB.state.C.items.find(v => v.kind === 'beaker');
  /* 等它加热：温度升到 92 ℃ 以上，20 g 硝酸钾全部溶解 */
  for (let i = 0; i < 60 && bk.temp < 92; i++) await sleep(800);
  /* 撤掉酒精灯，让溶液自然冷却 */
  NB.state.C.items = NB.state.C.items.filter(x => x.kind !== 'lamp');
  bk.heating = false;
  for (let i = 0; i < 70 && (bk.cryst || 0) < 0.5; i++) await sleep(800);
  await sleep(1200);
  NB.state.C.sel = bk.id;
  const lw = document.getElementById('chem-logwrap');
  if (lw) lw.classList.remove('collapsed');
  A.renderLog(); A.renderInspector(); A.renderChem();
  await sleep(900);
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_125.html', page);
console.log('ok');
