/* mkprobe93.mjs — v5.52 探针：试管夹 / 坩埚钳 / 加热规范 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  const btn = a => document.querySelector('#chem-inspector button[data-act="' + a + '"]');
  const texts = () => S.C.log.map(x => String(x.txt || '').replace(/<[^>]+>/g, ''));
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(250);
    out.chemCount = NB.catalog.chem.length;
    out.tools = document.querySelectorAll('#chem-tools .tool').length;

    /* ---- 1. 手工：夹住 → 松开的引用关系 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const tb = A.addItem('tube'); tb.x = 300; tb.y = 468 - 128;
    A.addReagent(tb, 'h2o');
    const cp = A.addItem('clamp'); cp.x = 120; cp.y = 468 - 26;
    A.renderChem(); A.renderInspector();
    await sleep(300);
    out.s0 = { inDom: !!document.querySelector('#chem-svg .item-g[data-id="' + cp.id + '"]') };
    S.C.sel = cp.id; A.renderChem(); A.renderInspector();
    await sleep(300);
    const g1 = btn('grip');
    out.s1_btn = !!g1;
    if (g1) g1.click();
    await sleep(400);
    out.s1 = { hold: cp.hold, clampId: tb.clampId, log: texts().slice(-1)[0] };
    out.s1_dom = !!document.querySelector('#chem-svg .item-g[data-id="' + cp.id + '"]');

    /* 松开 → 引用清空 */
    const u1 = btn('ungrip');
    out.s2_btn = !!u1;
    if (u1) u1.click();
    await sleep(300);
    out.s2 = { hold: cp.hold || null, clampId: tb.clampId || null };

    /* ---- 2. 未夹持就加热 → ⚠ 警告 ---- */
    A.lampPlace(tb.id);
    await sleep(1300);
    out.s3 = { heating: !!tb.heating, warn: texts().filter(s => s.indexOf('⚠') >= 0).length > 0 };

    /* 夹住后重新加热 → 规范提示 */
    cp.hold = tb.id; tb.clampId = cp.id; tb._norm = false; A.renderChem();
    await sleep(1300);
    out.s4 = { hot: texts().filter(s => s.indexOf('中上部') >= 0).length > 0 };

    /* ---- 3. 模板 A：试管夹规范操作 ---- */
    const i1 = NB.catalog.chem.findIndex(e => e.name === '加热试管里的液体（试管夹规范操作）');
    out.tplIdx1 = i1;
    A.expStart('chem', i1);
    await sleep(1100);
    const t1 = find('tube')[0], k1 = find('clamp')[0];
    out.t1_build = { step: S.EXP ? S.EXP.step : -1, lamp: find('lamp').length };
    k1.hold = t1.id; t1.clampId = k1.id; A.renderChem();
    await sleep(1300);
    out.t1_grip = { step: S.EXP ? S.EXP.step : -1 };
    A.lampPlace(t1.id);
    await sleep(1400);
    out.t1_heat = { step: S.EXP ? S.EXP.step : -1, heating: !!t1.heating };
    t1.temp = 99; A.renderChem();
    await sleep(1500);
    out.t1_boil = { step: S.EXP ? S.EXP.step : -1 };
    const lp1 = find('lamp')[0]; lp1.y = 100; A.renderChem();
    await sleep(1600);
    out.t1_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1, heating: !!t1.heating };

    /* ---- 4. 模板 B：坩埚钳夹取灼热蒸发皿 ---- */
    const i2 = NB.catalog.chem.findIndex(e => e.name === '用坩埚钳夹取灼热的蒸发皿');
    out.tplIdx2 = i2;
    A.expStart('chem', i2);
    await sleep(1500);
    const d2 = find('dish')[0], g2 = find('tongs')[0];
    out.t2_build = { step: S.EXP ? S.EXP.step : -1, heating: !!(d2 && d2.heating), temp: d2 && d2.temp };
    d2.temp = 85; A.renderChem();
    await sleep(1400);
    out.t2_hot = { step: S.EXP ? S.EXP.step : -1 };
    g2.hold = d2.id; d2.clampId = g2.id; A.renderChem();
    await sleep(1400);
    out.t2_grip = { step: S.EXP ? S.EXP.step : -1, dom: !!document.querySelector('#chem-svg .item-g[data-id="' + g2.id + '"]') };
    const lp2 = find('lamp')[0]; lp2.y = 100; A.renderChem();
    await sleep(1800);
    out.t2_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe93.html', page);
console.log('probe93.html ok');
