/* mkshot_v541 — 截图：硫粉在氧气中燃烧（蓝紫火焰）+ 带火星木条检验氧气（复燃） */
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
  /* 左：硫粉在氧气中燃烧（蓝紫火焰） */
  const t = A.addItem('tube');
  A.addReagent(t, 'sulfur', 1); A.addReagent(t, 'o2');
  t.x = 180; t.y = 180;
  A.lampPlace(t.id);
  A.renderChem();
  /* 右：集气瓶通氧气 + 插入带火星木条 */
  const j = A.addItem('gasjar');
  A.addReagent(j, 'o2');
  j.x = 400; j.y = 220;
  A.renderChem();
  S.C.sel = j.id; A.renderInspector();
  await sleep(200);
  const b = document.querySelector('[data-act="smstick"]');
  if (b) b.click();
  await sleep(900);
  document.getElementById('doc-title').textContent = '燃烧分色 · 木条检验氧气';
}, 700);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('_shot_v541.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v541.html 已生成');
