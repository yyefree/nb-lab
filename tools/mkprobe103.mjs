/* mkprobe103.mjs — v5.62 探针：红磷/白磷药品 + 空气 O₂ 含量 + 燃烧条件两模板 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  const spBtn = txt => {
    const b = [...document.querySelectorAll('#chem-reagents .reagent')].find(x => (x.textContent || '').indexOf(txt) >= 0);
    return b || null;
  };
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(260);
    out.chemCount = NB.catalog.chem.length;
    out.tools = document.querySelectorAll('#chem-tools .tool').length;

    /* —— 1. 药品库里能搜到红磷、白磷 —— */
    const q = document.querySelector('#chem-search');
    if (q) {
      q.value = '红磷'; q.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(220);
      out.f1 = !!spBtn('红磷');
      q.value = '白磷'; q.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(220);
      out.f2 = !!spBtn('白磷');
      q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(200);
    }

    /* —— 2. 引擎：燃烧匙红磷点燃 → airBurned / 白烟 / P₂O₅ —— */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const sp = A.addItem('spoon');
    A.addReagent(sp, 'redp', 2);
    const r1 = A.igniteAir(sp);
    out.e1 = { burned: sp.airBurned, tint: sp.airTint, p2o5: +(sp.solids.p2o5 || 0).toFixed(2),
      left: +(sp.solids.redp || 0).toFixed(2), burning: !!sp.burning, r: r1 && r1.ok !== false };

    const sp2 = A.addItem('spoon');
    A.addReagent(sp2, 'whitep', 1);
    A.igniteAir(sp2);
    out.e2 = { burned: sp2.airBurned, tint: sp2.airTint, p2o5: +(sp2.solids.p2o5 || 0).toFixed(2) };
    const logTxt = S.C.log.map(l => l.t).join(' ');
    out.e3 = { hasSmoke: /白烟/.test(logTxt), hasEq: /2P₂O₅|P2O5/.test(logTxt), hasFifth: /1\\/5/.test(logTxt) };

    /* —— 3. 模板 1：测定空气中氧气含量 —— */
    const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('测定空气中氧气') === 0);
    out.tpl1 = i1;
    A.expStart('chem', i1); await sleep(1500);
    out.t1a = { step: S.EXP ? S.EXP.step : -1, spoons: find('spoon').length, jars: find('gasjar').length,
      trough: find('trough').length, hose: find('hose').length,
      redp: find('spoon').some(v => (v.solids.redp || 0) > 0.5),
      jarWater: find('gasjar').some(v => (v.solutes.h2o || 0) > 0) };
    A.igniteAir(find('spoon')[0]); await sleep(1500);
    out.t1b = { step: S.EXP ? S.EXP.step : -1 };
    const ho = find('hose')[0];
    out.t1c = { hoseLinked: !!(ho && ho.a && ho.b), step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };

    /* —— 4. 模板 2：燃烧条件（白磷/红磷） —— */
    const i2 = NB.catalog.chem.findIndex(e => e.name.indexOf('燃烧的条件') === 0);
    out.tpl2 = i2;
    A.expStart('chem', i2); await sleep(1500);
    const s1 = find('spoon').find(v => (v.solids.whitep || 0) > 0);
    const s2 = find('spoon').find(v => (v.solids.redp || 0) > 0);
    out.t2a = { step: S.EXP ? S.EXP.step : -1, hasWhite: !!s1, hasRed: !!s2, beaker: find('beaker').length };
    A.igniteAir(s1); await sleep(1500);
    out.t2b = { step: S.EXP ? S.EXP.step : -1 };
    A.igniteAir(s2); await sleep(1600);
    out.t2c = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };

    /* —— 5. 目录评分：两个新模板都有 steps —— */
    out.cat = NB.catalog.chem.filter(e => /测定空气中氧气|燃烧的条件/.test(e.name)).map(e => ({ n: e.name, steps: (e.steps || []).length }));
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe103.html', page);
console.log('probe103.html ok');
