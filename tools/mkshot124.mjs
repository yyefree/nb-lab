/* mkshot124.mjs — v5.73 溶解度曲线面板截图（资料 → 溶解度曲线，40 ℃） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const A = NB.api;
  document.getElementById('kb-modal').classList.add('on');
  A.kbShow('curve');
  await sleep(200);
  A.suSetTemp(40);
  await sleep(900);
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_124.html', page);
console.log('ok');
