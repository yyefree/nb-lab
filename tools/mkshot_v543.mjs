/* mkshot_v543 — 截图：蒸发食盐水（蒸发皿在酒精灯上，水分蒸干后白色食盐晶体析出） */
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
  A.expStart('chem', NB.catalog.chem.findIndex(e => e.name === '蒸发食盐水得到食盐晶体'));
  await sleep(300);
  const d = S.C.items.find(v => v.kind === 'dish');
  if (d) { S.C.sel = d.id; A.lampPlace(d.id); A.renderChem(); A.renderInspector(); }
  /* 等蒸发到干（约 6 拍），再让画面稳定 */
  await sleep(9000);
  if (d) { S.C.sel = d.id; A.renderChem(); A.renderInspector(); }
  await sleep(400);
  document.getElementById('doc-title').textContent = '蒸发结晶';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v543.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v543.html 已生成');
