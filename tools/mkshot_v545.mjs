/* mkshot_v545 — 截图：排水法收集氧气（水槽 + 倒扣集气瓶，瓶内水面下降） */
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
  A.expStart('chem', NB.catalog.chem.findIndex(e => e.name === '排水法收集一瓶氧气'));
  await sleep(300);
  const j = S.C.items.find(v => v.kind === 'gasjar');
  A.renderChem();
  await sleep(5200);          /* 收集到约一半，瓶内水面明显 */
  if (j) { S.C.sel = j.id; A.renderChem(); A.renderInspector(); }
  await sleep(300);
  document.getElementById('doc-title').textContent = '排水法收集氧气';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v545.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v545.html 已生成');
