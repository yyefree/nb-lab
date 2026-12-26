/* mkprobe88.mjs — v5.47 探针：玻璃棒搅拌 / 饱和溶液 / 石灰水变浑浊与过量消失 */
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

    /* ---- 1. 玻璃棒 + 饱和溶液 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const bk = A.addItem('beaker');
    A.addReagent(bk, 'h2o');
    A.addReagent(bk, 'nacl', 10);
    await sleep(400);
    out.s1 = { vol: bk.vol, naclSol: +(bk.solutes.nacl || 0).toFixed(2), naclLeft: +(bk.solids.nacl || 0).toFixed(2),
      satLog: logs().filter(s => s.indexOf('饱和') >= 0)[0] || null };

    const rod = A.addItem('rod');
    await sleep(300);
    out.s2_node = !!document.querySelector('#chem-svg .item-g[data-id="' + rod.id + '"]');
    /* 插进容器 */
    S.C.sel = rod.id; A.renderInspector();
    const bIns = document.querySelector('#chem-inspector button[data-act="insert"]');
    out.s2_btn = !!bIns;
    if (bIns) bIns.click();
    await sleep(300);
    out.s2_host = { host: rod.host, beakerId: bk.id, gInDom: !!document.querySelector('#chem-svg .item-g[data-id="' + rod.id + '"]') };
    /* 搅拌 */
    const bStir = document.querySelector('#chem-inspector button[data-act="stir"]');
    out.s3_btn = !!bStir;
    if (bStir) bStir.click();
    await sleep(600);
    const rodG = document.querySelector('#chem-svg .item-g[data-id="' + rod.id + '"]');
    out.s3_stir = { stirT: rod.stirT, stirAt: !!rod.stirAt, cls: rodG ? /stir-on/.test(rodG.getAttribute('class') || '') : false,
      naclSol: +(bk.solutes.nacl || 0).toFixed(2), naclLeft: +(bk.solids.nacl || 0).toFixed(2),
      log: logs().filter(s => s.indexOf('玻璃棒') >= 0).slice(-1)[0] || null };

    /* ---- 2. 石灰水变浑浊 → 过量变澄清 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const fl = A.addItem('flask');
    A.addReagent(fl, 'caco3', 3);
    A.addReagent(fl, 'hcl');
    const tb = A.addItem('tube');
    A.addReagent(tb, 'caoh2');
    const ho = A.addItem('hose');
    ho.a = fl.id; ho.b = tb.id;
    A.renderChem();
    await sleep(1000);
    const st1 = A.liquidStyle(tb);
    out.s4_first = { precip: +(tb.precip.caco3p || 0).toFixed(2), note: st1 && st1.note, alpha: st1 && st1.alpha };
    await sleep(2600);
    out.s4_mid = { precip: +(tb.precip.caco3p || 0).toFixed(2), note: (A.liquidStyle(tb) || {}).note };
    await sleep(4000);
    out.s4_over = { precip: +(tb.precip.caco3p || 0).toFixed(2) || 0, bicLogged: !!tb.bicLogged,
      note: (A.liquidStyle(tb) || {}).note,
      log: logs().filter(s => s.indexOf('澄清') >= 0 && s.indexOf('碳酸氢') >= 0)[0] || logs().filter(s => s.indexOf('又变') >= 0)[0] || null };

    /* ---- 3. 两个新模板 ---- */
    const i1 = NB.catalog.chem.findIndex(e => e.name === '用玻璃棒搅拌加快溶解');
    A.expStart('chem', i1);
    await sleep(900);
    const bk2 = find('beaker')[0], rod2 = find('rod')[0];
    await sleep(200);
    /* 步骤 1、2 自动满足；第 3 步靠已有玻璃棒 + 手动插入；第 4 步搅拌 */
    if (rod2) { rod2.host = bk2.id; }
    await sleep(700);
    out.s5_mid = { step: S.EXP ? S.EXP.step : -1 };
    if (rod2) { S.C.sel = rod2.id; A.renderInspector();
      const b = document.querySelector('#chem-inspector button[data-act="stir"]'); if (b) b.click(); }
    await sleep(1500);
    out.s5_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };

    const i2 = NB.catalog.chem.findIndex(e => e.name === '二氧化碳使澄清石灰水变浑浊');
    A.expStart('chem', i2);
    await sleep(1200);
    out.s6_mid = { step: S.EXP ? S.EXP.step : -1 };
    await sleep(7000);
    const tb3 = find('tube')[0];
    out.s6_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      precip: tb3 ? +(tb3.precip.caco3p || 0).toFixed(2) : null, bic: tb3 ? !!tb3.bicLogged : null };
    out.tools = document.querySelectorAll('#chem-tools .tool').length;
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe88.html', page);
console.log('probe88.html ok');
