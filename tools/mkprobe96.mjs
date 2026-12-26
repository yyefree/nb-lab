/* mkprobe96.mjs — v5.55 探针：温度计双插位 + 分液漏斗萃取分液 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  const texts = () => S.C.log.map(x => String(x.txt || '').replace(/<[^>]+>/g, ''));
  const has = s => texts().some(t => t.indexOf(s) >= 0);
  const mark = k => document.getElementById('T').textContent = 'AT ' + k + ' ' + JSON.stringify(Object.assign({ err: out.err }, out));
  const gtxt = id => { const g = document.querySelector('#chem-svg .item-g[data-id="' + id + '"]'); return g ? String(g.textContent).trim() : ''; };
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(250);
    out.chemCount = NB.catalog.chem.length;
    out.tools = document.querySelectorAll('#chem-tools .tool').length;

    /* ---- 1. 分液漏斗：萃取与分液 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const fs1 = A.addItem('fsep'); fs1.x = 250; fs1.y = 468 - 148;
    A.addReagent(fs1, 'iwater'); A.addReagent(fs1, 'ccl4');
    mark('A1');
    out.s0 = { layers: A.layerSummary(fs1).map(l => l.id + ':' + l.vol),
      lower: A.layerSummary(fs1)[0].id, i2: +(fs1.i2 || 0).toFixed(2),
      inDom: !!document.querySelector('#chem-svg .item-g[data-id="' + fs1.id + '"]') };

    mark('A2');
    /* 没塞上口塞就振荡 → 报错 */
    const r0 = A.shakeExtract(fs1);
    out.s1_noStop = { err: r0.err };
    fs1.stoppered = true;
    const r1 = A.shakeExtract(fs1);
    out.s2_shake = { ok: !!r1.ok, agent: r1.agent, moved: r1.moved,
      upper: r1.upper, i2: +(fs1.i2 || 0).toFixed(2),
      tints: A.layerSummary(fs1).map(l => l.id + ':' + l.tint) };

    /* 未静置就放液 → 报错 */
    const r2 = A.drawLower(fs1, find('beaker')[0]);
    out.s3_notSettled = { err: r2.err };
    const r3 = A.settleLayers(fs1);
    out.s4_settle = { ok: !!r3.ok, settled: !!fs1.settled };

    /* 放液 / 倒出上层 */
    const bk = A.addItem('beaker'); bk.x = 240; bk.y = 404;
    const bk2 = A.addItem('beaker'); bk2.x = 420; bk2.y = 404;
    const r4 = A.drawLower(fs1, bk);
    const r5 = A.pourUpper(fs1, bk2);
    out.s5 = { lower: r4, upper: r5,
      layersLeft: A.layerSummary(fs1).map(l => l.id + ':' + l.vol),
      bkCCl4: +(bk.solutes.ccl4 || 0).toFixed(1), bk2Iwater: +(bk2.solutes.iwater || 0).toFixed(1) };

    mark('A3');
    /* ---- 2. 温度计：支管口 vs 液体 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const df = A.addItem('distflask'); df.x = 150; df.y = 468 - 134;
    A.addReagent(df, 'h2o'); A.addReagent(df, 'etoh'); A.addReagent(df, 'chips');
    const thV = A.addItem('thermo'); thV.host = df.id; thV.pos = 'vapor';
    thV.x = df.x + 59 - 8; thV.y = df.y + 34 - 140;
    const thL = A.addItem('thermo'); thL.host = df.id; thL.pos = 'liquid';
    thL.x = df.x + 20; thL.y = df.y + 60 - 140;
    A.renderChem();
    await sleep(300);
    out.s6_cold = { vapor: gtxt(thV.id), liquid: gtxt(thL.id), vaporT: +(df.vaporT || 0).toFixed(1) };
    A.lampPlace(df.id);
    df.temp = 78.5;
    await sleep(2200);
    out.s7_hot = { boiling: !!df.boiling, temp: +(df.temp || 0).toFixed(1), vaporT: +(df.vaporT || 0).toFixed(1),
      vapor: gtxt(thV.id), liquid: gtxt(thL.id) };

    mark('B');
    /* ---- 3. 模板：温度计双插位 ---- */
    const iV = NB.catalog.chem.findIndex(e => e.name === '温度计插在哪里：测蒸气还是测液体');
    out.tplV = iV;
    A.expStart('chem', iV);
    await sleep(1200);
    const d3 = find('distflask')[0], ts = find('thermo'), c3 = find('condenser')[0], rcv = find('flask')[0];
    const tv = ts[0], tl = ts[1];
    tv.host = d3.id; tv.pos = 'vapor'; tv.x = d3.x + 59 - 8; tv.y = d3.y + 34 - 140;
    A.renderChem();
    await sleep(1400);
    tl.host = d3.id; tl.pos = 'liquid'; tl.x = d3.x + 20; tl.y = d3.y + 60 - 140;
    A.renderChem();
    await sleep(1400);
    out.tV2 = { step: S.EXP ? S.EXP.step : -1 };
    A.lampPlace(d3.id);
    d3.temp = 77;
    for (let i = 0; i < 30; i++) { await sleep(500); if ((rcv.vol || 0) >= 2 && S.EXP.step >= 4) break; }
    await sleep(1600);
    out.tV5 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      vaporT: +(d3.vaporT || 0).toFixed(1), rcVol: +(rcv.vol || 0).toFixed(1) };

    /* ---- 4. 模板：萃取与分液 ---- */
    const iE = NB.catalog.chem.findIndex(e => e.name === '萃取与分液：用四氯化碳从碘水中提取碘');
    out.tplE = iE;
    A.expStart('chem', iE);
    await sleep(1200);
    const fe = find('fsep')[0];
    out.tE0 = { step: S.EXP ? S.EXP.step : -1, layers: A.layerSummary(fe).length };
    fe.stoppered = true;
    await sleep(1400);
    out.tE1 = { step: S.EXP ? S.EXP.step : -1 };
    A.shakeExtract(fe);
    await sleep(1400);
    out.tE2 = { step: S.EXP ? S.EXP.step : -1, shaken: fe.shaken };
    A.settleLayers(fe);
    await sleep(1400);
    out.tE3 = { step: S.EXP ? S.EXP.step : -1 };
    const bks = find('beaker');
    A.drawLower(fe, bks[0]);
    await sleep(1400);
    out.tE4 = { step: S.EXP ? S.EXP.step : -1, ccl4InBk: +(bks[0].solutes.ccl4 || 0).toFixed(1) };
    A.pourUpper(fe, bks[1]);
    await sleep(1600);
    out.tE5 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      iwaterInBk2: +(bks[1].solutes.iwater || 0).toFixed(1) };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe96.html', page);
console.log('probe96.html ok');
