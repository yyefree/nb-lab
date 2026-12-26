/* mkprobe84.mjs — v5.44 探针：燃烧匙 + 空气中燃烧 + 两个新模板 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clr = () => { S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem(); };
  const lastLog = () => { const l = S.C.log[S.C.log.length - 1]; return l ? String(l.txt || '').replace(/<[^>]+>/g, '') : null; };
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(200);

    /* s1 燃烧匙 + 硫粉点燃 */
    clr();
    const s = A.addItem('spoon');
    const empty = A.igniteAir(s);                     /* 空勺应被拒绝 */
    A.addReagent(s, 'sulfur', 1);
    const r1 = A.igniteAir(s);
    out.s1 = { empty: empty, emptyLog: null, burning: !!s.burning, tint: s.burnTint, airBurned: s.airBurned,
      sulfurLeft: +(s.solids.sulfur || 0).toFixed(2), gas: s.gasType || null, log: lastLog() };
    await sleep(1600);
    out.s1_burnT = s.burnT;
    await sleep(7500);
    out.s1_after = { burning: !!s.burning, log: lastLog() };

    /* s2 铁：空气中不燃烧 */
    clr();
    const f = A.addItem('spoon');
    A.addReagent(f, 'fe', 1);
    A.igniteAir(f);
    out.s2 = { burning: !!f.burning, airBurned: f.airBurned, tint: f.burnTint, left: +(f.solids.fe || 0).toFixed(2), log: lastLog() };

    /* s3 镁：生成氧化镁 */
    clr();
    const m = A.addItem('spoon');
    A.addReagent(m, 'mg', 1);
    A.igniteAir(m);
    out.s3 = { airBurned: m.airBurned, mgo: +(m.solids.mgo || 0).toFixed(2), mgLeft: +(m.solids.mg || 0).toFixed(2) };

    /* s4 模板计数与推进 */
    out.chemCount = NB.catalog.chem.length;
    const i1 = NB.catalog.chem.findIndex(e => e.name === '硫粉在空气中燃烧');
    A.expStart('chem', i1);
    await sleep(900);
    let sp = S.C.items.find(v => v.kind === 'spoon');
    out.s4_tpl = { idx: i1, spoon: !!sp, step: S.EXP ? S.EXP.step : -1 };
    if (sp) { A.igniteAir(sp); await sleep(2200); }
    out.s4_after = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };

    const i2 = NB.catalog.chem.findIndex(e => e.name === '铁丝在空气和氧气中的燃烧对比');
    A.expStart('chem', i2);
    await sleep(900);
    sp = S.C.items.find(v => v.kind === 'spoon');
    if (sp) { A.igniteAir(sp); await sleep(2200); }
    out.s5_tpl = { idx: i2, step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      jarGas: (S.C.items.filter(v => v.kind === 'gasjar')[0] || {}).gasType || null };

    /* s5 器材库有燃烧匙 */
    out.tools = document.querySelectorAll('#chem-tools .tool').length;
    out.spoonInLib = !!document.querySelector('#chem-tools .tool[data-kind="spoon"]');
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe84.html', page);
console.log('probe84.html', (page.length / 1024).toFixed(1) + ' KB');
