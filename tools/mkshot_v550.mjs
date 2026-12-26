/* mkshot_v550 — 截图：量筒刻度 + 视线读数（仰视偏小 / 平视正确） */
import fs from 'fs';
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const btn = (a, e) => document.querySelector('#chem-inspector button[data-act="' + a + '"]' + (e ? '[data-eye="' + e + '"]' : ''));
  await sleep(300);
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(220);
  await sleep(400);
  /* 清空，摆两个量筒对比：一个平视、一个仰视 */
  S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = [];
  const c1 = A.addItem('cylinder');
  c1.x = 90; c1.y = 468 - 146;
  A.addReagent(c1, 'hcl'); A.addReagent(c1, 'hcl');
  const c2 = A.addItem('cylinder');
  c2.x = 210; c2.y = 468 - 146;
  A.addReagent(c2, 'hcl'); A.addReagent(c2, 'hcl');
  c2.eye = 'up';
  A.renderChem();
  await sleep(300);
  S.C.sel = c2.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '量筒读数：仰视偏小 · 俯视偏大';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v550.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v550.html 已生成');
