/* mkshot_v561 — 截图：电解水（U 形管两腿集气，H₂:O₂ = 2:1） */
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
  const uw = A.addItem('uwater'); uw.x = 250; uw.y = 468 - 136;
  A.addReagent(uw, 'h2o'); A.addReagent(uw, 'h2o'); A.addReagent(uw, 'h2o');
  const e1 = A.addItem('electrode'); e1.x = uw.x + 13; e1.y = uw.y - 12;
  const e2 = A.addItem('electrode'); e2.x = uw.x + 81; e2.y = uw.y - 12;
  const bt = A.addItem('battery'); bt.x = uw.x + 150; bt.y = 468 - 58;
  A.renderChem();
  A.waterEly(uw, 30); A.waterEly(uw, 30);
  A.renderChem();
  await sleep(400);
  S.C.sel = uw.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '电解水：阴极收 H₂、阳极收 O₂，两腿气柱高度比 2 : 1';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v561.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v561.html 已生成');
