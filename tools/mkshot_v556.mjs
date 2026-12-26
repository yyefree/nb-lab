/* mkshot_v556 — 截图：酸碱中和滴定（滴定管 + 锥形瓶酚酞刚变浅红 + 读数） */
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
  const bu = A.addItem('burette'); bu.x = 311; bu.y = 126;
  const fl = A.addItem('flask'); fl.x = 270; fl.y = 468 - 122;
  A.addReagent(fl, 'hcl'); A.addReagent(fl, 'phenol');
  A.buretteFill(bu, 'naoh');
  bu.cocked = true;
  A.buretteDrop(bu, fl, 5, false); A.buretteDrop(bu, fl, 5, false);
  A.buretteDrop(bu, fl, 5, false); A.buretteDrop(bu, fl, 1, false);
  A.buretteDrop(bu, fl, 1, false); A.buretteDrop(bu, fl, 1, false);
  A.buretteDrop(bu, fl, 1, false);
  for (let i = 0; i < 30; i++) { A.buretteDrop(bu, fl, 1, true); if (A.phOf(fl).kind === 'base') break; }
  A.buretteDrop(bu, fl, 0.5, true);
  /* 补一条终点日志，方便截图里看到 */
  A.renderChem();
  await sleep(500);
  S.C.sel = bu.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '中和滴定：半滴下去，酚酞刚变浅红——记读数';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v556.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v556.html 已生成');
