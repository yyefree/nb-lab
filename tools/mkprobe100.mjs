/* mkprobe100.mjs — v5.59 探针：电解 CuCl₂（电极判定/电源/颜色变浅/两极产物）+ 两模板 */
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
    out.hasApi = ['electrodesOf','electrolyze','electrolyzeStop','ionReport'].every(k => typeof A[k] === 'function');

    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const bk = A.addItem('beaker'); bk.x = 150; bk.y = 468 - 110;
    A.addReagent(bk, 'cucl2'); A.addReagent(bk, 'cucl2');
    out.s0 = { vol: bk.vol, cucl2: +(bk.solutes.cucl2||0).toFixed(1),
      style: A.liquidStyle(bk).note, els: A.electrodesOf(bk).length };
    /* 无电极、无电源时的报错 */
    out.e1 = A.electrolyze(bk, 10);
    const e1 = A.addItem('electrode'); e1.x = bk.x + 22; e1.y = bk.y - 12;
    const e2 = A.addItem('electrode'); e2.x = bk.x + 60; e2.y = bk.y - 12;
    A.renderChem(); await sleep(120);
    out.s1 = { els: A.electrodesOf(bk).length };
    out.e2 = A.electrolyze(bk, 10);
    const bt = A.addItem('battery'); bt.x = 330; bt.y = 468 - 58;
    A.renderChem(); await sleep(150);
    const g = document.querySelector('#chem-svg .item-g[data-id="' + e1.id + '"]');
    out.s2 = { batteryInDom: !!document.querySelector('#chem-svg .item-g[data-id="' + bt.id + '"]'),
      electrodeInDom: !!g, txt: g ? String(g.textContent).replace(/\\s+/g,' ').slice(0,20) : '' };
    const r1 = A.electrolyze(bk, 10);
    out.s3 = { r: r1, style: A.liquidStyle(bk).note, cuDep: bk.cuDep, gas: bk.gasType };
    const r2 = A.electrolyze(bk, 30);
    out.s4 = { left: r2.left, t: r2.t, style: A.liquidStyle(bk).note, alpha: A.liquidStyle(bk).alpha };
    let r3 = null;
    for (let i = 0; i < 12; i++) { r3 = A.electrolyze(bk, 30); if (r3.err === 'spent' || r3.done) break; }
    out.s5 = { r: r3, done: !!bk.elyDone, left: +(bk.solutes.cucl2||0).toFixed(2), style: A.liquidStyle(bk).note };
    A.electrolyzeStop(bk);
    out.s6 = { elyOn: !!bk.elyOn, gas: !!bk.gas };

    /* 属性卡：按钮出现 */
    S.C.sel = bk.id; A.renderInspector(); await sleep(150);
    out.s7 = { elyBtn: !!document.querySelector('[data-act="ely"]'), hasCu: /阴极/.test(document.getElementById('chem-inspector').textContent) };

    /* ---- 模板 1 ---- */
    const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('电解氯化铜溶液：阴极析铜') === 0);
    out.tpl1 = i1;
    A.expStart('chem', i1); await sleep(1400);
    const b2 = find('beaker')[0];
    out.t0 = { step: S.EXP ? S.EXP.step : -1, vol: b2.vol, els: A.electrodesOf(b2).length };
    const rA = A.electrolyze(b2, 10); await sleep(1400);
    out.t1 = { step: S.EXP ? S.EXP.step : -1, cu: rA.cu };
    const rB = A.electrolyze(b2, 30); await sleep(1400);
    out.t2 = { step: S.EXP ? S.EXP.step : -1, t: rB.t };
    const rC = A.electrolyze(b2, 30); await sleep(1600);
    out.t3 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1, t: rC.t };

    /* ---- 模板 2 ---- */
    const i2 = NB.catalog.chem.findIndex(e => e.name.indexOf('电解到什么程度蓝色才褪去') === 0);
    out.tpl2 = i2;
    A.expStart('chem', i2); await sleep(1400);
    const b3 = find('beaker')[0];
    out.u0 = { step: S.EXP ? S.EXP.step : -1 };
    A.electrolyze(b3, 30); await sleep(1400);
    out.u1 = { step: S.EXP ? S.EXP.step : -1 };
    A.electrolyze(b3, 30); await sleep(1400);
    out.u2 = { step: S.EXP ? S.EXP.step : -1 };
    for (let i = 0; i < 10; i++) A.electrolyze(b3, 30);
    await sleep(1600);
    out.u3 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1, done: !!b3.elyDone };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe100.html', page);
console.log('probe100.html ok');
