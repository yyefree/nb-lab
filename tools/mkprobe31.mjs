/* mkprobe31 — v5.3 蜂鸣音模块 + 模板 13「正确选择欧姆挡的倍率」 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe31.html';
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
    R.has_audio = typeof window.AudioContext !== 'undefined' || typeof window.webkitAudioContext !== 'undefined';

    A.expStart('phy', 12);
    await sleep(350);
    const mm = P.parts.find(p => p.type === 'ohmmeter');
    const rx = P.parts.find(p => p.type === 'resistor');
    const def = NB.catalog.phy[12];
    R.rx_ohm = rx.props.r;
    R.wires0 = P.wires.length;

    /* 1. ×1 挡（未调零）：1 kΩ 指针应挤左端 → band='high' */
    let o = P.res && P.res.ohm;
    R.x1_pos = +o.pos.toFixed(4);
    R.x1_band = o.band || null;
    R.x1_read = o.read == null ? null : Math.round(o.read);

    /* 2. ×1 挡调零后仍挤左端 */
    mm.props.zeroedAt = 1;
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.x1z_pos = +o.pos.toFixed(4);
    R.x1z_band = o.band || null;
    R.c0 = def.steps[0].c() ? 1 : 0;
    R.c1 = def.steps[1].c() ? 1 : 0;

    /* 3. 换 ×100：中值 1500 Ω，指针落 60%，读数 1.0 kΩ */
    mm.props.mult = 100;
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.x100_pos = +o.pos.toFixed(3);
    R.x100_band = o.band || null;
    R.x100_read = o.read == null ? null : Math.round(o.read);
    R.x100_zeroed = o.zeroed;               /* 换挡后调零失效 */
    R.c2 = def.steps[2].c() ? 1 : 0;

    /* 4. ×100 重新调零 → 读数仍 1000 Ω 但状态已校准 */
    mm.props.zeroedAt = 100;
    P.res = A.solveCircuit(); A.renderPhy();
    o = P.res.ohm;
    R.c3 = def.steps[3].c() ? 1 : 0;
    R.c4 = def.steps[4].c() ? 1 : 0;
    R.conds = [R.c0, R.c1, R.c2, R.c3, R.c4];
    R.x100z_read = Math.round(o.read);

    /* 5. 通断挡蜂鸣时，渲染层应调用音频同步（不报错即可） */
    A.expStart('phy', 11);
    await sleep(300);
    const mm2 = P.parts.find(p => p.type === 'ohmmeter');
    const rx2 = P.parts.find(p => p.type === 'resistor');
    mm2.props.mode = 'cont'; mm2.props.mechErr = 0;
    P.parts.find(p => p.type === 'switch').props.closed = false;
    P.wires = P.wires.filter(w => !w.a.startsWith(mm2.id + ':') && !w.b.startsWith(mm2.id + ':'));
    P.wires.push({ a: mm2.id + ':0', b: rx2.id + ':0' }, { a: mm2.id + ':1', b: rx2.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.beep_on = !!(P.res.ohm && P.res.ohm.beep);
    /* 断开：不蜂鸣 */
    P.wires = P.wires.filter(w => !w.a.startsWith(mm2.id + ':') && !w.b.startsWith(mm2.id + ':'));
    P.res = A.solveCircuit(); A.renderPhy();
    R.beep_off = !(P.res.ohm && P.res.ohm.beep);

    /* 6. 回归：v5.2 故障模板 5 步 */
    A.expStart('phy', 11);
    await sleep(300);
    const sw3 = P.parts.find(p => p.type === 'switch');
    const bul3 = P.parts.find(p => p.type === 'bulb');
    const rx3 = P.parts.find(p => p.type === 'resistor');
    const mm3 = P.parts.find(p => p.type === 'ohmmeter');
    const d3 = NB.catalog.phy[11];
    const r3 = [];
    r3.push(d3.steps[0].c() ? 1 : 0);
    mm3.props.mechErr = 0; P.res = A.solveCircuit(); r3.push(d3.steps[1].c() ? 1 : 0);
    mm3.props.mode = 'cont';
    P.wires = P.wires.filter(w => !w.a.startsWith(mm3.id + ':') && !w.b.startsWith(mm3.id + ':'));
    P.wires.push({ a: mm3.id + ':0', b: mm3.id + ':1' });
    P.res = A.solveCircuit(); r3.push(d3.steps[2].c() ? 1 : 0);
    P.wires = P.wires.filter(w => !w.a.startsWith(mm3.id + ':') && !w.b.startsWith(mm3.id + ':'));
    P.wires.push({ a: mm3.id + ':0', b: rx3.id + ':0' }, { a: mm3.id + ':1', b: rx3.id + ':1' });
    P.res = A.solveCircuit(); r3.push(d3.steps[3].c() ? 1 : 0);
    P.wires = P.wires.filter(w => !w.a.startsWith(mm3.id + ':') && !w.b.startsWith(mm3.id + ':'));
    P.wires.push({ a: mm3.id + ':0', b: bul3.id + ':0' }, { a: mm3.id + ':1', b: bul3.id + ':1' });
    P.res = A.solveCircuit(); r3.push(d3.steps[4].c() ? 1 : 0);
    R.reg_v52 = r3;

    /* 7. 回归：v5.1 电压/电流挡 */
    A.expStart('phy', 10);
    await sleep(300);
    P.parts.find(p => p.type === 'switch').props.closed = true;
    P.res = A.solveCircuit();
    R.reg_dcv = +(P.res.ohm.U || 0).toFixed(3);
    R.reg_ok = Math.abs(P.res.ohm.U - 2.927) < 0.05;

    /* 8. 回归：欧姆挡 ×1 测 10 Ω */
    A.expStart('phy', 9);
    await sleep(300);
    const mm4 = P.parts.find(p => p.type === 'ohmmeter');
    const rx4 = P.parts.find(p => p.type === 'resistor');
    P.parts.find(p => p.type === 'switch').props.closed = false;
    P.wires = P.wires.filter(w => !w.a.startsWith(mm4.id + ':') && !w.b.startsWith(mm4.id + ':'));
    P.wires.push({ a: mm4.id + ':0', b: rx4.id + ':0' }, { a: mm4.id + ':1', b: rx4.id + ':1' });
    mm4.props.mult = 1; mm4.props.zeroedAt = 1; mm4.props.mechErr = 0;
    P.res = A.solveCircuit();
    R.reg_ohm = P.res.ohm && P.res.ohm.read != null ? +P.res.ohm.read.toFixed(2) : null;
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
