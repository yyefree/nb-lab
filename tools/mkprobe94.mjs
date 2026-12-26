/* mkprobe94.mjs — v5.53 探针：蒸馏（酒精 + 水 → 冷凝收集） */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  const texts = () => S.C.log.map(x => String(x.txt || '').replace(/<[^>]+>/g, ''));
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(250);
    out.chemCount = NB.catalog.chem.length;
    out.tools = document.querySelectorAll('#chem-tools .tool').length;

    /* ---- 1. 手工：蒸馏烧瓶 + 酒精水 + 冷凝管 + 接收瓶 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const df = A.addItem('distflask'); df.x = 140; df.y = 468 - 134;
    A.addReagent(df, 'h2o'); A.addReagent(df, 'etoh');
    const cd = A.addItem('condenser'); cd.x = 300; cd.y = 210;
    cd.a = df.id;
    const rc = A.addItem('flask'); rc.x = 400; rc.y = 468 - 122;
    cd.b = rc.id;
    A.renderChem(); A.renderInspector();
    await sleep(400);
    out.s0 = { dfVol: +df.vol.toFixed(1), etoh: +(df.solutes.etoh || 0).toFixed(1),
      dfInDom: !!document.querySelector('#chem-svg .item-g[data-id="' + df.id + '"]'),
      cdInDom: !!document.querySelector('#chem-svg .item-g[data-id="' + cd.id + '"]'),
      etohInLib: !!document.querySelector('#chem-tools') };

    /* 加热：lampPlace 应把蒸馏烧瓶架高、灯落台面 */
    A.lampPlace(df.id);
    await sleep(1200);
    out.s1 = { heating: !!df.heating, dfY: df.y, temp: df.temp };

    /* 等温度到 78 并蒸馏出液 */
    for (let i = 0; i < 30; i++) { await sleep(400); if ((rc.vol || 0) > 2) break; }
    out.s2 = { temp: +(df.temp || 0).toFixed(1), recv: +(cd.recv || 0).toFixed(1),
      rcVol: +(rc.vol || 0).toFixed(1), rcEtOH: +(rc.solutes.etoh || 0).toFixed(1),
      dfVol: +(df.vol || 0).toFixed(1), distLog: texts().filter(s => s.indexOf('冷凝') >= 0).length };

    /* 蒸馏完酒精后温度会升到 100 开始蒸水 */
    for (let i = 0; i < 40; i++) { await sleep(400); if ((df.solutes.etoh || 0) < 0.1) break; }
    out.s3 = { dfEtOH: +(df.solutes.etoh || 0).toFixed(2), recv: +(cd.recv || 0).toFixed(1),
      rcVol: +(rc.vol || 0).toFixed(1), temp: +(df.temp || 0).toFixed(1) };

    /* 接收瓶满 / 断开冷凝管的提示 */
    cd.a = null; df.noCondT = 0; df.boiling = false; df.solutes.h2o = 10; df.temp = 101;
    await sleep(1400);
    out.s4 = { noCondWarn: texts().filter(s => s.indexOf('冷凝管') >= 0 && s.indexOf('⚠') >= 0).length > 0 };

    /* ---- 2. 模板：蒸馏 ---- */
    const i1 = NB.catalog.chem.findIndex(e => e.name === '蒸馏：分离酒精和水的混合液');
    out.tplIdx = i1;
    A.expStart('chem', i1);
    await sleep(1200);
    const d2 = find('distflask')[0], c2 = find('condenser')[0], r2 = find('flask')[0];
    out.t1_build = { step: S.EXP ? S.EXP.step : -1, a: c2 && c2.a, b: c2 && c2.b };
    A.lampPlace(d2.id);
    await sleep(1600);
    out.t1_heat = { step: S.EXP ? S.EXP.step : -1, heating: !!d2.heating };
    for (let i = 0; i < 46; i++) { await sleep(500); if ((r2.vol || 0) >= 9.5) break; }
    await sleep(1600);
    out.t1_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      rcVol: +(r2.vol || 0).toFixed(1), temp: +(d2.temp || 0).toFixed(1) };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe94.html', page);
console.log('probe94.html ok');
