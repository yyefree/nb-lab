/* mkprobe82.mjs — v5.42 探针：pH 试纸测酸碱度 + 稀释 + 新模板 */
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

    /* s1 1 mol/L 稀盐酸 → 强酸、试纸深红 */
    clr();
    const b = A.addItem('beaker'); A.addReagent(b, 'hcl');
    A.renderChem(); S.C.sel = b.id; A.renderInspector();
    await sleep(100);
    out.s1_hcl = { ph: +A.phOf(b).ph.toFixed(2), kind: A.phOf(b).kind, paper: A.phPaper(b) };

    /* s2 1 mol/L 氢氧化钠 → 强碱、试纸深紫 */
    clr();
    const b2 = A.addItem('beaker'); A.addReagent(b2, 'naoh');
    A.renderChem();
    out.s2_naoh = { ph: +A.phOf(b2).ph.toFixed(2), kind: A.phOf(b2).kind, paper: A.phPaper(b2) };

    /* s3 点 pH 试纸按钮 → 属性卡与记录 */
    clr();
    const b3 = A.addItem('beaker'); A.addReagent(b3, 'hcl');
    A.renderChem(); S.C.sel = b3.id; A.renderInspector();
    await sleep(120);
    const btn = document.querySelector('[data-act="ph"]');
    out.s3_btn = !!btn;
    if (btn) btn.click();
    await sleep(200);
    out.s3_after = { phTest: b3.phTest, log: lastLog(), kv: (document.querySelector('#chem-inspector') || {}).innerHTML.indexOf('pH 试纸') >= 0 };

    /* s4 加水稀释 → 浓度下降、pH 上升 */
    const before = { conc: b3.conc, ph: +A.phOf(b3).ph.toFixed(2) };
    const dl = document.querySelector('[data-act="dilute"]');
    if (dl) dl.click();
    await sleep(200);
    out.s4_dilute = { before, conc: +b3.conc.toFixed(2), vol: b3.vol, ph: +A.phOf(b3).ph.toFixed(2), phTestCleared: !b3.phTest };

    /* s5 碳酸钠显碱性、氯化铁显酸性 */
    clr();
    const b4 = A.addItem('beaker'); A.addReagent(b4, 'na2co3');
    const b5 = A.addItem('beaker'); A.addReagent(b5, 'fecl3');
    A.renderChem();
    out.s5_weak = { na2co3: { ph: +A.phOf(b4).ph.toFixed(2), kind: A.phOf(b4).kind }, fecl3: { ph: +A.phOf(b5).ph.toFixed(2), kind: A.phOf(b5).kind } };

    /* s6 新模板能启动并按 pH 判定推进步骤 */
    out.chemCount = NB.catalog.chem.length;
    out.tplIdx = NB.catalog.chem.findIndex(e => e.name === '用 pH 试纸测定溶液的酸碱度');
    A.expStart('chem', out.tplIdx);
    await sleep(600);
    const hb = S.C.items.find(v => v.kind === 'beaker' && (v.solutes.hcl || 0) > 0);
    if (hb) { S.C.sel = hb.id; A.renderInspector(); await sleep(120); const pb = document.querySelector('[data-act="ph"]'); if (pb) pb.click(); }
    await sleep(1400);
    out.s6_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1, phTest: hb ? !!hb.phTest : false };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe82.html', page);
console.log('probe82.html', (page.length / 1024).toFixed(1) + ' KB');
