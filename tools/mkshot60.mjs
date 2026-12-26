/* mkshot60 — 截图：修好后的「托盘天平称取固体」（此前 dist 里点固体试剂直接报错） */
import fs from 'fs';
const inject = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(400);
  const s = document.getElementById('chem-search');
  s.value = '锌'; s.dispatchEvent(new Event('input', { bubbles: true }));
  await sleep(300);
  const re = document.querySelector('#chem-reagents .reagent[data-sp="zn"]');
  if (re) re.click();
  await sleep(600);
}, 500);
</script>`;
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
html = html.replace('</body>', inject + '</body>');
fs.writeFileSync('_shot60.html', html);
console.log('_shot60.html 已生成');
