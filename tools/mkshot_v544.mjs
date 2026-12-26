/* mkshot_v544 — 截图：燃烧匙里硫粉在空气中燃烧（淡蓝色火焰） */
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
  A.expStart('chem', NB.catalog.chem.findIndex(e => e.name === '硫粉在空气中燃烧'));
  await sleep(600);
  const sp = S.C.items.find(v => v.kind === 'spoon');
  if (sp) {
    S.C.sel = sp.id;
    A.igniteAir(sp);
    A.renderChem(); A.renderInspector();
  }
  await sleep(1600);
  if (sp) { S.C.sel = sp.id; A.renderChem(); A.renderInspector(); }
  await sleep(300);
  document.getElementById('doc-title').textContent = '硫粉在空气中燃烧';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v544.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v544.html 已生成');
