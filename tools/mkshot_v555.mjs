/* mkshot_v555 — 截图：分液漏斗两层液体（四氯化碳紫红在下、褪色碘水在上）+ 属性卡分层信息 */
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
  const fs1 = A.addItem('fsep'); fs1.x = 230; fs1.y = 468 - 148;
  A.addReagent(fs1, 'iwater'); A.addReagent(fs1, 'ccl4');
  fs1.stoppered = true;
  A.shakeExtract(fs1);
  A.settleLayers(fs1);
  fs1.shakenT = 0;
  const b1 = A.addItem('beaker'); b1.x = 130; b1.y = 404;
  const b2 = A.addItem('beaker'); b2.x = 400; b2.y = 404;
  A.renderChem();
  await sleep(500);
  S.C.sel = fs1.id; A.renderChem(); A.renderInspector();
  const st = document.getElementById('chem-steps'); if (st) { st.classList.remove('on'); st.innerHTML = ''; }
  await sleep(300);
  const setT = () => document.getElementById('doc-title').textContent = '萃取与分液：碘被四氯化碳"抢"到下层，水层褪色';
  setT(); setInterval(setT, 120);
}, 700);
</script>
`;
fs.writeFileSync('_shot_v555.html', html.replace('</body>', inject + '</body>'));
console.log('_shot_v555.html 已生成');
