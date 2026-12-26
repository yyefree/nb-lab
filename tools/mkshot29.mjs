/* mkshot29 — v5.2 通断挡查故障：mode=beep 电阻导通 / mode=ol 灯泡断路 / mode=mech 机械零位未校 */
import fs from 'fs';

const mode = process.argv[2] || 'beep';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const common = `
  A.expStart('phy', 11);
  await sleep(420);
  const sw = P.parts.find(p => p.type === 'switch');
  const bulb = P.parts.find(p => p.type === 'bulb');
  const rx = P.parts.find(p => p.type === 'resistor');
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  sw.props.closed = false;
  mm.props.mode = 'cont';
  P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
`;

const body = mode === 'ol'
  ? `${common}
  mm.props.mechErr = 0;
  P.wires.push({ a: mm.id + ':0', b: bulb.id + ':0' }, { a: mm.id + ':1', b: bulb.id + ':1' });
  P.sel = mm.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('通断挡接灯泡两端：不蜂鸣、读数 OL —— 灯丝已烧断，故障就是这只灯泡', true);
  await sleep(1500);`
  : mode === 'mech'
  ? `${common}
  P.wires.push({ a: mm.id + ':0', b: rx.id + ':0' }, { a: mm.id + ':1', b: rx.id + ':1' });
  P.sel = mm.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('新表指针不在左端 0 位（机械零位偏 6%）：先用零位螺丝校零，否则各挡读数都会整体偏移', true);
  await sleep(1500);`
  : `${common}
  mm.props.mechErr = 0;
  P.wires.push({ a: mm.id + ':0', b: rx.id + ':0' }, { a: mm.id + ':1', b: rx.id + ':1' });
  P.sel = mm.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('通断挡接 10 Ω 电阻：蜂鸣、指针摆到右端 —— 这一段是通的（机械零位已校）', true);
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
fs.writeFileSync('_shot29.html', html);
console.log('_shot29.html →', mode);
