/* mkprobe97.mjs — v5.56 探针：滴定管（装液/旋塞/快放/逐滴/半滴/终点/读数/模板） */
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

    /* ---- 1. 装液 / 旋塞 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const bu = A.addItem('burette'); bu.x = 322; bu.y = 78;
    const fl = A.addItem('flask'); fl.x = 300; fl.y = 468 - 122;
    A.addReagent(fl, 'hcl'); A.addReagent(fl, 'phenol');
    mark('A1');
    bu.cocked = true;
    const rOpen = A.buretteFill(bu, 'naoh');
    out.s0_open = { err: rOpen.err };
    bu.cocked = false;
    const rFill = A.buretteFill(bu, 'naoh');
    out.s1_fill = { ok: !!rFill.ok, vol: bu.vol, read: +A.buretteRead(bu).toFixed(2), id: rFill.id };

    /* 未开旋塞放液 → 报错 */
    const rClosed = A.buretteDrop(bu, fl, 1, false);
    out.s2_closed = { err: rClosed.err };
    bu.cocked = true;

    /* ---- 2. 快放 + 逐滴：pH 与终点 ---- */
    const seq = [];
    const snap = tag => seq.push({ tag, used: +(bu.used || 0).toFixed(2), read: +A.buretteRead(bu).toFixed(2),
      ph: +A.phOf(fl).ph.toFixed(2), kind: A.phOf(fl).kind,
      naoh: +(fl.solutes.naoh || 0).toFixed(2), hcl: +(fl.solutes.hcl || 0).toFixed(2),
      style: (A.liquidStyle(fl) || {}).note || '' });
    snap('init');
    A.buretteDrop(bu, fl, 5, false); snap('+5');
    A.buretteDrop(bu, fl, 5, false); snap('+10');
    A.buretteDrop(bu, fl, 5, false); snap('+15');
    A.buretteDrop(bu, fl, 1, false); snap('+16');
    A.buretteDrop(bu, fl, 1, false); snap('+17');
    A.buretteDrop(bu, fl, 1, false); snap('+18');
    A.buretteDrop(bu, fl, 1, false); snap('+19');
    /* 剩下 1 mL 用滴加：20 滴 */
    for (let i = 0; i < 25; i++) { A.buretteDrop(bu, fl, 1, true); snap('d' + (i + 1)); if (A.phOf(fl).kind === 'base') break; }
    A.buretteDrop(bu, fl, 0.5, true); snap('half');
    out.s3_seq = seq;
    out.s4_end = { base: A.phOf(fl).kind === 'base', pink: (A.liquidStyle(fl) || {}).fill,
      endLogged: !!bu.endLogged, logHasEnd: hasLog('滴定终点') };

    mark('A2');
    /* ---- 3. 读数一致：读数 = 放出量，且 0 在上 ---- */
    out.s5_read = { read: +A.buretteRead(bu).toFixed(2), used: +(bu.used || 0).toFixed(2),
      volLeft: +bu.vol.toFixed(2), sum: +(A.buretteRead(bu) + bu.vol).toFixed(2) };

    /* ---- 4. 滴定管 DOM：刻度 / 读数浮标 / 旋塞 ---- */
    A.renderChem();
    await sleep(200);
    const g = document.querySelector('#chem-svg .item-g[data-id="' + bu.id + '"]');
    out.s6_dom = { has: !!g, texts: g ? String(g.textContent).replace(/\\s+/g, ' ').slice(0, 60) : '' };

    /* ---- 5. 模板：酸碱中和滴定 ---- */
    mark('A3');
    const iT = NB.catalog.chem.findIndex(e => e.name === '酸碱中和滴定：测定盐酸的浓度');
    out.tplT = iT;
    A.expStart('chem', iT);
    await sleep(1200);
    const bt = find('burette')[0], ft = find('flask')[0];
    out.t0 = { step: S.EXP ? S.EXP.step : -1 };
    A.buretteFill(bt, 'naoh');
    await sleep(1400);
    out.t1 = { step: S.EXP ? S.EXP.step : -1, read: +A.buretteRead(bt).toFixed(2) };
    await sleep(1400);
    out.t2 = { step: S.EXP ? S.EXP.step : -1 };
    bt.cocked = true;
    A.buretteDrop(bt, ft, 5, false); A.buretteDrop(bt, ft, 5, false); A.buretteDrop(bt, ft, 5, false);
    await sleep(1400);
    out.t3 = { step: S.EXP ? S.EXP.step : -1 };
    A.buretteDrop(bt, ft, 1, false); A.buretteDrop(bt, ft, 1, false); A.buretteDrop(bt, ft, 1, false); A.buretteDrop(bt, ft, 1, false);
    await sleep(1400);
    out.t4 = { step: S.EXP ? S.EXP.step : -1, used: +(bt.used || 0).toFixed(2) };
    for (let i = 0; i < 30; i++) { A.buretteDrop(bt, ft, 1, true); if (A.phOf(ft).kind === 'base') break; }
    await sleep(1800);
    out.t5 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      read: +A.buretteRead(bt).toFixed(2), c: +((1 * (bt.used || 0)) / 20).toFixed(3) };

    /* ---- 6. 模板：滴定管读数 ---- */
    const iR = NB.catalog.chem.findIndex(e => e.name === '滴定管读数：为什么 0 刻度在最上面');
    out.tplR = iR;
    A.expStart('chem', iR);
    await sleep(1200);
    const bs = find('burette');
    out.r0 = { step: S.EXP ? S.EXP.step : -1, n: bs.length,
      reads: bs.map(b => +A.buretteRead(b).toFixed(2)) };
    await sleep(1400);
    out.r1 = { step: S.EXP ? S.EXP.step : -1 };
    bs[0].cocked = true;
    const bkR = A.addItem('beaker'); bkR.x = 420; bkR.y = 404;
    A.buretteDrop(bs[0], bkR, 3, false);
    await sleep(1600);
    out.r2 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      reads: bs.map(b => +A.buretteRead(b).toFixed(2)) };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe97.html', page);
console.log('probe97.html ok');
