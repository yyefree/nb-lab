/* mkshot25a — v4.8 焦耳定律：两电阻通电 12 s，发热量 1:4、温升可见 */
import fs from 'fs';

let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const till = async (f, ms = 40000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await sleep(100); };
  const A = window.NB.api, P = window.NB.state.P;
  A.expStart('phy', 7);
  const sw = P.parts.find(p => p.type === 'switch');
  sw.props.closed = true;
  P.res = A.solveCircuit(); A.renderPhy();
  await till(() => A.EN.t > 12, 60000);
  const r20 = P.parts.find(p => p.type === 'resistor' && p.props.r === 20);
  P.sel = r20.id;
  A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('通电 ' + A.EN.t.toFixed(0) + ' s：串联电流相同，20 Ω 的发热量约为 5 Ω 的 4 倍（Q = I²Rt）', true);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot25a.html', html);
console.log('_shot25a.html 已生成');
