/* mkprobe102.mjs — v5.61 探针：电解水（U 形管两腿集气 2:1）+ 气体检验 + 两模板 */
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
    out.hasApi = ['waterEly','waterElyStop','waterGasTest'].every(k => typeof A[k] === 'function');

    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    out.e0 = A.waterEly(null, 10).err;      /* 无容器 → no_vessel */

    const uw = A.addItem('uwater'); uw.x = 250; uw.y = 468 - 136;
    out.e1 = A.waterEly(uw, 10).err;        /* 没水 → no_liq */
    A.addReagent(uw, 'h2o'); A.addReagent(uw, 'h2o');
    out.s0 = { vol: uw.vol, h2o: +(uw.solutes.h2o||0).toFixed(1), e2: A.waterEly(uw, 10).err };  /* 没电极 → need_electrode */

    const e1 = A.addItem('electrode'); e1.x = uw.x + 13; e1.y = uw.y - 12;
    out.s1 = { els: A.electrodesOf(uw).length, e3: A.waterEly(uw, 10).err };   /* 只有一支 → need_electrode */
    const e2 = A.addItem('electrode'); e2.x = uw.x + 81; e2.y = uw.y - 12;
    out.s2 = { els: A.electrodesOf(uw).length, e4: A.waterEly(uw, 10).err };   /* 没电源 → no_power */

    const bt = A.addItem('battery'); bt.x = uw.x + 140; bt.y = 468 - 58;
    A.renderChem(); await sleep(220);
    out.s3 = { dom: !!document.querySelector('#chem-svg .item-g[data-id="' + uw.id + '"]'),
      txt: (document.querySelector('#chem-svg .item-g[data-id="' + uw.id + '"]').textContent || '').trim().slice(0, 40) };

    const r1 = A.waterEly(uw, 10);
    A.renderChem(); await sleep(200);
    out.s4 = { r: r1, on: !!uw.wElyOn, pole0: e1.pole, pole1: e2.pole, gasBox: /H₂/.test(document.querySelector('#chem-svg .item-g[data-id="' + uw.id + '"]').textContent || '') };
    const r2 = A.waterEly(uw, 30);
    out.s5 = { h2: r2.h2, o2: r2.o2, ratio: r2.ratio, t: r2.t, vol: +uw.vol.toFixed(1) };

    /* 属性卡 */
    S.C.sel = uw.id; A.renderInspector(); await sleep(180);
    const box = document.getElementById('chem-inspector').textContent;
    out.s6 = { wBtn: !!document.querySelector('[data-act="wely"]'), testBtn: !!document.querySelector('[data-act="wtest"]'),
      noEly: !document.querySelector('[data-act="ely"]'), noLamp: !document.querySelector('[data-act="lamp"]'),
      ratioTxt: /2\\.00 : 1|\\.\\d+ : 1/.test(box), h2Txt: /阴极 H₂/.test(box) };

    /* 投毒：非蒸馏水 */
    const uw2 = A.addItem('uwater'); uw2.x = 40; uw2.y = 468 - 136;
    const w1 = A.addItem('electrode'); w1.x = uw2.x + 13; w1.y = uw2.y - 12;
    const w2 = A.addItem('electrode'); w2.x = uw2.x + 81; w2.y = uw2.y - 12;
    A.addReagent(uw2, 'naclaq'); A.addReagent(uw2, 'naclaq');
    out.s7 = { e: A.waterEly(uw2, 10).err };   /* no_water */
    S.C.items = S.C.items.filter(o => o.id !== uw2.id);

    /* 检验气体：先验氢（不足）→ 通电 → 检验 */
    A.waterGasTest(uw, 'o2');
    out.s8 = { testO2: A.waterGasTest(uw, 'o2'), tested: !!uw.gasTested };
    A.waterEly(uw, 30); A.waterEly(uw, 30); A.waterEly(uw, 30);
    out.s9 = { h2: +uw.wely.h2.toFixed(1), o2: +uw.wely.o2.toFixed(1), t: uw.wely.t };
    const th = A.waterGasTest(uw, 'h2');
    const to = A.waterGasTest(uw, 'o2');
    out.s10 = { th, to, tested: uw.gasTested, low: A.waterGasTest(uw, 'h2').err };

    /* 收满 */
    let rf = null;
    for (let i = 0; i < 30; i++) { rf = A.waterEly(uw, 30); if (rf.err === 'full' || rf.full) break; }
    out.s11 = { rf, full: !!uw.welyFull, hint: /气体已收满/.test((A.renderInspector(), document.getElementById('chem-inspector').textContent)) };
    A.waterElyStop(uw);
    out.s12 = { on: !!uw.wElyOn };

    /* ---- 模板 1：电解水 ---- */
    const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('电解水：U 形管两腿集气') === 0);
    out.tpl1 = i1;
    A.expStart('chem', i1); await sleep(1500);
    const uwT = find('uwater')[0];
    out.t0 = { step: S.EXP ? S.EXP.step : -1, vol: +uwT.vol.toFixed(0), els: A.electrodesOf(uwT).length, hasBt: find('battery').length > 0 };
    A.waterEly(uwT, 10); await sleep(1400);
    out.t1 = { step: S.EXP ? S.EXP.step : -1, h2: +uwT.wely.h2.toFixed(1) };
    A.waterEly(uwT, 10); await sleep(1400);
    out.t2 = { step: S.EXP ? S.EXP.step : -1, ratio: +(uwT.wely.h2 / uwT.wely.o2).toFixed(2) };
    A.waterGasTest(uwT, 'h2'); await sleep(1300);
    A.waterGasTest(uwT, 'o2'); await sleep(1400);
    out.t3 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };

    /* ---- 模板 2：电解水 vs 电解 CuCl₂ ---- */
    const i2 = NB.catalog.chem.findIndex(e => e.name.indexOf('电解水与电解氯化铜') === 0);
    out.tpl2 = i2;
    A.expStart('chem', i2); await sleep(1700);
    const uwU = find('uwater')[0], bkU = find('beaker').find(v => (v.solutes.cucl2||0) > 0.4);
    out.u0 = { step: S.EXP ? S.EXP.step : -1, uwEls: A.electrodesOf(uwU).length, bkEls: bkU ? A.electrodesOf(bkU).length : -1 };
    A.waterEly(uwU, 10); await sleep(1400);
    out.u1 = { step: S.EXP ? S.EXP.step : -1 };
    A.electrolyze(bkU, 10); await sleep(1400);
    out.u2 = { step: S.EXP ? S.EXP.step : -1 };
    A.electrolyze(bkU, 10); await sleep(1500);
    out.u3 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe102.html', page);
console.log('probe102.html ok');
