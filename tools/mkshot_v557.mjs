/* mkshot_v557 — 截图：容量瓶定容到刻度线 + 移液管移取 25.00 mL */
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
  const bk = A.addItem('beaker'); bk.x = 130; bk.y = 468 - 110;
  A.addReagent(bk, 'naoh'); A.addReagent(bk, 'naoh');
  const cf = A.addItem('cflask'); cf.x = 300; cf.y = 468 - 152;
  const pp = A.addItem('pipette'); pp.x = 168; pp.y = 296;
  /* 移液管：润洗 → 吸取 25.00 mL */
  pp.rinsed = true;
  A.pipFill(pp, bk, 25);
  /* 容量瓶：先移入 25 mL 待测液（用 API 模拟转移），再加水接近刻度、滴管定容、摇匀 */
  A.pipDeliver(pp, cf);
  A.pipFill(pp, bk, 15);
  A.flaskFill(cf, 'approx'); A.flaskFill(cf, 'approx');
  for (let i = 0; i < 400 && cf.vol < 99.97; i++) A.flaskFill(cf, 'drip');
  A.flaskShake(cf);
  /* 再放一只仰视的容量瓶做对比 */
  const c2 = A.addItem('cflask'); c2.x = 560; c2.y = 468 - 152;
  A.addReagent(c2, 'naoh');
  A.flaskEye(c2, 'up');
  A.renderChem();
  await sleep(500);
  S.C.sel = cf.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '容量瓶定容到刻度线 + 移液管准确移取 25.00 mL';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v557.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v557.html 已生成');
