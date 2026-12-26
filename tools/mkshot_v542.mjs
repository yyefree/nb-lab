/* mkshot_v542 — 截图：pH 试纸测酸碱度（左烧杯稀盐酸 pH≈0 深红，右烧杯氢氧化钠 pH≈14 深紫） */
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
  A.expStart('chem', NB.catalog.chem.findIndex(e => e.name === '用 pH 试纸测定溶液的酸碱度'));
  await sleep(700);
  const items = S.C.items.filter(v => v.kind === 'beaker');
  items.forEach((v, i) => { v.x = 60 + i * 250; v.y = 120; });
  A.renderChem();
  for (const v of items) {
    S.C.sel = v.id; A.renderInspector();
    await sleep(120);
    const b = document.querySelector('[data-act="ph"]');
    if (b) b.click();
    await sleep(160);
  }
  if (items[0]) { S.C.sel = items[0].id; A.renderInspector(); }
  await sleep(600);
  document.getElementById('doc-title').textContent = 'pH 试纸测酸碱度';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v542.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v542.html 已生成');
