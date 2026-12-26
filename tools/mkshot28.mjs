/* mkshot28 — v5.1 多用电表：volt 电压挡并联测 U / amp 电流挡串联测 I / mis 电压挡串入电路误接告警 */
import fs from 'fs';

const mode = process.argv[2] || 'volt';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const body = mode === 'amp'
  ? `
  A.expStart('phy', 10);
  await sleep(400);
  const sw = P.parts.find(p => p.type === 'switch');
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  const rx = P.parts.find(p => p.type === 'resistor');
  const rhe = P.parts.find(p => p.type === 'rheostat');
  sw.props.closed = true;
  P.mmU = 2.927;
  mm.props.mode = 'dca';
  P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
  P.wires = P.wires.filter(w => !(w.a === rx.id + ':1' && w.b === rhe.id + ':0') && !(w.a === rhe.id + ':0' && w.b === rx.id + ':1'));
  P.wires.push({ a: rx.id + ':1', b: mm.id + ':0' }, { a: mm.id + ':1', b: rhe.id + ':0' });
  P.sel = mm.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('切到直流电流挡并改为串联：读数 0.292 A，U/I = 10.0 Ω，5/5 完成', true);
  await sleep(1500);`
  : mode === 'mis'
  ? `
  A.expStart('phy', 10);
  await sleep(400);
  const sw = P.parts.find(p => p.type === 'switch');
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  const rx = P.parts.find(p => p.type === 'resistor');
  const rhe = P.parts.find(p => p.type === 'rheostat');
  sw.props.closed = true;
  P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
  P.wires = P.wires.filter(w => !(w.a === rx.id + ':1' && w.b === rhe.id + ':0') && !(w.a === rhe.id + ':0' && w.b === rx.id + ':1'));
  P.wires.push({ a: rx.id + ':1', b: mm.id + ':0' }, { a: mm.id + ':1', b: rhe.id + ':0' });   // 电压挡被串进电路
  P.sel = mm.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('电压挡被串进电路：表承担几乎全部电动势，回路几乎没有电流 —— 电压表不能串联！', true);
  await sleep(1500);`
  : `
  A.expStart('phy', 10);
  await sleep(400);
  const sw = P.parts.find(p => p.type === 'switch');
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  sw.props.closed = true;
  P.sel = mm.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('直流电压挡并联在 10 Ω 电阻两端：读数 2.93 V（10 V 挡，20 kΩ/V 几乎不扰动电路）', true);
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
fs.writeFileSync('_shot28.html', html);
console.log('_shot28.html →', mode);
