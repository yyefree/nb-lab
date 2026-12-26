/* mkprobe89.mjs — v5.48 探针：漏斗 / 滤纸 / 过滤（滤渣留纸上，滤液清澈） */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const logs = () => S.C.log.map(x => String(x.txt || '').replace(/<[^>]+>/g, ''));
  const find = k => S.C.items.filter(x => x.kind === k);
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(250);
    out.chemCount = NB.catalog.chem.length;
    out.tools = document.querySelectorAll('#chem-tools .tool').length;

    /* ---- 1. 漏斗 + 滤纸 + 过滤 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const bk = A.addItem('beaker');
    bk.x = 120; bk.y = 300;
    A.addReagent(bk, 'h2o'); A.addReagent(bk, 'h2o');
    A.addReagent(bk, 'nacl', 4);
    A.addReagent(bk, 'sand', 3);
    const fn = A.addItem('funnel');
    fn.x = 420; fn.y = 210;
    const dst = A.addItem('beaker');
    dst.x = 409; dst.y = 400;
    A.renderChem();
    await sleep(500);
    out.s1 = { nacl: +(bk.solutes.nacl || 0).toFixed(2), sand: +(bk.solids.sand || 0).toFixed(2), vol: bk.vol,
      funnelInDom: !!document.querySelector('#chem-svg .item-g[data-id="' + fn.id + '"]') };

    /* 没垫滤纸直接过滤应报错 */
    let r1 = null;
    try { r1 = A.doFilter(fn); } catch (e) { out.err.push('doFilter1:' + e.message); }
    out.s2_noPaper = r1 && r1.err;
    /* 垫滤纸 */
    S.C.sel = fn.id; A.renderInspector();
    const bP = document.querySelector('#chem-inspector button[data-act="paper"]');
    out.s3_btn = !!bP;
    if (bP) bP.click();
    await sleep(400);
    const fnG = document.querySelector('#chem-svg .item-g[data-id="' + fn.id + '"]');
    out.s3_paper = { paper: !!fn.paper, paperPath: fnG ? fnG.innerHTML.indexOf('L39,50') >= 0 : false,
      log: logs().filter(s => s.indexOf('滤纸') >= 0)[0] || null };
    /* 过滤（先用玻璃棒引流：把棒插到漏斗上） */
    const rod = A.addItem('rod');
    rod.host = fn.id;
    A.renderChem();
    S.C.sel = fn.id; A.renderInspector();
    const bF = document.querySelector('#chem-inspector button[data-act="filter"]');
    out.s4_btn = !!bF;
    if (bF) bF.click();
    await sleep(500);
    const dstG = document.querySelector('#chem-svg .item-g[data-id="' + dst.id + '"]');
    out.s4_after = { srcVol: +bk.vol.toFixed(1), srcSand: +(bk.solids.sand || 0).toFixed(2),
      dstVol: +dst.vol.toFixed(1), dstNacl: +(dst.solutes.nacl || 0).toFixed(2), filtered: !!dst.filtered,
      residue: Object.keys(fn.residue || {}), residueSand: +((fn.residue || {}).sand || 0).toFixed(2),
      dstLiqNote: (A.liquidStyle(dst) || {}).note,
      log: logs().filter(s => s.indexOf('滤渣') >= 0 || s.indexOf('滤纸上留下') >= 0)[0] || null,
      paperResidueInDom: fnG ? document.querySelector('#chem-svg .item-g[data-id="' + fn.id + '"]').innerHTML.indexOf('circle cx="32"') >= 0 : false };

    /* ---- 2. 模板：粗盐提纯 ---- */
    const i1 = NB.catalog.chem.findIndex(e => e.name === '粗盐提纯：溶解与过滤');
    A.expStart('chem', i1);
    await sleep(900);
    out.s5_build = { step: S.EXP ? S.EXP.step : -1, funnelX: (find('funnel')[0] || {}).x, dstY: (find('beaker')[1] || {}).y };
    const r2 = find('rod')[0], f2 = find('funnel')[0];
    if (r2 && f2) { S.C.sel = r2.id; A.renderInspector();
      const bi = document.querySelector('#chem-inspector button[data-act="insert"]'); if (bi) bi.click(); }
    await sleep(500);
    const bS = document.querySelector('#chem-inspector button[data-act="stir"]');
    if (bS) bS.click();
    await sleep(900);
    if (f2) { f2.host = null; S.C.sel = f2.id; A.renderInspector();
      const bp = document.querySelector('#chem-inspector button[data-act="paper"]'); if (bp) bp.click(); }
    await sleep(700);
    out.s5_mid = { step: S.EXP ? S.EXP.step : -1 };
    if (f2) { S.C.sel = f2.id; A.renderInspector();
      const bf2 = document.querySelector('#chem-inspector button[data-act="filter"]'); if (bf2) bf2.click(); }
    await sleep(1400);
    out.s5_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      residue: f2 ? Object.keys(f2.residue || {}) : null };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe89.html', page);
console.log('probe89.html ok');
