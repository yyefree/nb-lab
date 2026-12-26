/* mkprobe83.mjs — v5.43 探针：食盐溶解 + 蒸发结晶 + 新模板 */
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

    /* s1 食盐加水溶解 */
    clr();
    const d = A.addItem('dish');
    A.addReagent(d, 'nacl', 3);
    const drySolid = +(d.solids.nacl || 0).toFixed(2);
    A.addReagent(d, 'h2o');
    out.s1_dissolve = { dry: drySolid, vol: d.vol, solidAfter: +(d.solids.nacl || 0).toFixed(2), solute: +(d.solutes.nacl || 0).toFixed(2) };

    /* s2 加热蒸发到结晶 */
    A.lampPlace(d.id);
    await sleep(1600);
    const mid = { vol: +d.vol.toFixed(1), evaporating: !!d.evapOn };
    await sleep(10000);
    out.s2_evap = Object.assign(mid, { vol: +d.vol.toFixed(1), crystal: +(d.solids.nacl || 0).toFixed(2), solute: +(d.solutes.nacl || 0).toFixed(2), log: lastLog() });

    /* s3 新模板存在并能推进 */
    out.chemCount = NB.catalog.chem.length;
    out.tplIdx = NB.catalog.chem.findIndex(e => e.name === '蒸发食盐水得到食盐晶体');
    A.expStart('chem', out.tplIdx);
    await sleep(1200);
    const dd = S.C.items.find(v => v.kind === 'dish');
    out.s3_tpl = { dish: !!dd, step: S.EXP ? S.EXP.step : -1, vol: dd ? +dd.vol.toFixed(1) : 0, solute: dd ? +(dd.solutes.nacl || 0).toFixed(2) : 0 };
    const l = S.C.items.find(v => v.kind === 'lamp');
    if (l && dd) A.lampPlace(dd.id);
    await sleep(11000);
    out.s3_after = { crystal: dd ? +(dd.solids.nacl || 0).toFixed(2) : 0, step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe83.html', page);
console.log('probe83.html', (page.length / 1024).toFixed(1) + ' KB');
