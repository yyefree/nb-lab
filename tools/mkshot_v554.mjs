/* mkshot_v554 — 截图：蒸馏装置（沸石 + 石棉网 + 温度计 + 冷凝管），属性卡显示温度计读数 */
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
  A.addReagent(df, 'h2o'); A.addReagent(df, 'etoh'); A.addReagent(df, 'chips');
  const cd = A.addItem('condenser'); cd.x = 205; cd.y = 300; cd.a = df.id;
  const rc = A.addItem('flask'); rc.x = 305; rc.y = 468 - 122; cd.b = rc.id;
  const th = A.addItem('thermo');
  const gz = A.addItem('gauze');
  A.renderChem();
  await sleep(250);
  A.lampPlace(df.id);
  /* 烧瓶被架高后：石棉网垫在瓶底、温度计水银球与支管口齐平 */
  gz.under = df.id; gz.x = df.x + 59 - 52; gz.y = df.y + 134 + 2;
  th.host = df.id; th.x = df.x + 59 - 8; th.y = df.y + 34 - 140;
  df.temp = 78.5;
  await sleep(5200);
  A.renderChem();
  S.C.sel = th.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '蒸馏装置：沸石防暴沸 · 石棉网受热均匀 · 温度计测蒸气温度';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v554.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v554.html 已生成');
