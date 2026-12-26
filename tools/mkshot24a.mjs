/* mkshot24a — v4.7 对照图 A：22 ℃ 平衡（深红，K 大） */
import fs from 'fs';

let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const till = async (f, ms = 30000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await sleep(80); };
  const A = window.NB.api, C = window.NB.state.C;
  A.expStart('chem', 11);
  const b = C.items.find(v => v.kind === 'beaker');
  await till(() => b.kmeta && b.kmeta.eq);
  await sleep(400);
  const hold = setInterval(() => { b.temp = 22; }, 60);
  C.sel = b.id;
  A.renderChem(); A.renderInspector();
  A.KIN.tab = 'curve'; A.KIN.on = false; A.renderCurve();
  A.setStatus('22 ℃ 平衡态：K = ' + b.kmeta.K + '，Fe(SCN)₃ 平衡量活跃，血红色最深');
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot24a.html', html);
console.log('_shot24a.html 已生成');
