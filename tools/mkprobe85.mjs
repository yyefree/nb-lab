/* mkprobe85.mjs — v5.45 探针：排水法集气（水槽 + 倒扣集气瓶） */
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

    /* s1 水槽注水 + 集气瓶倒扣 */
    clr();
    const tr = A.addItem('trough');
    A.addReagent(tr, 'h2o');
    const tr2 = { vol: tr.vol, cap: 600, solute: +(tr.solutes.h2o || 0).toFixed(0) };
    const jar = A.addItem('gasjar');
    S.C.sel = jar.id; A.renderInspector();
    const toppleBtn = !!document.querySelector('#chem-inspector button[data-act="topple"]');
    /* 走真实按钮 */
    document.querySelector('#chem-inspector button[data-act="topple"]').click();
    out.s1 = { trough: tr2, toppleBtn: toppleBtn, inverted: !!jar.inverted, jarVol: +jar.vol.toFixed(0),
      jarX: Math.round(jar.x), troughX: Math.round(tr.x), log: lastLog() };

    /* s2 锥形瓶产氧 + 导管连接 → 排水集气 */
    const fl = A.addItem('flask');
    A.addReagent(fl, 'mno2', 0.5);
    A.addReagent(fl, 'h2o2');
    const ho = A.addItem('hose');
    ho.a = fl.id; ho.b = jar.id;
    await sleep(1200);
    out.s2_producing = { flaskGas: fl.gasType || null, jarVol: +jar.vol.toFixed(0), flow: ho.flow || 0 };
    await sleep(9000);
    out.s2_after = { jarVol: +jar.vol.toFixed(0), gasType: jar.gasType || null, full: !!jar.fullLogged, log: lastLog() };
    await sleep(3000);
    out.s2_full = { jarVol: +jar.vol.toFixed(0), full: !!jar.fullLogged, cap: 250 };

    /* s3 取出正放 */
    S.C.sel = jar.id; A.renderInspector();
    const unBtn = document.querySelector('#chem-inspector button[data-act="untopple"]');
    if (unBtn) unBtn.click();
    out.s3 = { inverted: !!jar.inverted, vol: +jar.vol.toFixed(0), log: lastLog() };

    /* s4 模板 */
    out.chemCount = NB.catalog.chem.length;
    const idx = NB.catalog.chem.findIndex(e => e.name === '排水法收集一瓶氧气');
    A.expStart('chem', idx);
    await sleep(1500);
    const j2 = S.C.items.find(v => v.kind === 'gasjar');
    out.s4_tpl = { idx: idx, inverted: j2 ? !!j2.inverted : null, jarVol: j2 ? +j2.vol.toFixed(0) : null,
      hoseLinked: !!(S.C.items.find(v => v.kind === 'hose') || {}).a, step: S.EXP ? S.EXP.step : -1 };
    await sleep(11000);
    out.s4_after = { jarVol: j2 ? +j2.vol.toFixed(0) : null, step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };

    /* s5 器材库含 11 项（水槽） */
    out.tools = document.querySelectorAll('#chem-tools .tool').length;
    out.troughInLib = !!document.querySelector('#chem-tools .tool[data-kind="trough"]');
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe85.html', page);
console.log('probe85.html', (page.length / 1024).toFixed(1) + ' KB');
