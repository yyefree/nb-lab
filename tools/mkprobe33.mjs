/* mkprobe33 — v5.4 交流电压挡：电源求解 / 交流挡读数与换挡 / 串并联误接 / 模板14 五步满分 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const script = `
<script>
setTimeout(async () => {
  const R = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const NB = window.NB, A = NB.api, P = NB.state.P;

    /* ---- 1. 预设交流电路 ---- */
    A.preset('ac');
    let ac = P.parts.find(p => p.type === 'acsource');
    let mm = P.parts.find(p => p.type === 'ohmmeter');
    R.ac = { rms: ac.props.rms, f: ac.props.freq, r: ac.props.r };
    R.circ = { ok: P.res.ok, active: P.res.active, E: +P.res.battE.toFixed(3), U: +P.res.battU.toFixed(3), I: +P.res.battI.toFixed(4) };
    R.acv = { mode: P.res.ohm.mode, full: P.res.ohm.full, U: +P.res.ohm.U.toFixed(3), pos: +P.res.ohm.pos.toFixed(3), over: P.res.ohm.over };

    /* ---- 2. 换 250V 挡：位置缩到 1/25，读数不变 ---- */
    mm.props.acv = 250; P.res = A.solveCircuit(); A.renderPhy();
    R.acv250 = { U: +P.res.ohm.U.toFixed(3), pos: +P.res.ohm.pos.toFixed(4), over: P.res.ohm.over };
    mm.props.acv = 10;

    /* ---- 3. 交流挡串联接入：应判 miswire=series ---- */
    const sw = P.parts.find(p => p.type === 'switch');
    const keep = w => !w.a.includes(String(mm.id) + ':') && !w.b.includes(String(mm.id) + ':');
    P.wires = P.wires.filter(keep);
    P.wires = P.wires.filter(w => !(w.a === ac.id + ':1' && w.b === sw.id + ':0') && !(w.b === ac.id + ':1' && w.a === sw.id + ':0'));
    P.wires.push({ a: ac.id + ':1', b: mm.id + ':0' }, { a: mm.id + ':1', b: sw.id + ':0' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.series = { U: +P.res.ohm.U.toFixed(3), miswire: P.res.ohm.miswire, dead: P.parts.filter(p => p.type === 'resistor').map(r => +(P.res.branch[r.id] ? P.res.branch[r.id].I : 0).toFixed(6)) };

    /* ---- 4. 表笔彼此短接成 shunt 情形（不该误报 series） ---- */
    A.preset('ac');
    ac = P.parts.find(p => p.type === 'acsource'); mm = P.parts.find(p => p.type === 'ohmmeter');
    P.wires = P.wires.filter(keep);
    P.wires.push({ a: mm.id + ':0', b: ac.id + ':1' }, { a: mm.id + ':1', b: ac.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.shunt = { U: +P.res.ohm.U.toFixed(4), miswire: P.res.ohm.miswire, over: P.res.ohm.over };

    /* ---- 5. 模板 14：按真实节奏推 5 步 ---- */
    A.expStart('phy', 13);
    await sleep(500);
    const rd = () => {
      const b = document.querySelector('#phy-steps');
      return { sc: b ? (b.querySelector('.sc') || {}).textContent : null,
               txt: b ? (b.querySelector('.st-txt') || {}).textContent : null,
               dots: b ? [...b.querySelectorAll('.st-dots i')].map(n => n.className).join('|') : null };
    };
    const snap = [];
    snap.push(JSON.parse(JSON.stringify(rd())));
    const mm3 = P.parts.find(p => p.type === 'ohmmeter');
    const sw3 = P.parts.find(p => p.type === 'switch');
    R.t14init = { mode: mm3.props.mode, acv: mm3.props.acv, closed: sw3.props.closed, U: P.res.ohm && P.res.ohm.U };

    mm3.props.mode = 'acv'; P.res = A.solveCircuit(); A.renderPhy(); await sleep(900);
    snap.push(JSON.parse(JSON.stringify(rd())));
    mm3.props.acv = 10; P.res = A.solveCircuit(); A.renderPhy(); await sleep(900);
    snap.push(JSON.parse(JSON.stringify(rd())));
    sw3.props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); await sleep(900);
    snap.push(JSON.parse(JSON.stringify(rd())));
    await sleep(900);
    snap.push(JSON.parse(JSON.stringify(rd())));
    R.t14 = { U: +P.res.ohm.U.toFixed(3), over: P.res.ohm.over, pos: +P.res.ohm.pos.toFixed(3) };
    mm3.props.acv = 250; P.res = A.solveCircuit(); A.renderPhy(); await sleep(1800);
    snap.push(JSON.parse(JSON.stringify(rd())));
    R.t14b = { acv: mm3.props.acv, U: +P.res.ohm.U.toFixed(3), over: P.res.ohm.over, pos: +P.res.ohm.pos.toFixed(4) };
    R.snap = snap.map(s => s.sc + ' / ' + s.dots);

    R.ver = NB.version;
  } catch (e) { R.fatal = String(e.stack || e); }
  const pre = document.createElement('pre'); pre.id = 'T'; pre.textContent = JSON.stringify(R);
  document.body.appendChild(pre);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe33.html', html);
console.log('probe33 ok');
