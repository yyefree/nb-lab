/* mkshot_v547 — 截图：玻璃棒搅拌（饱和食盐溶液）与石灰水变浑浊 */
import fs from 'fs';
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const mk = (file, mode) => {
  const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(300);
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(220);
  const mode = '${mode}';
  if (mode === 'stir') {
    A.expStart('chem', NB.catalog.chem.findIndex(e => e.name === '用玻璃棒搅拌加快溶解'));
    await sleep(700);
    const rod = S.C.items.find(v => v.kind === 'rod');
    const bk = S.C.items.find(v => v.kind === 'beaker');
    if (rod) { rod.host = bk.id; S.C.sel = rod.id; A.renderChem(); A.renderInspector(); }
    await sleep(260);
    const b = document.querySelector('#chem-inspector button[data-act="stir"]');
    if (b) b.click();
    await sleep(320);
    if (rod) { S.C.sel = rod.id; A.renderInspector(); }
    document.getElementById('doc-title').textContent = '用玻璃棒搅拌加快溶解';
  } else {
    A.expStart('chem', NB.catalog.chem.findIndex(e => e.name === '二氧化碳使澄清石灰水变浑浊'));
    await sleep(1500);
    /* 刚通入一两拍、石灰水正在变浑浊的时刻抓图 */
    const tb = S.C.items.find(v => v.kind === 'tube');
    if (tb) { S.C.sel = tb.id; A.renderChem(); A.renderInspector(); }
    await sleep(150);
    document.getElementById('doc-title').textContent = '二氧化碳使澄清石灰水变浑浊';
  }
}, 700);
</script>
`;
  fs.writeFileSync(file, html.replace('</body>', inject + '</body>'));
  console.log(file + ' 已生成');
};
mk('_shot_v547a.html', 'stir');
mk('_shot_v547b.html', 'lime');
