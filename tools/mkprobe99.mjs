/* mkprobe99.mjs — v5.58 探针：离子的检验（Cl⁻ / SO₄²⁻ / CO₃²⁻）+ 两个模板 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  const texts = () => S.C.log.map(x => String(x.txt || '').replace(/<[^>]+>/g, ''));
  const hasLog = s => texts().some(t => t.indexOf(s) >= 0);
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(250);
    out.chemCount = NB.catalog.chem.length;
    out.hasApi = ['ionReport','addReagent'].every(k => typeof A[k] === 'function');

    /* ---- 1. Cl⁻：酸化 → AgNO₃ → 白沉淀 → 硝酸不溶 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const t = A.addItem('tube'); t.x = 150; t.y = 468 - 128;
    A.addReagent(t, 'naclaq'); A.addReagent(t, 'hno3');
    A.renderChem(); await sleep(120);
    const g = document.querySelector('#chem-svg .item-g[data-id="' + t.id + '"]');
    out.h = { hasBtnNitric: !!document.querySelector('[data-act="qadd"][data-id="hno3"]'), g: !!g };
    A.addReagent(t, 'agno3'); A.renderChem(); await sleep(120);
    out.s1 = { agcl: +(t.precip.agcl||0).toFixed(2), rep1: A.ionReport(t).ions.map(x=>x.ion) };
    A.addReagent(t, 'hno3'); A.renderChem(); await sleep(120);
    out.s2 = { agcl: +(t.precip.agcl||0).toFixed(2), inert: !!(t.inertLogged && t.inertLogged.agcl),
      rep: A.ionReport(t).ions.map(x=>x.ion), log: hasLog('不溶解') };

    /* ---- 2. SO₄²⁻ / CO₃²⁻ 区分 ---- */
    const t2 = A.addItem('tube'); t2.x = 250; t2.y = 468 - 128;
    A.addReagent(t2, 'na2so4'); A.addReagent(t2, 'bacl2'); A.renderChem(); await sleep(120);
    out.s3 = { baso4: +(t2.precip.baso4||0).toFixed(2), rep: A.ionReport(t2).ions.map(x=>x.ion) };
    A.addReagent(t2, 'hno3'); A.renderChem(); await sleep(120);
    out.s4 = { baso4: +(t2.precip.baso4||0).toFixed(2), inert: !!(t2.inertLogged && t2.inertLogged.baso4) };
    const t3 = A.addItem('tube'); t3.x = 350; t3.y = 468 - 128;
    A.addReagent(t3, 'na2co3'); A.addReagent(t3, 'bacl2'); A.renderChem(); await sleep(120);
    out.s5 = { baco3: +(t3.precip.baco3||0).toFixed(2), fake: A.ionReport(t3).fake.length };
    A.addReagent(t3, 'hno3'); A.renderChem(); await sleep(120);
    out.s6 = { baco3: +(t3.precip.baco3||0).toFixed(2), gas: t3.gasType, co3: !!t3.co3ok,
      rep: A.ionReport(t3).ions.map(x=>x.ion) };

    /* ---- 3. 模板 1：检验 Cl⁻ ---- */
    const iCl = NB.catalog.chem.findIndex(e => e.name === '检验氯离子 Cl⁻：AgNO₃ + 稀硝酸');
    out.tplCl = iCl;
    A.expStart('chem', iCl); await sleep(1200);
    const tubes = find('tube');
    out.c0 = { step: S.EXP ? S.EXP.step : -1, n: tubes.length };
    A.addReagent(tubes[0], 'agno3'); await sleep(1300);
    out.c1 = { step: S.EXP ? S.EXP.step : -1, agcl: +(tubes[0].precip.agcl||0).toFixed(2) };
    A.addReagent(tubes[0], 'hno3'); await sleep(1300);
    out.c2 = { step: S.EXP ? S.EXP.step : -1, inert: !!(tubes[0].inertLogged && tubes[0].inertLogged.agcl) };
    A.addReagent(tubes[1], 'agno3'); A.addReagent(tubes[1], 'hno3'); await sleep(1600);
    out.c3 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1, gas: tubes[1].gasType };

    /* ---- 4. 模板 2：区分 SO₄²⁻ 与 CO₃²⁻ ---- */
    const iS = NB.catalog.chem.findIndex(e => e.name === '区分 SO₄²⁻ 与 CO₃²⁻：白色沉淀遇稀硝酸');
    out.tplS = iS;
    A.expStart('chem', iS); await sleep(1200);
    const ts = find('tube');
    out.d0 = { step: S.EXP ? S.EXP.step : -1, n: ts.length };
    A.addReagent(ts[0], 'bacl2'); await sleep(1300);
    A.addReagent(ts[1], 'bacl2'); await sleep(1300);
    out.d1 = { step: S.EXP ? S.EXP.step : -1,
      so4: +(ts[0].precip.baso4||0).toFixed(2), co3: +(ts[1].precip.baco3||0).toFixed(2) };
    A.addReagent(ts[1], 'hno3'); await sleep(1300);
    out.d2 = { step: S.EXP ? S.EXP.step : -1, gas: ts[1].gasType };
    A.addReagent(ts[0], 'hno3'); await sleep(1600);
    out.d3 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe99.html', page);
console.log('probe99.html ok');
