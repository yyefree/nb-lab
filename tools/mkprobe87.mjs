/* mkprobe87.mjs — v5.46 探针：向上排空气法（导管伸到瓶底 + 玻璃片） */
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

    clr();
    const fl = A.addItem('flask');
    addReagents();
    function addReagents() {}
    A.addReagent(fl, 'caco3', 2);
    A.addReagent(fl, 'hcl');
    const jar = A.addItem('gasjar');
    const ho = A.addItem('hose');
    ho.a = fl.id; ho.b = jar.id;
    A.renderChem();
    await sleep(400);

    const g = document.querySelector('#chem-svg .item-g[data-id="' + jar.id + '"]');
    const gHtml = g ? g.innerHTML : '';
    out.s1_hoseIn = { hasPath: gHtml.indexOf('stroke="#cfe0ef" stroke-width="5"') >= 0, covered: !!jar.covered };
    out.s1_produce = { flaskGas: fl.gasType || null, co2: +(jar.solutes.co2 || 0).toFixed(2) };

    await sleep(11000);
    const g2 = document.querySelector('#chem-svg .item-g[data-id="' + jar.id + '"]');
    out.s2_full = { gasType: jar.gasType || null, co2: +(jar.solutes.co2 || 0).toFixed(2),
      log: (S.C.log.map(x => String(x.txt || '').replace(/<[^>]+>/g, '')).filter(s => s.indexOf('向上排空气法') >= 0)[0] || null) };

    /* 盖玻璃片按钮 */
    S.C.sel = jar.id; A.renderInspector();
    const btn = document.querySelector('#chem-inspector button[data-act="cover"]');
    out.s3_btn = !!btn;
    if (btn) btn.click();
    const g3 = document.querySelector('#chem-svg .item-g[data-id="' + jar.id + '"]');
    out.s3_covered = { covered: !!jar.covered, rect: g3 ? g3.innerHTML.indexOf('rx="2.5"') >= 0 : false, log: lastLog() };

    /* 模板 */
    out.chemCount = NB.catalog.chem.length;
    const idx = NB.catalog.chem.findIndex(e => e.name === '向上排空气法收集二氧化碳');
    A.expStart('chem', idx);
    await sleep(1200);
    const j2 = S.C.items.find(v => v.kind === 'gasjar');
    out.s4_tpl = { idx: idx, jarY: j2 ? Math.round(j2.y) : null, flaskY: Math.round((S.C.items.find(v => v.kind === 'flask') || {}).y), step: S.EXP ? S.EXP.step : -1 };
    await sleep(12000);
    const j3 = S.C.items.find(v => v.kind === 'gasjar');
    out.s4_mid = { gasType: j3 ? j3.gasType : null, co2: j3 ? +(j3.solutes.co2 || 0).toFixed(2) : 0, step: S.EXP ? S.EXP.step : -1 };
    /* 手动盖玻璃片完成最后一步 */
    if (j3) { S.C.sel = j3.id; A.renderInspector(); const b2 = document.querySelector('#chem-inspector button[data-act="cover"]'); if (b2) b2.click(); }
    await sleep(1500);
    out.s4_after = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe87.html', page);
console.log('probe87.html ok');
