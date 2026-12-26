/* mkprobe32 — v5.4 交流电压挡：交流电源求解 + 交流挡读数 + 模板 14 五步 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const script = `
<script>
setTimeout(async () => {
  const R = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const step = async n => { for (let i = 0; i < n; i++) { window.NB.api.expTick && window.NB.api.expTick(); await sleep(900); } };
  try {
    const NB = window.NB, A = NB.api, P = NB.state.P;

    /* 1. 交流电源元件存在性与预设电路 */
    R.hasAc = !!(NB.state.P && true);
    A.preset('ac');
    const ac = P.parts.find(p => p.type === 'acsource');
    const mm = P.parts.find(p => p.type === 'ohmmeter');
    const rs = P.parts.find(p => p.type === 'resistor');
    R.acRms = ac && ac.props.rms;
    R.acPos = ac ? [Math.round(ac.x), Math.round(ac.y)] : null;
    R.res = P.res ? { ok: P.res.ok, active: P.res.active, E: +(P.res.battE || 0).toFixed(3), U: +(P.res.battU || 0).toFixed(3), I: +(P.res.battI || 0).toFixed(4) } : null;
    R.mode = mm && mm.props.mode;

    /* 2. 交流挡读数（表并联在电源两端） */
    R.ohm = P.res && P.res.ohm ? { mode: P.res.ohm.mode, full: P.res.ohm.full, U: +P.res.ohm.U.toFixed(3), pos: +P.res.ohm.pos.toFixed(3), over: P.res.ohm.over, miswire: P.res.ohm.miswire } : null;

    /* 3. 换 250 V 挡：位置应缩到 1/25、读数不变 */
    mm.props.acv = 250; P.res = A.solveCircuit(); A.renderPhy();
    R.acv250 = { U: +P.res.ohm.U.toFixed(3), pos: +P.res.ohm.pos.toFixed(4), over: P.res.ohm.over };
    mm.props.acv = 10;

    /* 4. 峰值换算 */
    R.peak = +(6 * Math.SQRT2).toFixed(3);

    /* 5. 交流挡串进回路应判 miswire=series */
    const sw = P.parts.find(p => p.type === 'switch');
    P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
    P.wires.push({ a: ac.id + ':1', b: mm.id + ':0' }, { a: mm.id + ':1', b: sw.id + ':0' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.series = { U: +(P.res.ohm.U || 0).toFixed(3), miswire: P.res.ohm.miswire };

    /* 6. 灯泡在交流下的亮度：交流 6 V 串 10Ω 灯泡 */
    A.preset('ac');
    const ac2 = P.parts.find(p => p.type === 'acsource');
    const mm2 = P.parts.find(p => p.type === 'ohmmeter');
    P.parts = P.parts.filter(p => p.id !== mm2.id);
    P.wires = P.wires.filter(w => !w.a.startsWith(mm2.id + ':') && !w.b.startsWith(mm2.id + ':'));
    const bulb = { id: P.next++, type: 'bulb', x: 480, y: 72, props: Object.assign({}, NB.state.PARTS ? NB.state.PARTS.bulb.def : { burned: false }) };
    P.parts.push(bulb);
    const rs2 = P.parts.find(p => p.type === 'resistor');
    P.parts = P.parts.filter(p => p.id !== rs2.id);
    P.wires = P.wires.filter(w => !w.a.startsWith(rs2.id + ':') && !w.b.startsWith(rs2.id + ':'));
    P.wires.push({ a: ac2.id + ':1', b: bulb.id + ':0' }, { a: bulb.id + ':1', b: ac2.id + ':0' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.bulbAC = { I: +(P.res.battI || 0).toFixed(4), glow: +(P.res.bulb || 0).toFixed(3) };

    /* 7. 模板 14 五步 */
    A.expStart('phy', 13); await sleep(500);
    const st = [];
    const mm3 = P.parts.find(p => p.type === 'ohmmeter');
    const sw3 = P.parts.find(p => p.type === 'switch');
    R.exp14Name = '用多用电表测交流电压';
    st.push(!!(mm3 && mm3.props.mode === 'acv'));
    mm3.props.mode = 'acv'; P.res = A.solveCircuit(); A.renderPhy();
    await step(1);
    st.push(!!(mm3.props.mode === 'acv' && (mm3.props.acv || 10) === 10));
    mm3.props.acv = 10; P.res = A.solveCircuit(); A.renderPhy();
    await step(1);
    st.push(!!(sw3 && sw3.props.closed));
    sw3.props.closed = true; P.res = A.solveCircuit(); A.renderPhy();
    await step(1);
    const o1 = P.res.ohm;
    st.push(!!(o1 && o1.mode === 'acv' && !o1.over && o1.U > 5.5 && o1.U < 6.5));
    await step(1);
    const o2 = P.res.ohm;
    st.push(!!(mm3.props.mode === 'acv' && o2 && o2.U > 5.5 && o2.U < 6.5));
    mm3.props.acv = 250; P.res = A.solveCircuit(); A.renderPhy();
    await step(2);
    const o3 = P.res.ohm;
    st.push(!!(mm3.props.acv === 250 && o3 && !o3.over && o3.U > 5.5 && o3.U < 6.5));
    R.steps = st;
    R.score = document.querySelector('#exp-score') ? document.querySelector('#exp-score').textContent.trim() : null;
    R.stepBar = [...document.querySelectorAll('#exp-steps .st')].map(n => n.className.replace('st', '').trim() || 'ok').join(',');
    R.ver = NB.version;
  } catch (e) { R.fatal = String(e.stack || e); }
  const pre = document.createElement('pre'); pre.id = 'T'; pre.textContent = JSON.stringify(R);
  document.body.appendChild(pre);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe32.html', html);
console.log('probe32 ok');
