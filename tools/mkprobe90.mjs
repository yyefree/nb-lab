/* mkprobe90.mjs — v5.49 探针：粗盐提纯全流程（溶解→过滤→蒸发结晶） */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  const btn = a => document.querySelector('#chem-inspector button[data-act="' + a + '"]');
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(250);
    out.chemCount = NB.catalog.chem.length;
    const idx = NB.catalog.chem.findIndex(e => e.name === '粗盐提纯：溶解 · 过滤 · 蒸发结晶');
    out.idx = idx;
    A.expStart('chem', idx);
    await sleep(1000);
    const rod = find('rod')[0], fn = find('funnel')[0], d = find('dish')[0], l = find('lamp')[0];
    const bks = find('beaker');
    out.s0 = { step: S.EXP ? S.EXP.step : -1, beakers: bks.length, dishY: d && d.y, dishHeating: d && !!d.heating,
      lampX: l && l.x };

    /* 1. 玻璃棒搅拌 */
    if (rod) { S.C.sel = rod.id; A.renderInspector();
      const bi = btn('insert'); if (bi) bi.click(); }
    await sleep(450);
    const bs = btn('stir'); out.s1_btn = !!bs; if (bs) bs.click();
    await sleep(1000);
    out.s1 = { step: S.EXP ? S.EXP.step : -1, host: rod && rod.host };

    /* 2. 漏斗垫纸 + 过滤 */
    if (fn) { S.C.sel = fn.id; A.renderInspector();
      const bp = btn('paper'); if (bp) bp.click(); }
    await sleep(500);
    if (fn) { S.C.sel = fn.id; A.renderInspector();
      const bf = btn('filter'); if (bf) bf.click(); }
    await sleep(1200);
    const dst = bks.filter(b => b !== bks[0])[0] || bks[1];
    out.s2 = { step: S.EXP ? S.EXP.step : -1, residue: fn ? Object.keys(fn.residue || {}) : null,
      dstVol: dst && +dst.vol.toFixed(1), dstNacl: dst && +(dst.solutes.nacl || 0).toFixed(2) };

    /* 3. 滤液倒入蒸发皿 */
    let pr = null;
    try { A.pourInto(dst, d); pr = true; } catch (e) { out.err.push('pour:' + e.message); }
    await sleep(800);
    out.s3 = { poured: pr, step: S.EXP ? S.EXP.step : -1, dishVol: d && +d.vol.toFixed(1),
      dishNacl: d && +(d.solutes.nacl || 0).toFixed(2), dstVol: dst && +dst.vol.toFixed(1) };

    /* 4. 点「放酒精灯加热」 */
    if (d) { S.C.sel = d.id; A.renderInspector();
      const bl = btn('lamp'); out.s4_btn = !!bl; if (bl) bl.click(); }
    await sleep(1200);
    out.s4 = { step: S.EXP ? S.EXP.step : -1, heating: d && !!d.heating, dishY: d && d.y, temp: d && d.temp };

    /* 5. 等蒸干结晶 */
    await sleep(15000);
    out.s5 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1, dishVol: d && +d.vol.toFixed(1),
      solids: d && +(d.solids.nacl || 0).toFixed(2), bump: d && !!d.bump };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe90.html', page);
console.log('probe90.html ok');
