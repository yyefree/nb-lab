/* mkprobe34 — v5.5 电表内阻参数化 + 内外接法误差 + 模板15 五步满分 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const script = `
<script>
setTimeout(async () => {
  const R = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const readSteps = () => {
    const b = document.querySelector('#phy-steps');
    return { sc: b && b.querySelector('.sc') ? b.querySelector('.sc').textContent.trim() : null,
             dots: b ? [...b.querySelectorAll('.st-dots i')].filter(n => n.className === 'done').length + '/' + b.querySelectorAll('.st-dots i').length : null };
  };
  try {
    const NB = window.NB, A = NB.api, P = NB.state.P;
    const g = id => P.res.branch[id];
    const rmOf = () => {
      const am = P.parts.find(p => p.type === 'ammeter'), vm = P.parts.find(p => p.type === 'voltmeter'), rx = P.parts.find(p => p.type === 'resistor');
      const iam = Math.abs(g(am.id).I), ir = Math.abs(g(rx.id).I), U = Math.abs(g(vm.id).U);
      return { iam: +iam.toFixed(6), ir: +ir.toFixed(6), U: +U.toFixed(4), r: +(U / iam).toFixed(3) };
    };

    /* ---- 1. 内接法 ---- */
    A.preset('amr');
    let n = rmOf();
    R.inner = n;
    R.ra = +(2.5 / n.iam - 100 - 3000).toFixed(3);   /* 粗查：Ra 的独立验证用 3A 挡另测 */
    const am = P.parts.find(p => p.type === 'ammeter');
    P.wires = P.wires.map(w => w.b === am.id + ':0' ? { a: w.a, b: am.id + ':2' } : (w.a === am.id + ':0' ? { a: am.id + ':2', b: w.b } : w));
    P.res = A.solveCircuit(); A.renderPhy();
    R.ra3 = +((Math.abs(g(am.id).U) / Math.max(1e-9, Math.abs(g(am.id).I)))).toFixed(4);
    P.wires = P.wires.map(w => w.b === am.id + ':2' ? { a: w.a, b: am.id + ':0' } : (w.a === am.id + ':2' ? { a: am.id + ':0', b: w.b } : w));
    P.res = A.solveCircuit(); A.renderPhy();
    R.ra06 = +((Math.abs(g(am.id).U) / Math.max(1e-9, Math.abs(g(am.id).I)))).toFixed(4);
    const vm = P.parts.find(p => p.type === 'voltmeter');
    R.rv3 = +((Math.abs(g(vm.id).U) / Math.max(1e-12, Math.abs(g(vm.id).I)))).toFixed(0);
    P.wires = P.wires.map(w => w.b === vm.id + ':0' ? { a: w.a, b: vm.id + ':2' } : (w.a === vm.id + ':0' ? { a: vm.id + ':2', b: w.b } : w));
    P.res = A.solveCircuit(); A.renderPhy();
    R.rv15 = +((Math.abs(g(vm.id).U) / Math.max(1e-12, Math.abs(g(vm.id).I)))).toFixed(0);
    P.wires = P.wires.map(w => w.b === vm.id + ':2' ? { a: w.a, b: vm.id + ':0' } : (w.a === vm.id + ':2' ? { a: vm.id + ':0', b: w.b } : w));
    P.res = A.solveCircuit(); A.renderPhy();

    /* ---- 2. 改外接法（电压表左端移到电流表右侧） ---- */
    const rx = P.parts.find(p => p.type === 'resistor');
    P.wires = P.wires.filter(w => !(w.a === vm.id + ':0' || w.b === vm.id + ':0'));
    P.wires.push({ a: vm.id + ':0', b: am.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.outer = rmOf();
    R.ratio = +((R.outer.r / 100 - 1) * 100).toFixed(2);
    R.crit = +Math.sqrt(0.1 * 3000).toFixed(1);

    /* ---- 3. 模板 15 五步 ---- */
    A.expStart('phy', 14);
    await sleep(500);
    const snaps = [readSteps()];
    const sw = P.parts.find(p => p.type === 'switch');
    const am2 = P.parts.find(p => p.type === 'ammeter');
    P.sel = P.parts.find(p => p.type === 'resistor').id;
    R.t15init = { closed: sw.props.closed };
    sw.props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await sleep(950); snaps.push(readSteps());
    await sleep(950); snaps.push(readSteps());
    /* 改外接 */
    const vm2 = P.parts.find(p => p.type === 'voltmeter');
    const rx2 = P.parts.find(p => p.type === 'resistor');
    P.wires = P.wires.filter(w => !(w.a === vm2.id + ':0' || w.b === vm2.id + ':0'));
    P.wires.push({ a: vm2.id + ':0', b: am2.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await sleep(950); snaps.push(readSteps());
    await sleep(950); snaps.push(readSteps());
    R.t15outer = rmOf();
    /* 接回内接 */
    const vm3 = P.parts.find(p => p.type === 'voltmeter');
    P.wires = P.wires.filter(w => !(w.a === vm3.id + ':0' || w.b === vm3.id + ':0'));
    P.wires.push({ a: vm3.id + ':0', b: am2.id + ':0' });
    P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await sleep(1900); snaps.push(readSteps());
    R.t15back = rmOf();
    R.t15snap = snaps.map(s => s.sc + ' · ' + s.dots);
    R.ver = NB.version;
  } catch (e) { R.fatal = String(e.stack || e); }
  const pre = document.createElement('pre'); pre.id = 'T'; pre.textContent = JSON.stringify(R);
  document.body.appendChild(pre);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe34.html', html);
console.log('probe34 ok');
