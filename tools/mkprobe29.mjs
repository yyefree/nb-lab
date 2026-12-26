/* mkprobe29 — v5.2 通断蜂鸣挡 + 机械调零 + 烧断灯丝（模板 12 用多用电表检查电路故障） */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe29.html';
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

    A.expStart('phy', 11);              // 用多用电表检查电路故障
    await sleep(350);
    const sw = P.parts.find(p => p.type === 'switch');
    const bulb = P.parts.find(p => p.type === 'bulb');
    const rx = P.parts.find(p => p.type === 'resistor');
    const mm = P.parts.find(p => p.type === 'ohmmeter');
    const def = NB.catalog.phy[11];
    const solve = () => { P.res = A.solveCircuit(); A.renderPhy(); return P.res; };

    R.bulb_burned = !!bulb.props.burned;
    R.mm_mode0 = mm.props.mode;
    R.mech0 = mm.props.mechErr;

    /* 1. 机械零位偏差：未校零时指针整体偏移 */
    sw.props.closed = false;
    P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
    P.wires.push({ a: mm.id + ':0', b: rx.id + ':0' }, { a: mm.id + ':1', b: rx.id + ':1' });
    let res = solve();
    let o = res.ohm;
    R.mech_pos = +o.pos.toFixed(3);
    R.mech_ok0 = o.mechOk;
    R.mech_read = +o.read.toFixed(2);        // 含 6 % 偏移后的读数（应偏大）

    /* 2. 校零后重测：读数回到 10 Ω 附近 */
    mm.props.mechErr = 0;
    res = solve(); o = res.ohm;
    R.fixed_pos = +o.pos.toFixed(3);
    R.fixed_read = +o.read.toFixed(2);
    R.fixed_ok = Math.abs(o.read - 10) < 0.6 && o.mechOk;

    /* 3. 通断挡：定值电阻 10 Ω 判导通并蜂鸣 */
    mm.props.mode = 'cont';
    res = solve(); o = res.ohm;
    R.cont_mode = o.mode;
    R.cont_beep = !!o.beep;
    R.cont_pos = +o.pos.toFixed(4);
    R.cont_read = o.read == null ? null : +o.read.toFixed(1);
    R.c3 = def.steps[2].c() ? 1 : 0;

    /* 4. 通断挡：灯泡灯丝断 → 不蜂鸣、读数 OL */
    P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
    P.wires.push({ a: mm.id + ':0', b: bulb.id + ':0' }, { a: mm.id + ':1', b: bulb.id + ':1' });
    res = solve(); o = res.ohm;
    R.bulb_beep = !!o.beep;
    R.bulb_ol = o.read == null;
    R.bulb_rx = o.rx;
    R.bulb_pos = +o.pos.toFixed(4);          // 断路灯泡应指左端（≈0）
    R.rx_pos = +R.cont_pos.toFixed(4);

    /* 5. 通断挡：两表笔短接 → 蜂鸣 */
    P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
    P.wires.push({ a: mm.id + ':0', b: mm.id + ':1' });
    res = solve(); o = res.ohm;
    R.short_beep = !!o.beep;
    R.short_shorted = !!o.shorted;

    /* 6. 通电时通断挡带电告警 */
    const bob = P.parts.find(p => p.type === 'bulb');
    bob.props.burned = false;
    sw.props.closed = true;
    P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
    P.wires.push({ a: mm.id + ':0', b: bob.id + ':0' }, { a: mm.id + ':1', b: bob.id + ':1' });
    res = solve(); o = res.ohm;
    R.live_warn = !!o.live;
    bob.props.burned = true;

    /* 7. 电路里的烧断灯泡：回路几乎无电流，灯泡不亮 */
    sw.props.closed = true;
    P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
    res = solve();
    R.diag_ok = res.ok; R.diag_short = !!res.short;
    R.diag_branch = Object.keys(res.branch || {});
    R.diag_wires = P.wires.length;
    R.burned_I = +(res.branch[bob.id] ? res.branch[bob.id].I : 0).toFixed(9);
    R.burned_dark = Math.abs(res.branch[bob.id] ? res.branch[bob.id].P : 0) < 0.01;

    /* 8. 把灯丝修好（burned=false）后灯泡恢复点亮 */
    bob.props.burned = false;
    res = solve();
    R.fixed_I = +(res.branch[bob.id] ? res.branch[bob.id].I : 0).toFixed(4);
    R.fixed_lit = (res.branch[bob.id] ? res.branch[bob.id].P : 0) > 0.2;

    /* 9. 模板 12 标准流程：5 步全通过 */
    A.expStart('phy', 11);
    await sleep(300);
    const sw2 = P.parts.find(p => p.type === 'switch');
    const bul2 = P.parts.find(p => p.type === 'bulb');
    const rx2 = P.parts.find(p => p.type === 'resistor');
    const mm2 = P.parts.find(p => p.type === 'ohmmeter');
    const d2 = NB.catalog.phy[11];
    R.c0 = d2.steps[0].c() ? 1 : 0;                       // 开关断开
    mm2.props.mechErr = 0; P.res = A.solveCircuit(); A.renderPhy();
    R.c1 = d2.steps[1].c() ? 1 : 0;                       // 机械调零
    mm2.props.mode = 'cont';
    P.wires = P.wires.filter(w => !w.a.startsWith(mm2.id + ':') && !w.b.startsWith(mm2.id + ':'));
    P.wires.push({ a: mm2.id + ':0', b: mm2.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.c2 = d2.steps[2].c() ? 1 : 0;                       // 短接自检
    P.wires = P.wires.filter(w => !w.a.startsWith(mm2.id + ':') && !w.b.startsWith(mm2.id + ':'));
    P.wires.push({ a: mm2.id + ':0', b: rx2.id + ':0' }, { a: mm2.id + ':1', b: rx2.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.c3b = d2.steps[3].c() ? 1 : 0;                      // 电阻导通
    P.wires = P.wires.filter(w => !w.a.startsWith(mm2.id + ':') && !w.b.startsWith(mm2.id + ':'));
    P.wires.push({ a: mm2.id + ':0', b: bul2.id + ':0' }, { a: mm2.id + ':1', b: bul2.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.c4 = d2.steps[4].c() ? 1 : 0;                       // 灯泡断路
    R.conds = [R.c0, R.c1, R.c2, R.c3b, R.c4];
    R.warn_count = d2.warns.length;

    /* 10. 回归：欧姆挡与电压挡仍正常 */
    A.expStart('phy', 9);
    await sleep(250);
    const mm3 = P.parts.find(p => p.type === 'ohmmeter');
    const rx3 = P.parts.find(p => p.type === 'resistor');
    P.parts.find(p => p.type === 'switch').props.closed = false;
    P.wires = P.wires.filter(w => !w.a.startsWith(mm3.id + ':') && !w.b.startsWith(mm3.id + ':'));
    P.wires.push({ a: mm3.id + ':0', b: rx3.id + ':0' }, { a: mm3.id + ':1', b: rx3.id + ':1' });
    mm3.props.mode = 'ohm'; mm3.props.mult = 1; mm3.props.zeroedAt = 1; mm3.props.mechErr = 0;
    P.res = A.solveCircuit();
    R.reg_ohm = P.res.ohm && P.res.ohm.read != null ? +P.res.ohm.read.toFixed(2) : null;
    A.expStart('phy', 10);
    await sleep(250);
    P.parts.find(p => p.type === 'switch').props.closed = true;
    P.res = A.solveCircuit();
    R.reg_dcv = +(P.res.ohm.U || 0).toFixed(3);
    R.reg_dcv_ok = Math.abs(P.res.ohm.U - 2.927) < 0.05;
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
