/* mkshot_v551 — 截图：胶头滴管吸取后向试管逐滴滴加（管内液柱 + 属性卡） */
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
  const bk = A.addItem('beaker');
  bk.x = 80; bk.y = 468 - 110;
  A.addReagent(bk, 'hcl');
  const tb = A.addItem('tube');
  tb.x = 360; tb.y = 468 - 128;
  const dr = A.addItem('dropper');
  dr.x = 300; dr.y = 468 - 96 - 12;
  A.renderChem();
  await sleep(200);
  /* 吸取 2 mL 稀盐酸，再向试管滴 8 滴（约 0.4 mL） */
  A.suck(dr, bk);
  A.drip(dr, tb, 8);
  A.renderChem();
  await sleep(300);
  S.C.sel = dr.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '胶头滴管：吸取 2 mL，逐滴滴入试管';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v551.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v551.html 已生成');
