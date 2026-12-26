/* mkshot47 — 多级组嵌套 / 题库扩容 截图页 */
import fs from 'fs';
const mode = process.argv[2] || 'nest';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const nest = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const A = window.NB.api, P = window.NB.state.P;
  document.querySelector('.tab[data-view="phy"]').click();
  await sleep(300);
  A.preset('series', true);
  await sleep(400);
  const ps = P.parts.slice(0, 4);
  const g1 = A.groupNew(); ps.slice(0, 2).forEach(p => A.groupJoin(g1, p)); A.groupRename(g1, '电源组');
  const g2 = A.groupNew(); ps.slice(2, 4).forEach(p => A.groupJoin(g2, p)); A.groupRename(g2, '表灯组');
  const g3 = A.groupNew(); A.groupRename(g3, '整套电路');
  A.groupNest(g1, g2);   /* 电源组 套进 表灯组（第 3 层） */
  A.groupNest(g2, g3);   /* 表灯组 连里面的一起套进 整套电路（第 2 层） */
  P.sel = ps[0].id; P.selMulti = [];
  A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('多级嵌套：整套电路 > 表灯组 > 电源组（三种颜色=三层），右侧「套进 / 提出来」可继续调整层级', true);
  await sleep(400);
}, 600);
</script>`;
const bank = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const A = window.NB.api;
  A.qzReset();
  A.qzOpen('bank');
  await sleep(400);
  document.querySelector('[data-qbtype="mul"]').click();
  await sleep(300);
}, 600);
</script>`;
html = html.replace('</body>', (mode === 'bank' ? bank : nest) + '</body>');
fs.writeFileSync('_shot47_' + mode + '.html', html);
console.log('_shot47_' + mode + '.html 已生成');
