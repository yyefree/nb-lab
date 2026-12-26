/* mkshot27 — v5.0 多用电表欧姆挡：mode=meas 测 10 Ω / mode=zero 短接未调零 */
import fs from 'fs';

const mode = process.argv[2] || 'meas';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const body = mode === 'zero'
  ? `
  A.expStart('phy', 9);
  await sleep(400);
  const sw = P.parts.find(p => p.type === 'switch');
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  sw.props.closed = false;
  P.wires.push({ a: mm.id + ':0', b: mm.id + ':1' });   // 两表笔短接、未调零
  P.sel = mm.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('两表笔短接：指针应停在 0 Ω（右端满偏），当前只到 87% —— 内阻偏大，需先调零', true);
  await sleep(1500);`
  : `
  A.expStart('phy', 9);
  await sleep(400);
  const sw = P.parts.find(p => p.type === 'switch');
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  const rx = P.parts.find(p => p.type === 'resistor');
  sw.props.closed = false;
  mm.props.zeroedAt = 1;                                 // 先短接调零（已记录）
  P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
  P.wires.push({ a: mm.id + ':0', b: rx.id + ':0' }, { a: mm.id + ':1', b: rx.id + ':1' });
  P.sel = mm.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('表笔接到 10 Ω 电阻两端，指针落在刻度中值附近 → 读数 10.0 Ω（×1 挡），5/5 完成', true);
  await sleep(1500);`;

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const A = window.NB.api, P = window.NB.state.P, DT = window.NB.state.DT;
    ${body}
  } catch (e) {
    const pre = document.createElement('pre'); pre.id = 'ERR'; pre.textContent = String(e.stack || e);
    document.body.appendChild(pre);
  }
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot27.html', html);
console.log('_shot27.html →', mode);
