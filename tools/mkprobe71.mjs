/* mkprobe71 — 诊断：为什么 bat.0/res.0 + bat.1/res.1 两条线不成回路 */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
window.__err = [];
window.addEventListener('error', e => window.__err.push(String(e.message)));
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    await sleep(250);
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(120);
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0; S.P.hopFlip = null;
    const bat = A.addPart('battery'), res = A.addPart('resistor');
    out.batId = bat && bat.id; out.resId = res && res.id;
    out.batType = bat && bat.type;
    bat.x = 40; bat.y = 60; res.x = 600; res.y = 460;
    S.P.wires.push({ a: A.key(bat.id, 0), b: A.key(res.id, 0) });
    S.P.wires.push({ a: A.key(bat.id, 1), b: A.key(res.id, 1) });
    A.solveCircuit();
    out.w0 = S.P.wires[0]; out.w1 = S.P.wires[1];
    out.res = JSON.parse(JSON.stringify(S.P.res || {}));
    out.resI = S.P.res && S.P.res.branch;
    /* 用最简单直连再试：不改坐标，直接 addPart 后立刻连线 */
    S.P.parts.length = 0; S.P.wires.length = 0;
    const b2 = A.addPart('battery'), r2 = A.addPart('resistor');
    S.P.wires.push({ a: A.key(b2.id, 0), b: A.key(r2.id, 0) });
    S.P.wires.push({ a: A.key(b2.id, 1), b: A.key(r2.id, 1) });
    A.solveCircuit();
    out.plainRes = JSON.parse(JSON.stringify(S.P.res || {}));
    out.ver = window.NB.version; out.err = window.__err.slice(0, 5);
    document.getElementById('T').textContent = JSON.stringify(out);
  } catch (ex) {
    document.getElementById('T').textContent = JSON.stringify({ fatal: String(ex && ex.stack || ex) });
  }
}, 900);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('probe71.html', html.replace('</body>', inject + '</body>'));
console.log('probe71.html 已生成');
