/* mkprobe35 — v5.5 电表内阻参数化 + 内外接法误差：数值 + 模板15 逐格计分时间线 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const script = `
<script>
setTimeout(async () => {
  const R = {}; const sleep = ms => new Promise(r => setTimeout(r, ms));
  const sc = () => document.querySelector('#phy-steps .sc').textContent.trim();
  const cur = () => (document.querySelector('#phy-steps .st-txt').textContent || '').trim().slice(0, 18);
  try {
    const NB = window.NB, A = NB.api, P = NB.state.P, d = NB.catalog.phy[14];
    const g = id => P.res.branch[id];
    const meas = () => {
      const am = P.parts.find(p => p.type === 'ammeter'), vm = P.parts.find(p => p.type === 'voltmeter'), rx = P.parts.find(p => p.type === 'resistor');
      const iam = Math.abs(g(am.id).I), ir = Math.abs(g(rx.id).I), U = Math.abs(g(vm.id).U);
      return { iam: +iam.toFixed(6), ir: +ir.toFixed(6), U: +U.toFixed(4), r: +(U / iam).toFixed(3) };
    };

    /* ---- 电表内阻：按接线柱换挡即改变内阻 ---- */
    A.preset('amr');
    const am0 = P.parts.find(p => p.type === 'ammeter'), vm0 = P.parts.find(p => p.type === 'voltmeter');
    R.inner = meas();
    const swT = (part, from, to) => {
      P.wires = P.wires.map(w => w.b === part.id + ':' + from ? { a: w.a, b: part.id + ':' + to }
        : (w.a === part.id + ':' + from ? { a: part.id + ':' + to, b: w.b } : w));
      P.res = A.solveCircuit(); A.renderPhy();
    };
    swT(am0, 0, 2); R.ra3 = +((Math.abs(g(am0.id).U) / Math.abs(g(am0.id).I))).toFixed(4); R.range3 = am0.props.range;
    swT(am0, 2, 0); R.ra06 = +((Math.abs(g(am0.id).U) / Math.abs(g(am0.id).I))).toFixed(4); R.range06 = am0.props.range;
    swT(vm0, 0, 2); R.rv15 = +((Math.abs(g(vm0.id).U) / Math.abs(g(vm0.id).I))).toFixed(0); R.vrange15 = vm0.props.range;
    swT(vm0, 2, 0); R.rv3 = +((Math.abs(g(vm0.id).U) / Math.abs(g(vm0.id).I))).toFixed(0);
    R.crit = +Math.sqrt(0.1 * 3000).toFixed(1);

    /* ---- 模板 15：五步时间线 ---- */
    A.expStart('phy', 14); await sleep(400);
    R.expName = d.name;
    const tl = [];
    const tick = async (tag, ms) => { await sleep(ms || 800); tl.push(tag + ' ' + sc() + ' | ' + cur()); };
    await tick('载入', 300);
    const sw = P.parts.find(p => p.type === 'switch');
    sw.props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('闭合'); await tick('等R');
    R.t15inner = meas();
    let am = P.parts.find(p => p.type === 'ammeter'), vm = P.parts.find(p => p.type === 'voltmeter');
    P.wires = P.wires.filter(w => w.a !== vm.id + ':0' && w.b !== vm.id + ':0');
    P.wires.push({ a: vm.id + ':0', b: am.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('改外接'); await tick('等R2');
    R.t15outer = meas();
    P.wires = P.wires.filter(w => w.a !== vm.id + ':0' && w.b !== vm.id + ':0');
    P.wires.push({ a: vm.id + ':0', b: am.id + ':0' });
    P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('接回内接', 900); await tick('结算', 900); await tick('结算2', 800);
    R.t15back = meas();
    R.tl = tl;
    R.dotsDone = [...document.querySelectorAll('#phy-steps .st-dots i')].filter(n => n.className === 'done').length;
    R.dotsAll = document.querySelectorAll('#phy-steps .st-dots i').length;
    R.ver = NB.version;
  } catch (e) { R.fatal = String(e.stack || e); }
  const pre = document.createElement('pre'); pre.id = 'T'; pre.textContent = JSON.stringify(R);
  document.body.appendChild(pre);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe40.html', html);
console.log('probe40 ok');
