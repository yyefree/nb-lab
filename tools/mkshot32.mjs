/* mkshot32 — v5.5 内外接法：inner 内接读数 100.1 / outer 外接 96.8 / exp 模板15 满分 */
import fs from 'fs';

const mode = process.argv[2] || 'inner';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const PHY = `document.querySelector('.tab[data-view="phy"]').click(); await sleep(400);`;
const body = mode === 'exp'
  ? `
  A.expStart('phy', 14); await sleep(500);
  const sw = P.parts.find(p => p.type === 'switch');
  const rx = P.parts.find(p => p.type === 'resistor');
  P.sel = rx.id;
  sw.props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900); await sleep(900);
  const am = P.parts.find(p => p.type === 'ammeter'), vm = P.parts.find(p => p.type === 'voltmeter');
  P.wires = P.wires.filter(w => w.a !== vm.id + ':0' && w.b !== vm.id + ':0');
  P.wires.push({ a: vm.id + ':0', b: am.id + ':1' });
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900); await sleep(900);
  let am2 = P.parts.find(p => p.type === 'ammeter'), vm2 = P.parts.find(p => p.type === 'voltmeter');
  P.wires = P.wires.filter(w => w.a !== vm2.id + ':0' && w.b !== vm2.id + ':0');
  P.wires.push({ a: vm2.id + ':0', b: am2.id + ':0' });
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1800); await sleep(900);
  A.setStatus2('内接 100.1 Ω（偏大 0.1）、外接 96.8 Ω（偏小 3.2%）都比过之后接回内接法：5/5 步完成，100 分', true);
  await sleep(1200);`
  : `
  ${PHY}
  A.preset('amr'); await sleep(500);
  const rx = P.parts.find(p => p.type === 'resistor');
  P.sel = rx.id;
  ${mode === 'outer' ? `
  const am = P.parts.find(p => p.type === 'ammeter'), vm = P.parts.find(p => p.type === 'voltmeter');
  P.wires = P.wires.filter(w => w.a !== vm.id + ':0' && w.b !== vm.id + ':0');
  P.wires.push({ a: vm.id + ':0', b: am.id + ':1' });` : ''}
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1400);
  A.setStatus2('${mode === 'outer'
    ? '外接法（电压表只跨电阻）：电压表分走 0.83 mA，电流表读数偏大 → R测 = U/I ≈ 96.8 Ω，比真实的 100 Ω 偏小 3.2%'
    : '内接法（电压表跨电流表+电阻）：电流表内阻 0.1 Ω 被算进去了 → R测 = U/I = 100.1 Ω，比真实的 100 Ω 偏大 0.1 Ω'}', true);
  await sleep(1200);`;

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const A = window.NB.api, P = window.NB.state.P;
    ${body}
  } catch (e) {
    const pre = document.createElement('pre'); pre.id = 'ERR'; pre.textContent = String(e.stack || e);
    document.body.appendChild(pre);
  }
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot32.html', html);
console.log('_shot32.html →', mode);
