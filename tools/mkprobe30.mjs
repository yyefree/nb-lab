/* mkprobe30 — 诊断：通断挡测烧断灯泡时指针坐标与 pos 是否一致 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const script = `
<script>
setTimeout(async () => {
  const R = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const NB = window.NB, A = NB.api, P = NB.state.P;
    A.expStart('phy', 11); await sleep(400);
    const sw = P.parts.find(p => p.type === 'switch');
    const bulb = P.parts.find(p => p.type === 'bulb');
    const mm = P.parts.find(p => p.type === 'ohmmeter');
    sw.props.closed = false; mm.props.mode = 'cont'; mm.props.mechErr = 0;
    P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
    P.wires.push({ a: mm.id + ':0', b: bulb.id + ':0' }, { a: mm.id + ':1', b: bulb.id + ':1' });
    P.res = A.solveCircuit(); A.renderPhy();
    R.pos = P.res.ohm.pos; R.rx = P.res.ohm.rx; R.mode = P.res.ohm.mode;
    const svg = document.querySelector('#phy-svg');
    const g = [...svg.querySelectorAll('.part-g')].find(n => n.dataset.type === 'ohmmeter');
    const lines = [...g.querySelectorAll('line')].filter(l => l.getAttribute('stroke-width') === '1.8');
    R.line = lines.length ? lines[0].getAttribute('x2') + ',' + lines[0].getAttribute('y2') : null;
    R.ver = NB.version;
  } catch (e) { R.fatal = String(e.stack || e); }
  const pre = document.createElement('pre'); pre.id = 'T'; pre.textContent = JSON.stringify(R);
  document.body.appendChild(pre);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe30.html', html);
console.log('probe30 ok');
