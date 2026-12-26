/* mkshot_v553 — 截图：蒸馏装置（蒸馏烧瓶 + 冷凝管 + 接收瓶），属性卡显示馏出量 */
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
  const df = A.addItem('distflask'); df.x = 110; df.y = 468 - 134;
  A.addReagent(df, 'h2o'); A.addReagent(df, 'etoh');
  const cd = A.addItem('condenser'); cd.x = 205; cd.y = 300;
  cd.a = df.id;
  const rc = A.addItem('flask'); rc.x = 305; rc.y = 468 - 122;
  cd.b = rc.id;
  A.renderChem();
  await sleep(200);
  A.lampPlace(df.id);
  /* 直接拉到蒸馏温度，等几拍出馏出液 */
  df.temp = 78.5;
  await sleep(4200);
  A.renderChem();
  S.C.sel = cd.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '蒸馏：酒精先汽化，冷凝管里变回液体';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v553.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v553.html 已生成');
