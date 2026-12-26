/* mkshot_v540 — 截图：化学条件反应（镁条在氧气中燃烧：火苗 + 属性卡「🔥 燃烧中」） */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(300);
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(200);
  A.expStart('chem', NB.catalog.chem.findIndex(e => e.name === '镁条在氧气中燃烧'));
  await sleep(2200);
  /* 让试管靠左一点，右侧留出属性卡空间；选中试管显示属性卡 */
  const t = S.C.items.find(v => v.kind === 'tube');
  if (t) { t.x = 250; t.y = 200; A.lampPlace(t.id); S.C.sel = t.id; }
  A.renderChem(); A.renderInspector();
  await sleep(1500);
  document.getElementById('doc-title').textContent = '化学条件反应';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v540.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v540.html 已生成');
