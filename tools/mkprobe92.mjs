/* mkprobe92.mjs — v5.51 探针：胶头滴管（吸取 / 逐滴滴加 / 碳酸钠+稀盐酸气泡） */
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
    out.tools = document.querySelectorAll('#chem-tools .tool').length;
    out.dropV = A.DROP_V;

    /* ---- 1. 手工：吸取 2 mL → 滴 10 滴 = 0.5 mL ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const bk = A.addItem('beaker'); bk.x = 110; bk.y = 358;
    A.addReagent(bk, 'hcl');
    const tb = A.addItem('tube'); tb.x = 350; tb.y = 340;
    const dr = A.addItem('dropper'); dr.x = 170; dr.y = 372;
    A.renderChem(); A.renderInspector();
    await sleep(400);
    out.s0 = { beakerVol: +bk.vol.toFixed(1), inDom: !!document.querySelector('#chem-svg .item-g[data-id="' + dr.id + '"]') };

    S.C.sel = dr.id; A.renderChem(); A.renderInspector();
    await sleep(300);
    const bSuck = btn('suck');
    out.s1_btnSuck = !!bSuck;
    if (bSuck) bSuck.click();
    await sleep(400);
    out.s1 = { held: dr.held ? +dr.held.vol.toFixed(2) : 0, beakerVol: +bk.vol.toFixed(1) };

    /* 把滴管移到试管旁再滴 */
    dr.x = 320; A.renderChem(); A.renderInspector();
    await sleep(300);
    const b1 = document.querySelector('#chem-inspector button[data-act="drip"][data-n="1"]');
    out.s2_btn = !!b1;
    if (b1) b1.click();
    await sleep(400);
    out.s2 = { drops: dr.drops || 0, tubeVol: +tb.vol.toFixed(3), held: dr.held ? +dr.held.vol.toFixed(2) : 0 };

    const r5 = A.drip(dr, tb, 10);
    A.renderChem();
    await sleep(300);
    out.s3 = { r5: r5, tubeVol: +tb.vol.toFixed(3), drops: dr.drops || 0 };
    out.s3_dom = !!document.querySelector('#chem-svg .item-g[data-id="' + dr.id + '"]');

    /* 全部滴入 + 空滴报错 */
    const rAll = A.dropAll(dr, tb);
    out.s4 = { drops: rAll.drops, tubeVol: +tb.vol.toFixed(2), held: dr.held ? +dr.held.vol.toFixed(2) : 0 };
    out.s4_empty = A.drip(dr, tb, 1);

    /* ---- 2. 模板 A：吸取与逐滴滴加 ---- */
    const i1 = NB.catalog.chem.findIndex(e => e.name === '胶头滴管：吸取与逐滴滴加');
    out.tplIdx1 = i1;
    A.expStart('chem', i1);
    await sleep(1200);
    const d2 = find('dropper')[0], b2 = find('beaker')[0], t2 = find('tube')[0];
    out.t1_build = { step: S.EXP ? S.EXP.step : -1, held: d2 && d2.held ? 1 : 0 };
    A.suck(d2, b2); A.renderChem();
    await sleep(1200);
    out.t1_suck = { step: S.EXP ? S.EXP.step : -1 };
    d2.x = 320; A.renderChem();
    A.drip(d2, t2, 1);
    await sleep(1200);
    out.t1_drop1 = { step: S.EXP ? S.EXP.step : -1, tubeVol: +t2.vol.toFixed(3) };
    A.drip(d2, t2, 12);
    await sleep(3400);
    out.t1_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1, tubeVol: +t2.vol.toFixed(2) };

    /* ---- 3. 模板 B：滴加稀盐酸到碳酸钠 ---- */
    const i2 = NB.catalog.chem.findIndex(e => e.name === '用胶头滴管向碳酸钠溶液中滴加稀盐酸');
    out.tplIdx2 = i2;
    A.expStart('chem', i2);
    await sleep(1200);
    const d3 = find('dropper')[0], b3 = find('beaker')[0], t3 = find('tube')[0];
    out.t2_build = { step: S.EXP ? S.EXP.step : -1, inDom: !!document.querySelector('#chem-svg .item-g[data-id="' + d3.id + '"]') };
    A.suck(d3, b3); A.renderChem();
    await sleep(1200);
    out.t2_suck = { step: S.EXP ? S.EXP.step : -1 };
    d3.x = 310; A.renderChem();
    A.drip(d3, t3, 1);
    await sleep(1400);
    out.t2_drop1 = { step: S.EXP ? S.EXP.step : -1 };
    A.drip(d3, t3, 6);
    await sleep(1600);
    out.t2_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      co2: t3.solutes.co2 ? +t3.solutes.co2.toFixed(3) : 0, gas: !!t3.gas };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe92.html', page);
console.log('probe92.html ok');
