/* mkprobe27 — v5.0 多用电表欧姆挡：调零、非线性刻度、读数、带电保护、换挡、模板 10 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe27.html';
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

    A.expStart('phy', 9);          // 用多用电表测电阻
    await sleep(300);
    const sw = P.parts.find(p => p.type === 'switch');
    const rx = P.parts.find(p => p.type === 'resistor');
    const mm = P.parts.find(p => p.type === 'ohmmeter');
    R.mm_found = !!mm;
    R.rx_ohm = rx.props.r;

    const ohm = () => { P.res = A.solveCircuit(); A.renderPhy(); return P.res.ohm; };
    const wire = (a, ta, b, tb) => P.wires.push({ a: a + ':' + ta, b: b + ':' + tb });
    const cut = id => { P.wires = P.wires.filter(w => !w.a.startsWith(id + ':') && !w.b.startsWith(id + ':')); };

    /* 1. 未接线 */
    let o = ohm();
    R.idle_connected = o.connected;

    /* 2. 短接表笔（未调零）：指针应不满偏 */
    wire(mm.id, 0, mm.id, 1);
    o = ohm();
    R.short_shorted = o.shorted;
    R.short_pos_raw = +o.pos.toFixed(3);
    R.short_not_full = o.pos < 0.95;               // 未调零 → 不满偏

    /* 3. 调零后短接：满偏 */
    mm.props.zeroedAt = 1;
    o = ohm();
    R.zero_pos = +o.pos.toFixed(3);
    R.zero_full = Math.abs(o.pos - 1) < 0.02;
    R.zero_read_zero = o.read != null && Math.abs(o.read) < 0.3;

    /* 4. 表笔接到 10 Ω 电阻两端：读数 10 Ω */
    cut(mm.id);
    wire(mm.id, 0, rx.id, 0); wire(mm.id, 1, rx.id, 1);
    o = ohm();
    R.meas_connected = o.connected;
    R.meas_read = o.read == null ? null : +o.read.toFixed(2);
    R.meas_ok = o.read != null && Math.abs(o.read - 10) < 0.05;
    R.meas_pos = +o.pos.toFixed(3);
    R.meas_mid_band = o.pos > 0.35 && o.pos < 0.75;   // 指针在中值附近

    /* 5. 带电测量：闭合开关 → 读数无效（live） */
    sw.props.closed = true;
    o = ohm();
    R.live_flag = o.live;
    sw.props.closed = false;
    o = ohm();
    R.live_cleared = !o.live;

    /* 6. 未调零误差：读数偏大 */
    mm.props.zeroedAt = 0;
    o = ohm();
    R.nozero_read = +o.read.toFixed(2);
    R.nozero_bias_up = o.read > 10.5;              // 未调零 → 偏大

    /* 7. 换挡 ×10 再调零：读数仍 10 Ω，但指针偏右（应换小倍率） */
    mm.props.mult = 10; mm.props.zeroedAt = 10;
    o = ohm();
    R.m10_read = +o.read.toFixed(2);
    R.m10_ok = Math.abs(o.read - 10) < 0.3;
    R.m10_band = o.band || 'mid';

    /* 8. 开路：表笔开一路 → 不接通 */
    cut(mm.id); wire(mm.id, 0, rx.id, 0);
    o = ohm();
    R.open_connected = o.connected;

    /* 9. 模板条件（回到标准操作序列） */
    A.expStart('phy', 9);
    await sleep(250);
    const sw2 = P.parts.find(p => p.type === 'switch');
    const mm2 = P.parts.find(p => p.type === 'ohmmeter');
    const rx2 = P.parts.find(p => p.type === 'resistor');
    const def = NB.catalog.phy[9];
    R.conds_step0 = def.steps[0].c() ? 1 : 0;      // 初始开关闭合 → 0
    sw2.props.closed = false;
    R.conds_step1 = def.steps[1].c() ? 1 : 0;      // ×1 挡成立 → 1
    P.wires.push({ a: mm2.id + ':0', b: mm2.id + ':1' });
    mm2.props.zeroedAt = 1;
    P.res = A.solveCircuit();
    R.conds_step2 = def.steps[2].c() ? 1 : 0;      // 短接+调零 → 1
    P.wires = P.wires.filter(w => !(w.a.startsWith(mm2.id + ':') && w.b.startsWith(mm2.id + ':')));
    P.wires.push({ a: mm2.id + ':0', b: rx2.id + ':0' }, { a: mm2.id + ':1', b: rx2.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.conds_step3 = def.steps[3].c() ? 1 : 0;
    R.conds_step4 = def.steps[4].c() ? 1 : 0;
    R.conds = [R.conds_step0, R.conds_step1, R.conds_step2, R.conds_step3, R.conds_step4];
    R.warn_count = def.warns.length;

    /* 10. 回归：内阻模板仍可用 */
    A.expStart('phy', 8);
    await sleep(200);
    const sw3 = P.parts.find(p => p.type === 'switch'); sw3.props.closed = true;
    P.res = A.solveCircuit(); A.renderPhy();
    R.reg_emf_U = +P.res.battU.toFixed(2);
    R.reg_ohm_null = P.res.ohm === null;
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
