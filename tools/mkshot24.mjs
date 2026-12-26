/* mkshot24 — v4.7 温度对平衡的影响：45 ℃ 下血红色变浅 + 曲线下降 + K 值 */
import fs from 'fs';

let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const till = async (f, ms = 40000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await sleep(80); };
  const A = window.NB.api, C = window.NB.state.C;

  A.expStart('chem', 11);            // 温度对化学平衡的影响（放热方向）
  const b = C.items.find(v => v.kind === 'beaker');
  await till(() => b.kmeta && b.kmeta.eq, 30000);   // 22 ℃ 平衡
  const K0 = b.kmeta.K, cp0 = b.kmeta.eqCp;

  /* 加热到 45 ℃ 并保持，直到热态重新平衡 */
  let hold = setInterval(() => { b.temp = 45; }, 60);
  await till(() => b.kmeta.hotSnap != null, 30000);
  await sleep(600);

  /* 选中烧杯显示属性卡 */
  C.sel = b.id;
  A.renderChem(); A.renderInspector();
  /* 曲线面板保持在 curve 页签 */
  A.KIN.tab = 'curve';
  A.KIN.on = false;                  // 冻结采样，避免 virtualtime 快进
  A.renderCurve();
  A.setStatus('加热到 45 ℃：血色变浅（Fe(SCN)₃ ' + cp0 + ' → ' + b.kmeta.hotSnap +
    '）—— 放热反应升温，平衡向逆方向移动，K 由 ' + K0 + ' 降到 ' + b.kmeta.K);

  document.title = 'READY';
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot24.html', html);
console.log('_shot24.html 已生成');
