/* mkshot_v546 — 截图：向上排空气法收集二氧化碳（导管伸到瓶底 + 玻璃片） */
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
  A.expStart('chem', NB.catalog.chem.findIndex(e => e.name === '向上排空气法收集二氧化碳'));
  await sleep(600);
  const j = S.C.items.find(v => v.kind === 'gasjar');
  A.renderChem();
  await sleep(8600);          /* 集满 */
  if (j) { S.C.sel = j.id; A.renderInspector();
    const b = document.querySelector('#chem-inspector button[data-act="cover"]'); if (b) b.click(); }
  await sleep(900);
  if (j) { S.C.sel = j.id; A.renderChem(); A.renderInspector(); }
  await sleep(300);
  document.getElementById('doc-title').textContent = '向上排空气法收集二氧化碳';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v546.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v546.html 已生成');
