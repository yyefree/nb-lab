/* 电表量程接线柱探针 */
import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8');
const inject = `<script>window.__errs=[];window.addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));</script>`;
const probe = `
<script type="module">
const sleep = ms => new Promise(r => setTimeout(r, ms));
setTimeout(async function () {
  const T = {};
  try {
    const NB = window.NB, P = NB.state.P, api = NB.api;
    document.querySelector('.tab[data-view="phy"]').click();
    api.preset('series', true);
    await sleep(200);
    const am = P.parts.find(p => p.type === 'ammeter');
    T.amId = am.id;
    T.rangeBefore = am.props.range;
    T.I = +Math.abs(P.res.branch[am.id].I).toFixed(4);
    T.wireKeys = P.wires.filter(w => String(w.a).indexOf(am.id + ':') === 0 || String(w.b).indexOf(am.id + ':') === 0)
      .map(w => w.a + ' | ' + w.b);
    // 把接在 0 号量程柱上的导线改到 3A 柱（index 2）
    P.wires.forEach(w => ['a', 'b'].forEach(k => {
      if (String(w[k]) === am.id + ':0') w[k] = am.id + ':2';
    }));
    P.res = api.solveCircuit();
    api.renderPhy();
    T.rangeAfter = P.parts.find(p => p.type === 'ammeter').props.range;
    T.IAfter = +Math.abs(P.res.branch[am.id].I).toFixed(4);
    // 并联：看干路电流是否超 0.6A 量程
    api.preset('parallel', true);
    await sleep(200);
    const am2 = P.parts.find(p => p.type === 'ammeter');
    const vm = P.parts.find(p => p.type === 'voltmeter');
    T.parI = am2 ? +Math.abs(P.res.branch[am2.id].I).toFixed(4) : null;
    T.parRange = am2 ? am2.props.range : null;
    T.vmRange = vm ? vm.props.range : null;
    T.vmI = vm ? +Math.abs(P.res.branch[vm.id].U).toFixed(3) : null;
    T.errs = window.__errs;
    document.body.insertAdjacentHTML('beforeend', '<pre id="T">' + JSON.stringify(T) + '</pre>');
  } catch (e) {
    T.fatal = String(e && e.stack || e);
    T.errs = window.__errs;
    document.body.insertAdjacentHTML('beforeend', '<pre id="T">' + JSON.stringify(T) + '</pre>');
  }
}, 1200);
</script>
`;
fs.writeFileSync('_probe17.html', html.replace('</head>', inject + '</head>').replace('</body>', probe + '</body>'));
console.log('_probe17.html 已生成');
