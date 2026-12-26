/* mkshot3d — 3D 实物视图 / 真人操作动画 截图页
   node tools/mkshot3d.mjs scene | hand | slider */
import fs from 'fs';
const mode = process.argv[2] || 'scene';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const body = mode === 'hand'
  ? `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const A = window.NB.api, P = window.NB.state.P;
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(300);
  A.preset('series', true);
  await sleep(400);
  A.phy3d.on(true);
  A.phy3d.orbit(-0.34, 0.02); A.phy3d.zoom(0.82);
  await sleep(400);
  const sw = P.parts.find(p => p.type === 'switch');
  A.phy3d.pose(sw.id, 1.02, 0.42);   /* 摆出"手指正按下开关"的定格姿态 */
  A.setStatus2('真人操作动画：手伸向开关 → 按下合闸（动画中间帧就是这个姿势）', true);
  await sleep(700);
}, 600);
</script>`
  : mode === 'slider'
    ? `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const A = window.NB.api, P = window.NB.state.P;
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(300);
  A.preset('series', true);
  await sleep(300);
  const rh = P.parts.find(p => p.type === 'rheostat') || A.addPart('rheostat', 250, 336);
  A.solveCircuit(); A.renderPhy();
  await sleep(300);
  A.phy3d.on(true);
  A.phy3d.orbit(0.25, 0.03); A.phy3d.zoom(0.8);
  await sleep(350);
  A.phy3d.pose(rh.id, 1.0, 0.5);
  A.setStatus2('真人操作动画：手伸到滑动变阻器上推滑片（滑片位置决定接入阻值）', true);
  await sleep(700);
}, 600);
</script>`
    : `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const A = window.NB.api, P = window.NB.state.P;
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(300);
  A.preset('series', true);
  await sleep(400);
  A.phy3d.on(true);
  await sleep(500);
}, 600);
</script>`;
html = html.replace('</body>', body + '</body>');
fs.writeFileSync('_shot3d_' + mode + '.html', html);
console.log('_shot3d_' + mode + '.html 已生成');
