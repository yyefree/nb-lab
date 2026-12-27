/* mkshot_v558 — 截图：离子的检验（左试管 AgCl 白色沉淀不溶于硝酸，右试管碳酸银溶解冒气） */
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
  await sleep(500);
  S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = [];
  /* 左：氯化钠 + AgNO3 + 稀硝酸 → AgCl 不溶 */
  const t1 = A.addItem('tube'); t1.x = 150; t1.y = 468 - 128;
  A.addReagent(t1, 'naclaq'); A.addReagent(t1, 'agno3'); A.addReagent(t1, 'hno3');
  /* 中：硫酸钠 + BaCl2 + 稀硝酸 → BaSO4 不溶 */
  const t2 = A.addItem('tube'); t2.x = 235; t2.y = 468 - 128;
  A.addReagent(t2, 'na2so4'); A.addReagent(t2, 'bacl2'); A.addReagent(t2, 'hno3');
  /* 右：碳酸钠 + BaCl2 → BaCO3（稍后加硝酸会溶解冒气，这里留作对比，先加硝酸） */
  const t3 = A.addItem('tube'); t3.x = 320; t3.y = 468 - 128;
  A.addReagent(t3, 'na2co3'); A.addReagent(t3, 'bacl2'); A.addReagent(t3, 'hno3');
  A.renderChem();
  await sleep(400);
  S.C.sel = t1.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '离子的检验：AgCl / BaSO₄ 不溶于稀硝酸，BaCO₃ 一加就溶';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v558.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v558.html 已生成');
