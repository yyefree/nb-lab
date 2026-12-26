/* mkshot_v552 — 截图：试管夹夹住试管中上部 + 酒精灯外焰加热 + 属性卡 */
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
  const tb = A.addItem('tube');
  tb.x = 300; tb.y = 468 - 128;
  A.addReagent(tb, 'h2o');
  const cp = A.addItem('clamp');
  cp.x = 300; cp.y = 468 - 26;
  cp.hold = tb.id; tb.clampId = cp.id;
  A.renderChem();
  await sleep(200);
  A.lampPlace(tb.id);
  tb.temp = 86;
  A.renderChem();
  await sleep(400);
  S.C.sel = cp.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '加热试管：试管夹夹住中上部，外焰预热';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v552.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v552.html 已生成');
