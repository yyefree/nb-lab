/* mkprobe36 — v5.6 表笔插孔错接 + hFE 挡测三极管：数值 + 模板16 逐格计分时间线 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const script = `
<script>
setTimeout(async () => {
  const R = {}; const sleep = ms => new Promise(r => setTimeout(r, ms));
  const sc = () => document.querySelector('#phy-steps .sc').textContent.trim();
  const cur = () => (document.querySelector('#phy-steps .st-txt').textContent || '').trim().slice(0, 16);
  try {
    const NB = window.NB, A = NB.api, P = NB.state.P;
    const mm = () => P.parts.find(p => p.type === 'ohmmeter');
    /* 清空并手工搭电路：bat - sw - 10Ω - bat，多用电表并联在电阻两端 */
    const build = (mode, extra) => {
      P.parts = []; P.wires = []; P.sel = null; P.pending = null;
      const mk = (type, x, y, props) => A.addPart(type) && null;
      return null;
    };

    /* ---- 一、电压挡：红笔插 VΩ 孔 vs A 孔 ---- */
    A.preset('ohm');                       /* 3V + 开关 + 电流表 + 10Ω + 电压表 */
    let vmS = P.parts.find(p => p.type === 'voltmeter');
    P.wires = P.wires.filter(w => !String(w.a).startsWith(vmS.id + ':') && !String(w.b).startsWith(vmS.id + ':'));
    P.parts = P.parts.filter(p => p.id !== vmS.id);
    const rx1 = P.parts.find(p => p.type === 'resistor');
    const mmA = A.addPart('ohmmeter');     /* addPart 会选中并把 props 设为 def */
    let m = mm();
    m.x = 420; m.y = 320;
    m.props.mode = 'dcv'; m.props.dcv = 10; m.props.jackR = 'v';
    P.wires.push({ a: m.id + ':0', b: rx1.id + ':0' }, { a: m.id + ':1', b: rx1.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy();
    let o = P.res.ohm;
    R.dcv_v = { U: +o.U.toFixed(3), over: o.over, jackErr: o.jackErr };
    m.props.jackR = 'a';
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.dcv_a = { U: +o.U.toFixed(3), jackErr: o.jackErr, miswire: o.miswire || null, short: !!P.res.short };

    /* ---- 二、电流挡：A 孔 vs VΩ 孔 ---- */
    P.parts = []; P.wires = [];
    const bat = A.addPart('battery'); bat.x = 30; bat.y = 60; bat.props.voltage = 3; bat.props.r = 1;
    const sw = A.addPart('switch'); sw.x = 190; sw.y = 66; sw.props.closed = true;
    const bulb = A.addPart('bulb'); bulb.x = 470; bulb.y = 60;
    const mm2 = A.addPart('ohmmeter'); mm2.x = 300; mm2.y = 320;
    P.wires.push({ a: bat.id + ':1', b: sw.id + ':0' }, { a: sw.id + ':1', b: mm2.id + ':0' },
      { a: mm2.id + ':1', b: bulb.id + ':0' }, { a: bulb.id + ':1', b: bat.id + ':0' });
    mm2.props.mode = 'dca'; mm2.props.dca = 0.6; mm2.props.jackR = 'a';
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.dca_a = { I: +o.I.toFixed(4), jackErr: o.jackErr };
    mm2.props.jackR = 'v';
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.dca_v = { I: +o.I.toFixed(5), jackErr: o.jackErr };

    /* ---- 三、hFE 挡 ---- */
    A.preset('hfe');
    m = mm();
    const tube = P.parts.find(p => p.type === 'transistor');
    o = P.res.ohm;
    R.hfe_empty = { mode: o.mode, beta: o.beta, tubeId: o.tubeId };
    m.props.hfeId = tube.id;
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.hfe_180 = { beta: o.beta, ib: o.ib, ic: +o.ic.toFixed(2), pos: +o.pos.toFixed(3) };
    m.props.hfePol = 'pnp';
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.hfe_polerr = { beta: o.beta, polErr: o.polErr };
    m.props.hfePol = 'npn';
    tube.props.beta = 60;
    P.res = A.solveCircuit(); A.renderPhy();
    R.hfe_beta60 = { beta: P.res.ohm.beta, tubeBeta: tube.props.beta };
    tube.props.beta = 180;
    P.wires.push({ a: tube.id + ':0', b: tube.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.hfe_wired = { wired: !!P.res.ohm.wired, beta: P.res.ohm.beta, tubeId: P.res.ohm.tubeId };
    P.wires = [];

    /* ---- 四、模板 16：五步时间线 ---- */
    R.expName = NB.catalog.phy[15].name;
    A.expStart('phy', 15); await sleep(400);
    const tl = [];
    const tick = async (tag, ms) => { await sleep(ms || 800); tl.push(tag + ' ' + sc() + ' | ' + cur()); };
    await tick('载入', 300);
    m = mm();
    m.props.mode = 'hfe'; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('切hFE');
    const tb = P.parts.find(p => p.type === 'transistor');
    m.props.hfeId = tb.id; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('插管'); await tick('读b');
    m.props.hfePol = 'pnp'; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('极性错');
    m.props.hfePol = 'npn'; tb.props.beta = 240; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('β240', 900); await tick('结算', 900); await tick('结算2', 800);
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
fs.writeFileSync('probe41.html', html);
console.log('probe41 ok');
