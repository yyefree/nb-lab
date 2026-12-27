/* mkshot_v560 — 截图：铜锌双液原电池 + 盐桥（Zn｜ZnSO₄ ‖ CuSO₄｜Cu） */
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
  const a = A.addItem('beaker'); a.x = 150; a.y = 468 - 110;
  A.addReagent(a, 'znso4'); A.addReagent(a, 'znso4'); A.addReagent(a, 'znso4');
  const b = A.addItem('beaker'); b.x = 330; b.y = 468 - 110;
  A.addReagent(b, 'cuso4'); A.addReagent(b, 'cuso4'); A.addReagent(b, 'cuso4');
  const zp = A.addItem('znplate'); zp.x = a.x + 42; zp.y = a.y - 14;
  const cp = A.addItem('cuplate'); cp.x = b.x + 42; cp.y = b.y - 14;
  const sb = A.addItem('saltbridge'); sb.x = 236; sb.y = 396;
  const gv = A.addItem('galv'); gv.x = 476; gv.y = 468 - 62;
  A.renderChem();
  A.galvanize(30); A.galvanize(30); A.galvanize(30);
  A.renderChem();
  await sleep(400);
  S.C.sel = a.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '原电池：锌片溶解、铜片上析出红铜，化学能变成电能';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v560.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v560.html 已生成');
