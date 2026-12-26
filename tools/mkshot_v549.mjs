/* mkshot_v549 — 截图：粗盐提纯全流程（过滤后的滤液倒入蒸发皿、酒精灯就位加热） */
import fs from 'fs';
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const btn = a => document.querySelector('#chem-inspector button[data-act="' + a + '"]');
  await sleep(300);
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(220);
  A.expStart('chem', NB.catalog.chem.findIndex(e => e.name === '粗盐提纯：溶解 · 过滤 · 蒸发结晶'));
  await sleep(820);
  const rod = S.C.items.find(v => v.kind === 'rod');
  const fn = S.C.items.find(v => v.kind === 'funnel');
  const d = S.C.items.find(v => v.kind === 'dish');
  const bks = S.C.items.filter(v => v.kind === 'beaker');
  /* 1 搅拌 */
  if (rod) { rod.host = bks[0].id; S.C.sel = rod.id; A.renderChem(); A.renderInspector(); }
  await sleep(200);
  const bs = btn('stir'); if (bs) bs.click();
  await sleep(700);
  rod.host = null;
  /* 2 垫滤纸 + 过滤 */
  S.C.sel = fn.id; A.renderChem(); A.renderInspector();
  await sleep(160);
  const bp = btn('paper'); if (bp) bp.click();
  await sleep(400);
  const bf = btn('filter'); if (bf) bf.click();
  await sleep(600);
  /* 3 滤液倒入蒸发皿 */
  A.pourInto(bks[1], d);
  await sleep(400);
  /* 4 酒精灯就位加热 */
  S.C.sel = d.id; A.renderChem(); A.renderInspector();
  await sleep(200);
  const bl = btn('lamp'); if (bl) bl.click();
  await sleep(13500);
  /* 选中蒸发皿看属性卡 */
  S.C.sel = d.id; A.renderChem(); A.renderInspector();
  await sleep(260);
  const setT = () => document.getElementById('doc-title').textContent = '粗盐提纯：溶解 · 过滤 · 蒸发结晶';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v549.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v549.html 已生成');
