/* mkprobe98.mjs — v5.57 探针：容量瓶（定容/超刻度/摇匀/浓度）+ 移液管（润洗/吸取/转移）+ 两模板 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  const texts = () => S.C.log.map(x => String(x.txt || '').replace(/<[^>]+>/g, ''));
  const hasLog = s => texts().some(t => t.indexOf(s) >= 0);
  const mark = k => document.getElementById('T').textContent = 'AT ' + k + ' ' + JSON.stringify(Object.assign({ err: out.err }, out));
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(250);
    out.chemCount = NB.catalog.chem.length;
    out.tools = document.querySelectorAll('#chem-tools .tool').length;

    /* ---- 1. 移液管：润洗 → 吸取 25.00 → 转入容量瓶 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const bk = A.addItem('beaker'); bk.x = 120; bk.y = 468 - 110;
    A.addReagent(bk, 'naoh'); A.addReagent(bk, 'naoh');
    const cf = A.addItem('cflask'); cf.x = 330; cf.y = 468 - 152;
    const pp = A.addItem('pipette'); pp.x = 200; pp.y = 300;
    mark('A1');
    out.s0 = { bkVol: bk.vol, bkNaoh: +(bk.solutes.naoh || 0).toFixed(2), cfVol: cf.vol || 0 };
    const f0 = A.pipFill(pp, bk, 25);
    out.s1_fill = { ok: !!f0.ok, take: f0.take, pipVol: pp.pip && pp.pip.vol,
      bkLeft: +bk.vol.toFixed(2), bkNaohLeft: +(bk.solutes.naoh || 0).toFixed(2),
      cutNaoh: +(pp.pip.solutes.naoh || 0).toFixed(2) };
    const d0 = A.pipDeliver(pp, cf);
    out.s2_deliver = { ok: !!d0.ok, moved: d0.moved, cfVol: +cf.vol.toFixed(2),
      cfNaoh: +(cf.solutes.naoh || 0).toFixed(2), conc: A.flaskConc(cf) };

    /* ---- 2. 定容：接近刻度 → 逐滴 → 正好；超刻度分两档 ---- */
    mark('A2');
    const a1 = A.flaskFill(cf, 'approx');
    const a2 = A.flaskFill(cf, 'approx');
    out.s3_approx = { r1: a1, r2: a2, vol: +cf.vol.toFixed(2) };
    for (let i = 0; i < 1200 && cf.vol < 99.98; i++) A.flaskFill(cf, 'drip');
    out.s4_drip = { vol: +cf.vol.toFixed(2), over: !!cf.over, conc: A.flaskConc(cf) };
    const sh = A.flaskShake(cf);
    out.s5_shake = { ok: !!sh.ok, c: sh.c, mixed: !!cf.mixed };
    A.renderChem();
    await sleep(150);
    const g = document.querySelector('#chem-svg .item-g[data-id="' + cf.id + '"]');
    out.s6_dom = { has: !!g, texts: g ? String(g.textContent).replace(/\\s+/g, ' ').slice(0, 40) : '' };

    /* 超刻度：仰视 / 俯视 */
    const u = A.flaskEye(cf, 'up');
    out.s7_up = { vol: u.vol, over: !!cf.over, eye: cf.eye, conc: A.flaskConc(cf).c };
    const dn = A.flaskEye(cf, 'down');
    out.s8_down = { vol: dn.vol, over: !!cf.over, eye: cf.eye, conc: A.flaskConc(cf).c };
    out.s9_ratio = { upC: out.s7_up.conc, downC: out.s8_down.conc, upLess: out.s7_up.conc < out.s8_down.conc };

    /* ---- 3. 模板：移液管 + 容量瓶 ---- */
    mark('A3');
    const iM = NB.catalog.chem.findIndex(e => e.name === '配制一定浓度的溶液：移液管 + 容量瓶');
    out.tplM = iM;
    A.expStart('chem', iM);
    await sleep(1200);
    const pt = find('pipette')[0], cft = find('cflask')[0], bkt = find('beaker')[0];
    out.m0 = { step: S.EXP ? S.EXP.step : -1 };
    pt.rinsed = true; await sleep(1300);
    out.m1 = { step: S.EXP ? S.EXP.step : -1 };
    A.pipFill(pt, bkt, 25); await sleep(1300);
    out.m2 = { step: S.EXP ? S.EXP.step : -1, pipVol: pt.pip && pt.pip.vol };
    A.pipDeliver(pt, cft); await sleep(1300);
    out.m3 = { step: S.EXP ? S.EXP.step : -1, cfVol: +cft.vol.toFixed(2) };
    A.flaskFill(cft, 'approx'); await sleep(1300);
    out.m4 = { step: S.EXP ? S.EXP.step : -1, vol: +cft.vol.toFixed(2) };
    for (let i = 0; i < 1200 && cft.vol < 99.98; i++) A.flaskFill(cft, 'drip');
    await sleep(1400);
    out.m5 = { step: S.EXP ? S.EXP.step : -1, vol: +cft.vol.toFixed(2) };
    A.flaskShake(cft); await sleep(1600);
    out.m6 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1, c: A.flaskConc(cft).c };

    /* ---- 4. 模板：定容误差 ---- */
    const iE = NB.catalog.chem.findIndex(e => e.name === '定容误差：仰视与俯视刻度线');
    out.tplE = iE;
    A.expStart('chem', iE);
    await sleep(1200);
    const cs = find('cflask');
    out.e0 = { step: S.EXP ? S.EXP.step : -1, n: cs.length };
    A.flaskEye(cs[0], 'up'); await sleep(1300);
    out.e1 = { step: S.EXP ? S.EXP.step : -1, vol: +cs[0].vol.toFixed(2) };
    A.flaskEye(cs[1], 'down'); await sleep(1300);
    out.e2 = { step: S.EXP ? S.EXP.step : -1, vol: +cs[1].vol.toFixed(2) };
    A.flaskEye(cs[2], 'level'); await sleep(1600);
    out.e3 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      cs: cs.map(c => ({ v: +c.vol.toFixed(1), c: A.flaskConc(c).c })) };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe98.html', page);
console.log('probe98.html ok');
