/* mkprobe125.mjs — 降温结晶状态排查 */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const d = NB.catalog.chem.find(x => x.name === '降温结晶：热溶冷析，提纯硝酸钾');
    NB.state.C.items = []; NB.state.C.log = [];
    d.build();
    const bk = NB.state.C.items.find(v => v.kind === 'beaker');
    out.afterBuild = { vol: bk.vol, sol: +(bk.solutes.kno3 || 0).toFixed(2), sd: +(bk.solids.kno3 || 0).toFixed(2), temp: bk.temp, heating: !!bk.heating };
    bk.temp = 100; bk.heating = true;
    A.addReagent(bk, 'h2o');
    out.afterHot = { vol: bk.vol, sol: +(bk.solutes.kno3 || 0).toFixed(2), sd: +(bk.solids.kno3 || 0).toFixed(2) };
    NB.state.C.items = NB.state.C.items.filter(x => x.kind !== 'lamp');
    bk.heating = false; bk.temp = 34;
    const snap = [];
    for (let i = 0; i < 12; i++) {
      await sleep(950);
      snap.push({ t: Math.round(bk.temp), sol: +(bk.solutes.kno3 || 0).toFixed(2), sd: +(bk.solids.kno3 || 0).toFixed(2), cr: +(bk.cryst || 0).toFixed(2), heat: !!bk.heating });
    }
    out.snap = snap;
    out.logs = NB.state.C.log.map(x => (x.t || '').replace(/<[^>]+>/g, '').slice(0, 40));
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(out);
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe125.html', page);
console.log('ok');
