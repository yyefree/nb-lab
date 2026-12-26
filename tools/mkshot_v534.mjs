/* mkshot_v534 — 截图：3D 材质/高光/软阴影升级后的场景 */
import fs from 'fs';
const inject = `
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(320);
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(160);
  A.preset('series', true);
  await sleep(200);
  if (A.phy3d && A.phy3d.on) A.phy3d.on(true);
  await sleep(200);
  /* 开关合上，让小灯泡亮起来，金属/玻璃材质都有内容可看 */
  (S.P.parts || []).forEach(p => { if (p.type === 'switch') { p.props.closed = true; } });
  A.solveCircuit(); A.renderPhy();
  await sleep(600);
  document.getElementById('doc-title').textContent = '3D 材质 · 拉丝金属 · 软阴影';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v534.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v534.html 已生成');
