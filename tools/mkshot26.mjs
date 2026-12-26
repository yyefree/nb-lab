/* mkshot26 — v4.9 测电源电动势与内阻：U–I 拟合直线 + E / r 结果 */
import fs from 'fs';

let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const A = window.NB.api, P = window.NB.state.P, DT = window.NB.state.DT;
  A.expStart('phy', 8);
  const sw = P.parts.find(p => p.type === 'switch');
  const bat = P.parts.find(p => p.type === 'battery');
  const rhe = P.parts.find(p => p.type === 'rheostat');
  sw.props.closed = true;
  for (const k of [0.95, 0.75, 0.55, 0.35, 0.2]) {
    rhe.props.ratio = k;
    P.res = A.solveCircuit(); A.renderPhy();
    A.dtRecord();
    await sleep(120);
  }
  rhe.props.ratio = 0.55;
  P.res = A.solveCircuit(); A.renderPhy();
  P.sel = bat.id;
  A.renderPhy(); A.renderPhyInspector();
  document.getElementById('phy-dtable').classList.add('on');
  const f = A.fitEMF();
  A.setStatus2('U–I 图纵截距 = 电动势 E = ' + f.E.toFixed(2) + ' V，斜率绝对值 = 内阻 r = ' + f.r.toFixed(2) + ' Ω', true);
  await sleep(1800);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot26.html', html);
console.log('_shot26.html 已生成');
