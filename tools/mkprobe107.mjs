/* mkprobe107.mjs — v5.64 探针：铁生锈条件 / 食盐水加速 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const T = n => S.C.items.filter(v => v.na === n);
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(300);
    out.chemCount = NB.catalog.chem.length;

    /* —— 1. 三支试管对照 —— */
    const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('铁生锈的条件') === 0);
    out.tpl1 = i1;
    A.expStart('chem', i1); await sleep(1200);
    out.s1 = { step: S.EXP ? S.EXP.step : -1, tubes: S.C.items.filter(v=>v.kind==='tube').length,
      dryFe: !!(T('干燥')[0] && (T('干燥')[0].solids.fe||0) > 0) };
    const tb = T('水')[0], tc = T('食盐水')[0];
    A.addReagent(tb, 'h2o'); A.addReagent(tc, 'h2o'); A.addReagent(tc, 'nacl', 2);
    await sleep(1200);
    out.s2 = { step: S.EXP ? S.EXP.step : -1, volB: tb.vol, volC: tc.vol, saltC: tc.solutes.nacl };
    await sleep(7000);
    out.s3 = { step: S.EXP ? S.EXP.step : -1, rustB: +(tb.rusted||0).toFixed(2), rustC: +(tc.rusted||0).toFixed(2),
      rustSolidC: +(tc.solids.fe2o3||0).toFixed(2), dryRust: +((T('干燥')[0]||{}).rusted||0).toFixed(2),
      score: S.EXP ? S.EXP.score : -1 };

    /* —— 2. 食盐水加速对照 —— */
    const i2 = NB.catalog.chem.findIndex(e => e.name.indexOf('食盐水加快') === 0);
    out.tpl2 = i2;
    A.expStart('chem', i2); await sleep(1400);
    out.u1 = { step: S.EXP ? S.EXP.step : -1, salt: T('食盐水')[0] ? T('食盐水')[0].solutes.nacl : null };
    await sleep(9000);
    const wa = T('水')[0], sa = T('食盐水')[0];
    out.u2 = { step: S.EXP ? S.EXP.step : -1, rustWater: +(wa.rusted||0).toFixed(2),
      rustSalt: +(sa.rusted||0).toFixed(2), score: S.EXP ? S.EXP.score : -1 };

    /* —— 3. 密封后不生锈 —— */
    S.C.items.length = 0; S.C.next = 1; A.renderChem();
    const t = A.addItem('tube'); A.addReagent(t, 'fe', 1); A.addReagent(t, 'h2o');
    t.stoppered = true;
    await sleep(6000);
    out.sealed = { rust: +(t.rusted||0).toFixed(2) };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe107.html', page);
console.log('ok');