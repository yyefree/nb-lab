import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html','utf8');
const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r=>setTimeout(r,ms));
  const A = window.NB.api, P = window.NB.state.P;
  document.querySelector('.tab[data-view="phy"]').click(); await sleep(200);
  A.preset('series', true); await sleep(400);
  const out = { parts: P.parts.map(p=>p.id+':'+p.type), res: A.solveCircuit().branch, wires: P.wires.map(w=>w.a+'→'+w.b), resNow: P.res && Object.keys(P.res.branch), st: P.res && P.res.branch };
  const pre = document.createElement('pre'); pre.id='T'; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
}, 600);
</script>`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe56.html', html);
