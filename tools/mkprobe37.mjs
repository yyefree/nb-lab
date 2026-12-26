/* mkprobe37 — v5.7 表笔反接 + 保险丝熔断 + 灯丝电阻随温度变化：数值 + 模板17 逐格计分时间线 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const script = `
<script>
setTimeout(async () => {
  const R = {}; const sleep = ms => new Promise(r => setTimeout(r, ms));
  const sc = () => (document.querySelector('#phy-steps .sc') || {}).textContent?.trim() || '';
  const cur = () => (document.querySelector('#phy-steps .st-txt').textContent || '').trim().slice(0, 18);
  try {
    const NB = window.NB, A = NB.api, P = NB.state.P;
    const mm = () => P.parts.find(p => p.type === 'ohmmeter');

    /* ---- 一、极性反接：3V + 开关 + 10Ω，多用电表直流电压挡并联 ---- */
    P.parts = []; P.wires = []; P.sel = null; P.pending = null;
    const bat = A.addPart('battery'); bat.x = 30; bat.y = 60; bat.props.voltage = 3; bat.props.r = 0;
    const sw = A.addPart('switch'); sw.x = 180; sw.y = 66; sw.props.closed = true;
    const rx = A.addPart('resistor'); rx.x = 470; rx.y = 60; rx.props.r = 10;
    const m1 = A.addPart('ohmmeter'); m1.x = 420; m1.y = 320;
    P.wires.push({ a: bat.id + ':1', b: sw.id + ':0' }, { a: sw.id + ':1', b: rx.id + ':0' },
      { a: rx.id + ':1', b: bat.id + ':0' },
      { a: m1.id + ':0', b: rx.id + ':0' }, { a: m1.id + ':1', b: rx.id + ':1' });
    m1.props.mode = 'dcv'; m1.props.dcv = 10; m1.props.jackR = 'v'; m1.props.polRev = 0;
    P.res = A.solveCircuit(); A.renderPhy();
    let o = P.res.ohm;
    R.pol_normal = { U: +o.U.toFixed(3), pos: +o.pos.toFixed(3), rev: o.rev, neg: o.neg, val: +o.val.toFixed(3) };
    m1.props.polRev = 1;
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.pol_rev = { U: +o.U.toFixed(3), pos: +o.pos.toFixed(3), rev: o.rev, neg: o.neg, val: +o.val.toFixed(3) };
    /* 交流挡不应受极性问题影响 */
    m1.props.mode = 'acv'; m1.props.acv = 10;
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.pol_rev_ac = { rev: o.rev, neg: o.neg, pos: +o.pos.toFixed(3) };
    m1.props.polRev = 0; m1.props.mode = 'dcv';

    /* ---- 二、保险丝：电流挡串进 6V/1Ω 回路，电流 3A > 0.5A → 熔断 ---- */
    P.parts = []; P.wires = [];
    const bat2 = A.addPart('battery'); bat2.x = 30; bat2.y = 60; bat2.props.voltage = 6; bat2.props.r = 0;
    const sw2 = A.addPart('switch'); sw2.x = 180; sw2.y = 66; sw2.props.closed = true;
    const m2 = A.addPart('ohmmeter'); m2.x = 320; m2.y = 60;
    const rx2 = A.addPart('resistor'); rx2.x = 520; rx2.y = 60; rx2.props.r = 1;
    P.wires.push({ a: bat2.id + ':1', b: sw2.id + ':0' }, { a: sw2.id + ':1', b: m2.id + ':0' },
      { a: m2.id + ':1', b: rx2.id + ':0' }, { a: rx2.id + ':1', b: bat2.id + ':0' });
    m2.props.mode = 'dca'; m2.props.dca = 3; m2.props.jackR = 'a'; m2.props.fuseOk = 1;
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.fuse_before = { I: +o.I.toFixed(3), fuse: o.fuse, fuseOk: m2.props.fuseOk };
    P.res = A.solveCircuit(); A.renderPhy();     /* 第二次求解已在 MNA 里按断路算 */
    o = P.res.ohm;
    R.fuse_after = { I: +(P.res.branch[m2.id] ? P.res.branch[m2.id].I : 0).toFixed(4), fuse: o.fuse, fuseBlown: o.fuseBlown, fuseOk: m2.props.fuseOk };
    m2.props.fuseOk = 1;
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.fuse_replaced = { I: +o.I.toFixed(3), fuse: o.fuse };

    /* ---- 三、灯丝电阻随温度：预设 temp，闭合开关后 0.30A → 0.18A ---- */
    A.preset('temp');
    const bl = P.parts.find(p => p.type === 'bulbt');
    const sw3 = P.parts.find(p => p.type === 'switch');
    const am = P.parts.find(p => p.type === 'ammeter');
    const Ib = () => (P.res.branch[bl.id] || { I: 0 }).I;
    const Rof = () => 10 * (1 + 0.0045 * Math.max(0, bl.props.heatT || 0));
    R.temp_cold = { R: +Rof().toFixed(2), heatT: +(bl.props.heatT || 0).toFixed(2) };
    sw3.props.closed = true;
    P.res = A.solveCircuit(); A.renderPhy();
    R.temp_t0 = { I: +Ib().toFixed(4), heatT: +(bl.props.heatT || 0).toFixed(2) };
    await sleep(13000);
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.temp_hot = { heatT: +(bl.props.heatT || 0).toFixed(1), R: +Rof().toFixed(2), I: +Ib().toFixed(4), IA: +(P.res.branch[am.id] || { I: 0 }).I.toFixed(4) };
    sw3.props.closed = false;
    await sleep(11000);
    R.temp_cooled = { heatT: +(bl.props.heatT || 0).toFixed(2) };

    /* ---- 四、模板 17：五步时间线 ---- */
    R.expName = NB.catalog.phy[16].name;
    A.expStart('phy', 16); await sleep(500);
    const tl = [];
    const tick = async (tag, ms) => { await sleep(ms || 900); tl.push(tag + ' ' + sc() + ' | ' + cur()); };
    await tick('载入', 400);
    const b2 = P.parts.find(p => p.type === 'bulbt');
    const s2 = P.parts.find(p => p.type === 'switch');
    b2.props.heatT = 0; s2.props.closed = false;
    P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('冷态10s'); await tick('冷态2');
    s2.props.closed = true;
    P.res = A.solveCircuit(); A.renderPhy();
    await tick('闭合瞬时', 500);
    /* 快进加热（直接写 heatT，观察电流随温度下降） */
    b2.props.heatT = 70; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('温升70');
    b2.props.heatT = 143; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('热稳态', 1200);
    s2.props.closed = false; b2.props.heatT = 0; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('冷却', 1200); await tick('结算', 1000);
    R.tl = tl;
    R.dotsDone = [...document.querySelectorAll('#phy-steps .st-dots i')].filter(n => n.className === 'done').length;
    R.dotsAll = document.querySelectorAll('#phy-steps .st-dots i').length;
    R.ver = NB.version;
    /* ---- 五、主回归：化学/物理模板数、元件库按钮数 ---- */
    R.counts = { chem: NB.catalog.chem.length, phy: NB.catalog.phy.length, libBtns: document.querySelectorAll('#phy-tools .tool').length };
  } catch (e) { R.fatal = String(e.stack || e); }
  const pre = document.createElement('pre'); pre.id = 'T'; pre.textContent = JSON.stringify(R);
  document.body.appendChild(pre);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe42.html', html);
console.log('probe42 ok');
