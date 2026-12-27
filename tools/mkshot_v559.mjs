/* mkshot_v559 — 截图：电解氯化铜溶液（阴极析铜、阳极冒黄绿色氯气、蓝色变浅） */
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
  const bk = A.addItem('beaker'); bk.x = 150; bk.y = 468 - 110;
  A.addReagent(bk, 'cucl2'); A.addReagent(bk, 'cucl2');
  const e1 = A.addItem('electrode'); e1.x = bk.x + 20; e1.y = bk.y - 14;
  const e2 = A.addItem('electrode'); e2.x = bk.x + 62; e2.y = bk.y - 14;
  const bt = A.addItem('battery'); bt.x = 320; bt.y = 468 - 58;
  A.renderChem();
  A.electrolyze(bk, 30); A.electrolyze(bk, 30);
  A.electrolyze(bk, 30);
  A.renderChem();
  await sleep(400);
  S.C.sel = bk.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '电解氯化铜溶液：阴极析出红铜 / 阳极冒出黄绿色氯气';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v559.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v559.html 已生成');
