/* mkprobe101.mjs — v5.60 探针：原电池（铜锌双液 + 盐桥）判定/放电/电动势/两极变化 + 两模板 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(250);
    out.chemCount = NB.catalog.chem.length;
    out.tools = document.querySelectorAll('#chem-tools .tool').length;
    out.hasApi = ['platesOf','galvanicSetup','galvanize','galvanicStop','galvanicEmf'].every(k => typeof A[k] === 'function');

    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    /* 空台面：应当报 need_two_cells */
    out.e0 = A.galvanize(10).err;

    const a = A.addItem('beaker'); a.x = 140; a.y = 468 - 110;
    A.addReagent(a, 'znso4'); A.addReagent(a, 'znso4');
    const b = A.addItem('beaker'); b.x = 320; b.y = 468 - 110;
    A.addReagent(b, 'cuso4'); A.addReagent(b, 'cuso4');
    out.s0 = { aVol: a.vol, znso4: +(a.solutes.znso4||0).toFixed(1), bVol: b.vol, cuso4: +(b.solutes.cuso4||0).toFixed(1) };

    const zp = A.addItem('znplate'); zp.x = a.x + 40; zp.y = a.y - 14;
    out.e1 = A.galvanize(10).err;                       /* 只有锌片 → no_cu */
    const cp = A.addItem('cuplate'); cp.x = b.x + 40; cp.y = b.y - 14;
    out.s1 = { platesA: A.platesOf(a).length, platesB: A.platesOf(b).length, e2: A.galvanize(10).err };  /* 无盐桥 → no_bridge */

    const sb = A.addItem('saltbridge'); sb.x = 226; sb.y = 330;   /* 先架高：腿没插进液面 */
    const gv = A.addItem('galv'); gv.x = 470; gv.y = 468 - 62;
    A.renderChem(); await sleep(200);
    out.s1b = { e: A.galvanize(10).err, ok: A.galvanicSetup().ok };
    sb.y = 406;                                                    /* 拖到液面以下 */
    A.renderChem(); await sleep(180);
    const g1 = A.galvanicSetup();
    out.s2 = { ok: g1.ok, emf: g1.emf, znIsA: g1.znV === a, cuIsB: g1.cuV === b,
      sbDom: !!document.querySelector('#chem-svg .item-g[data-id="' + sb.id + '"]'),
      gvDom: !!document.querySelector('#chem-svg .item-g[data-id="' + gv.id + '"]'),
      sbLive: !!sb.live };

    const r1 = A.galvanize(10);
    out.s3 = { r: r1, cellOn: !!b.cellOn, znDiss: +(zp.dissolved||0).toFixed(2),
      cuGrow: +(cp.grown||0).toFixed(2), cuso4Left: +(b.solutes.cuso4||0).toFixed(2),
      znso4Now: +(a.solutes.znso4||0).toFixed(2), style: A.liquidStyle(b).note, gvLive: !!gv.live };
    const r2 = A.galvanize(30);
    out.s4 = { e: r2.e, i: r2.i, t: r2.t, left: r2.left, style: A.liquidStyle(b).note, alpha: A.liquidStyle(b).alpha };

    /* 属性卡：锌杯与铜杯 */
    S.C.sel = a.id; A.renderInspector(); await sleep(150);
    out.s5 = { znBtn: !!document.querySelector('[data-act="gv"]'), txt: /负极/.test(document.getElementById('chem-inspector').textContent),
      hasEmf: /1\\.\\d+ V/.test(document.getElementById('chem-inspector').textContent) };
    S.C.sel = b.id; A.renderInspector(); await sleep(120);
    out.s6 = { cuTxt: /正极/.test(document.getElementById('chem-inspector').textContent) };

    /* 耗尽 */
    let r3 = null;
    for (let i = 0; i < 20; i++) { r3 = A.galvanize(30); if (r3.err === 'spent' || r3.done) break; }
    out.s7 = { r: r3, done: !!b.cellDone, left: +((b.solutes.cuso4)||0).toFixed(2), style: A.liquidStyle(b).note,
      znDiss: +(zp.dissolved||0).toFixed(1) };
    A.galvanicStop();
    out.s8 = { cellOn: !!b.cellOn };

    /* ---- 模板 1 ---- */
    const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('原电池：铜锌双液电池') === 0);
    out.tpl1 = i1;
    A.expStart('chem', i1); await sleep(1500);
    const g2 = A.galvanicSetup();
    out.t0 = { step: S.EXP ? S.EXP.step : -1, ok: g2.ok, emf: g2.emf };
    const zA = find('znplate')[0], cA = find('cuplate')[0];
    const rA = A.galvanize(10); await sleep(1400);
    out.t1 = { step: S.EXP ? S.EXP.step : -1, zn: +(zA.dissolved||0).toFixed(2), cu: +(cA.grown||0).toFixed(2) };
    const rB = A.galvanize(30); await sleep(1500);
    out.t2 = { step: S.EXP ? S.EXP.step : -1, cu: +(rB.cu||0).toFixed(2) };
    const rC = A.galvanize(30); await sleep(1600);
    out.t3 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1, cu: +(rC.cu||0).toFixed(2) };

    /* ---- 模板 2 ---- */
    const i2 = NB.catalog.chem.findIndex(e => e.name.indexOf('原电池与电解池：能量转化') === 0);
    out.tpl2 = i2;
    A.expStart('chem', i2); await sleep(1600);
    const bkEly = find('beaker').find(v => (v.solutes.cucl2||0) > 0.4);
    out.u0 = { step: S.EXP ? S.EXP.step : -1, elyb: !!bkEly, els: bkEly ? A.electrodesOf(bkEly).length : -1 };
    A.electrolyze(bkEly, 10); await sleep(1400);
    out.u1 = { step: S.EXP ? S.EXP.step : -1 };
    const g3 = A.galvanicSetup();
    out.u2 = { step: S.EXP ? S.EXP.step : -1, ok: g3.ok };
    A.galvanize(10); await sleep(1400);
    out.u3 = { step: S.EXP ? S.EXP.step : -1 };
    A.galvanize(30); await sleep(1700);
    out.u4 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe101.html', page);
console.log('probe101.html ok');
