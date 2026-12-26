/* mkshot33 — v5.6：jack 红笔错插 A 孔 / hfe hFE 挡读 β / exp 模板16 满分 */
import fs from 'fs';

const mode = process.argv[2] || 'jack';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const PHY = `document.querySelector('.tab[data-view="phy"]').click(); await sleep(400);`;

const body = mode === 'jack' ? `
  ${PHY}
  A.preset('ohm'); await sleep(400);
  const vmS = P.parts.find(p => p.type === 'voltmeter');
  P.wires = P.wires.filter(w => !String(w.a).startsWith(vmS.id + ':') && !String(w.b).startsWith(vmS.id + ':'));
  P.parts = P.parts.filter(p => p.id !== vmS.id);
  const rx = P.parts.find(p => p.type === 'resistor');
  const m = A.addPart('ohmmeter'); m.x = 430; m.y = 300;
  m.props.mode = 'dcv'; m.props.dcv = 10; m.props.jackR = 'a';
  P.wires.push({ a: m.id + ':0', b: rx.id + ':0' }, { a: m.id + ':1', b: rx.id + ':1' });
  P.sel = m.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1200);
  A.setStatus2('红表笔错插在 A 孔：表内只剩 0.05 Ω 的分流器，测电压等于把表笔短接——读数从 2.97 V 掉到 1.00 V，还带出 20 A 的大电流', true);
  await sleep(1000);`
  : mode === 'hfe' ? `
  ${PHY}
  A.preset('hfe'); await sleep(400);
  const m = P.parts.find(p => p.type === 'ohmmeter');
  const tb = P.parts.find(p => p.type === 'transistor');
  m.props.mode = 'hfe'; m.props.hfeId = tb.id; m.props.hfePol = 'npn';
  m.x = 420; m.y = 300;
  P.sel = m.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1200);
  A.setStatus2('把 NPN 三极管插进 hFE 插座、极性开关拨到 NPN：表内给基极 10 µA，测得 I_C = 1.80 mA，hFE = 180', true);
  await sleep(1000);`
  : `
  ${PHY}
  A.expStart('phy', 15); await sleep(500);
  let m = P.parts.find(p => p.type === 'ohmmeter'), tb = P.parts.find(p => p.type === 'transistor');
  m.props.mode = 'hfe'; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900);
  m.props.hfeId = tb.id; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1800);
  m.props.hfePol = 'pnp'; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900);
  m.props.hfePol = 'npn'; tb.props.beta = 240; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(2000);
  m.x = 420; m.y = 300; tb.x = 150; tb.y = 170;
  P.sel = m.id; A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('hFE 挡五步走完：换挡 → 插管 → 读 180 → 极性拨错读 0 → 拨回并改 β 读数跟着变，5/5 步、100 分', true);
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
fs.writeFileSync('_shot33.html', html);
console.log('_shot33.html →', mode);
