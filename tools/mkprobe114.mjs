/* mkprobe114.mjs — 调试：木炭还原氧化铜 导管导气为何不到石灰水 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(300);
    const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('木炭还原氧化铜') === 0);
    A.expStart('chem', i1);
    const snap = tag => {
      const t = S.C.items.filter(v => v.kind === 'tube')[0];
      const tb = S.C.items.filter(v => v.kind === 'tube')[1];
      const h = S.C.items.filter(v => v.kind === 'hose')[0];
      out[tag] = {
        h: h ? { a: h.a, b: h.b, flow: h.flow || 0 } : null,
        t: t ? { id: t.id, gas: !!t.gas, gt: t.gasType || null, heat: !!t.heating, temp: Math.round(t.temp || 0), solids: Object.keys(t.solids), sol: Object.keys(t.solutes) } : null,
        tb: tb ? { id: tb.id, sol: Object.keys(tb.solutes), precip: Object.keys(tb.precip), v: (tb.vol || 0).toFixed(1) } : null,
        step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1
      };
    };
    await sleep(2000); snap('t2');
    await sleep(4000); snap('t6');
    await sleep(4000); snap('t10');
    await sleep(6000); snap('t16');
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe114.html', page);
console.log('ok');
