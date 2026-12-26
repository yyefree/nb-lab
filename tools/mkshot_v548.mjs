/* mkshot_v548 — 截图：粗盐提纯（漏斗垫滤纸、过滤后泥沙留在纸上、滤液清澈） */
import fs from 'fs';
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(300);
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(220);
  A.expStart('chem', NB.catalog.chem.findIndex(e => e.name === '粗盐提纯：溶解与过滤'));
  await sleep(820);
  const rod = S.C.items.find(v => v.kind === 'rod');
  const fn = S.C.items.find(v => v.kind === 'funnel');
  /* 玻璃棒插入烧杯搅拌 */
  if (rod) { rod.host = S.C.items.find(v => v.kind === 'beaker').id; S.C.sel = rod.id; A.renderChem(); A.renderInspector(); }
  await sleep(220);
  const bs = document.querySelector('#chem-inspector button[data-act="stir"]'); if (bs) bs.click();
  await sleep(600);
  rod.host = null;
  /* 漏斗垫滤纸并过滤 */
  S.C.sel = fn.id; A.renderChem(); A.renderInspector();
  await sleep(160);
  const bp = document.querySelector('#chem-inspector button[data-act="paper"]'); if (bp) bp.click();
  await sleep(420);
  const bf = document.querySelector('#chem-inspector button[data-act="filter"]'); if (bf) bf.click();
  await sleep(520);
  /* 选中漏斗看属性卡 */
  S.C.sel = fn.id; A.renderChem(); A.renderInspector();
  await sleep(260);
  document.getElementById('doc-title').textContent = '粗盐提纯：溶解与过滤';
}, 700);
</script>
`;
fs.writeFileSync('_shot_v548.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v548.html 已生成');
