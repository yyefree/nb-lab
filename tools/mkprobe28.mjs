/* mkprobe28 — v5.1 多用电表三挡：直流电压挡（并联、20kΩ/V）、直流电流挡（串联）、接法误接检测、模板 11 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe28.html';
let html = fs.readFileSync(src, 'utf8');

html = html.replace('<head>', `<head><script>
window.__errs = [];
window.addEventListener('error', e => window.__errs.push(String(e.message)));
</script>`);

const script = `
<script>
setTimeout(async () => {
  const R = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const NB = window.NB, A = NB.api, P = NB.state.P, DT = NB.state.DT;
    R.version = NB.version;
    R.phy_exps = NB.catalog.phy.length;
    R.last_exp = NB.catalog.phy[NB.catalog.phy.length - 1].name;

    A.expStart('phy', 10);          // 用多用电表测电压和电流
    await sleep(350);
    const sw = P.parts.find(p => p.type === 'switch');
    const rx = P.parts.find(p => p.type === 'resistor');
    const rhe = P.parts.find(p => p.type === 'rheostat');
    const mm = P.parts.find(p => p.type === 'ohmmeter');
    const bat = P.parts.find(p => p.type === 'battery');
    R.mm_mode0 = mm.props.mode;
    const solve = () => { P.res = A.solveCircuit(); A.renderPhy(); return P.res; };

    /* 1. 电压挡并联：读数应等于电阻两端电压，且与欧姆定律一致 */
    sw.props.closed = true;
    let res = solve();
    const o1 = res.ohm;
    R.dcv_mode = o1.mode;
    R.dcv_U = +o1.U.toFixed(3);
    R.dcv_I = +o1.I.toFixed(6);
    R.dcv_Ideal = +(6 * 10 / (10 + 10 + 0.5)).toFixed(3);     // 理论 U（忽略表内阻）
    R.dcv_ok = Math.abs(o1.U - R.dcv_Ideal) < 0.05;           // 20kΩ/V 内阻几乎不扰动
    R.dcv_pos = +o1.pos.toFixed(3);
    R.dcv_miswire = o1.miswire;

    /* 2. 电压挡串入电路：其余元件应几乎无电流，误接被识别为 series */
    P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));   // 拆表笔
    P.wires = P.wires.filter(w => !(w.a === rx.id + ':1' && w.b === rhe.id + ':0') && !(w.a === rhe.id + ':0' && w.b === rx.id + ':1'));
    P.wires.push({ a: rx.id + ':1', b: mm.id + ':0' }, { a: mm.id + ':1', b: rhe.id + ':0' });     // 真正串联
    res = solve();
    const o2 = res.ohm;
    R.series_I = +o2.I.toFixed(6);
    R.series_I_tiny = o2.I < 0.001;
    R.series_miswire = o2.miswire;

    /* 3. 电流挡串联：读数 ≈ I（此时表已串在电路里） */
    mm.props.mode = 'dca';
    res = solve();
    const o3 = res.ohm;
    R.dca_mode = o3.mode;
    R.dca_I = +o3.I.toFixed(4);
    R.dca_Ideal = +(6 / (10 + 10 + 0.5)).toFixed(4);
    R.dca_ok = Math.abs(o3.I - R.dca_Ideal) < 0.02;
    R.dca_U = +o3.U.toFixed(4);                                // 电流挡压降 ≈ 0.05Ω×I
    R.dca_ohmlaw = +(R.dcv_U / o3.I).toFixed(2);               // U/I 反算电阻
    R.dca_ohmlaw_ok = Math.abs(R.dcv_U / o3.I - 10) < 0.8;
    R.dca_over = o3.over;

    /* 4. 电流挡跨接在电源两端：应触发短路并提示 parallel 误接 */
    P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
    P.wires.push({ a: rx.id + ':1', b: rhe.id + ':0' });                                        // 恢复主回路（拆掉表后断口要补回）
    P.wires.push({ a: mm.id + ':0', b: bat.id + ':1' }, { a: mm.id + ':1', b: bat.id + ':0' }); // 电流挡跨电源
    mm.props.dca = 3;
    res = solve();
    const o4 = res.ohm;
    R.par_short = !!res.short;
    R.par_miswire = o4 ? o4.miswire : null;

    /* 5. 电压挡超量程：6 V 电路中 2.93 V 用 2.5 V 挡 */
    P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
    mm.props.mode = 'dcv'; mm.props.dcv = 2.5;
    P.wires.push({ a: mm.id + ':0', b: rx.id + ':0' }, { a: mm.id + ':1', b: rx.id + ':1' });
    res = solve();
    R.over25_U = +res.ohm.U.toFixed(3);
    R.over25_flag = res.ohm.over;

    /* 6. 模板条件：标准序列应全部通过 */
    A.expStart('phy', 10);
    await sleep(300);
    const sw2 = P.parts.find(p => p.type === 'switch');
    const mm2 = P.parts.find(p => p.type === 'ohmmeter');
    const rx2 = P.parts.find(p => p.type === 'resistor');
    const rhe2 = P.parts.find(p => p.type === 'rheostat');
    const def = NB.catalog.phy[10];
    R.c0 = def.steps[0].c() ? 1 : 0;
    sw2.props.closed = true; P.res = A.solveCircuit(); A.renderPhy();
    R.c1 = def.steps[1].c() ? 1 : 0;
    P.mmU = P.res.ohm.U;
    mm2.props.mode = 'dca'; P.res = A.solveCircuit(); A.renderPhy();
    R.c2 = def.steps[2].c() ? 1 : 0;
    P.wires = P.wires.filter(w => !w.a.startsWith(mm2.id + ':') && !w.b.startsWith(mm2.id + ':'));
    P.wires = P.wires.filter(w => !(w.a === rx2.id + ':1' && w.b === rhe2.id + ':0') && !(w.a === rhe2.id + ':0' && w.b === rx2.id + ':1'));
    P.wires.push({ a: rx2.id + ':1', b: mm2.id + ':0' }, { a: mm2.id + ':1', b: rhe2.id + ':0' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.c3 = def.steps[3].c() ? 1 : 0;
    R.c4 = def.steps[4].c() ? 1 : 0;
    R.conds = [R.c0, R.c1, R.c2, R.c3, R.c4];
    R.warn_count = def.warns.length;

    /* 7. 回归：欧姆挡仍工作（表笔接到电阻两端、断电） */
    A.expStart('phy', 9);
    await sleep(250);
    const mm3 = P.parts.find(p => p.type === 'ohmmeter');
    const rx3 = P.parts.find(p => p.type === 'resistor');
    const sw3 = P.parts.find(p => p.type === 'switch');
    sw3.props.closed = false;
    P.wires = P.wires.filter(w => !w.a.startsWith(mm3.id + ':') && !w.b.startsWith(mm3.id + ':'));
    P.wires.push({ a: mm3.id + ':0', b: rx3.id + ':0' }, { a: mm3.id + ':1', b: rx3.id + ':1' });
    mm3.props.mode = 'ohm'; mm3.props.mult = 1; mm3.props.zeroedAt = 1;
    P.res = A.solveCircuit();
    R.reg_ohm_read = P.res.ohm && P.res.ohm.read != null ? +P.res.ohm.read.toFixed(2) : null;
    R.reg_ohm_ok = R.reg_ohm_read != null && Math.abs(R.reg_ohm_read - 10) < 0.1;
  } catch (e) {
    R.fatal = String(e && e.stack || e);
  }
  R.errs = window.__errs;
  const pre = document.createElement('pre');
  pre.id = 'T'; pre.textContent = JSON.stringify(R);
  document.body.appendChild(pre);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync(out, html);
console.log('probe →', out);
