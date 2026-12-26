/* mkshot25b — v4.8 测量小灯泡额定功率：滑片调到 2.5 V，数据表带 P 列 */
import fs from 'fs';

let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const A = window.NB.api, P = window.NB.state.P;
  A.expStart('phy', 6);
  const bulb = P.parts.find(p => p.type === 'bulb');
  const rhe = P.parts.find(p => p.type === 'rheostat');
  /* 调滑片把灯泡电压调到 2.5 V */
  let ratio = 1.0;
  for (let i = 0; i < 80; i++) {
    rhe.props.ratio = ratio;
    P.res = A.solveCircuit();
    const U = P.res.branch[bulb.id] ? P.res.branch[bulb.id].U : 0;
    if (Math.abs(U - 2.5) < 0.07) break;
    ratio = Math.max(0.02, Math.min(1, ratio + (U < 2.5 ? -0.02 : 0.02)));
  }
  /* 第一组：额定电压 */
  A.dtRecord();
  /* 第二组：降压到 1.5 V */
  for (let i = 0; i < 80; i++) {
    P.res = A.solveCircuit();
    const U = P.res.branch[bulb.id] ? P.res.branch[bulb.id].U : 0;
    if (Math.abs(U - 1.5) < 0.07) break;
    rhe.props.ratio = Math.max(0.02, Math.min(1, rhe.props.ratio + (U > 1.5 ? 0.02 : -0.02)));
  }
  A.dtRecord();
  /* 调回额定电压，让画面停在 2.5 V 的工作状态 */
  for (let i = 0; i < 80; i++) {
    P.res = A.solveCircuit();
    const U = P.res.branch[bulb.id] ? P.res.branch[bulb.id].U : 0;
    if (Math.abs(U - 2.5) < 0.07) break;
    rhe.props.ratio = Math.max(0.02, Math.min(1, rhe.props.ratio + (U < 2.5 ? -0.02 : 0.02)));
  }
  P.sel = bulb.id;
  A.renderPhy(); A.renderPhyInspector();
  document.getElementById('phy-dtable').classList.add('on');
  A.setStatus2('灯泡电压调到 2.5 V 额定值：I = 0.25 A，额定功率 P = UI ≈ 0.63 W', true);
  await sleep(1600);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot25b.html', html);
console.log('_shot25b.html 已生成');
