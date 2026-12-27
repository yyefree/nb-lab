/* mkprobe132.mjs — v5.77：小灯泡 I–U 曲线（fitCurve 判定 / 冷态参考线 / 填表 / 两个新模板 / p78-p80） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = []; const err = [];
  const ok = (k, v) => log.push({ k, v });
  try {
    await sleep(700);
    const A = NB.api, P = NB.state.P, DT = NB.state.DT, TB = NB.state.TB;
    ok('version', NB.version);
    ok('chemCount', NB.catalog.chem.length);
    ok('phyCount', NB.catalog.phy.length);
    ok('qb', NB.api.QB ? NB.api.QB.length : -1);

    const i1 = NB.catalog.phy.findIndex(d => d.name.indexOf('小灯泡的 I–U 图线') === 0);
    const i2 = NB.catalog.phy.findIndex(d => d.name.indexOf('小灯泡和定值电阻') === 0);
    ok('tCurve', i1); ok('tCmp', i2);
    ok('presetHasBulb5', typeof A.preset === 'function');

    A.expStart('phy', i1);
    await sleep(1200);
    const b = P.parts.find(p => p.type === 'bulbt');
    const sw = P.parts.find(p => p.type === 'switch');
    const rhe = P.parts.find(p => p.type === 'rheostat');
    ok('bulbFound', !!b); ok('vmRange', (P.parts.find(p => p.type === 'voltmeter') || {props:{}}).props.range);

    let score0 = null;
    const steps0 = [...document.querySelectorAll('#phy-exp .step-ok, #phy-exp .step')].length;
    ok('stepCount', steps0);

    rhe.props.ratio = 1; sw.props.closed = true;
    P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await sleep(1500);
    // 让灯丝热起来后逐个记录
    const ratios = [1, 0.75, 0.6, 0.45, 0.35];
    for (const r of ratios) {
      rhe.props.ratio = r;
      P.res = A.solveCircuit();
      A.renderPhy(); A.renderPhyInspector();
      await sleep(2300);
      P.res = A.solveCircuit();
      P.sel = b.id;
      A.dtRecord();
      await sleep(260);
    }
    ok('rows', DT.rows.length);
    ok('U', DT.rows.map(r => +r.U.toFixed(2)));
    ok('I', DT.rows.map(r => +r.I.toFixed(3)));
    const rr = DT.rows.map(r => +(r.U / r.I).toFixed(2));
    ok('R', rr);
    const fr = A.fitR(); const cv = A.fitCurve();
    ok('fitR', fr ? { R: +fr.R.toFixed(2), r2: +fr.r2.toFixed(3), spread: +((fr.max - fr.min) / fr.min * 100).toFixed(1) } : null);
    ok('fitCurve', cv ? { up: cv.up, curve: cv.curve, R0: +cv.R0.toFixed(2), Rn: +cv.Rn.toFixed(2), pct: +cv.pct.toFixed(1), n: cv.n } : null);
    ok('panelCurveText', (document.getElementById('dt-body') || {}).innerText ? document.getElementById('dt-body').innerText.indexOf('是弯的') >= 0 : false);
    ok('chartRefLine', (document.getElementById('dt-chart') || {}).innerHTML ? document.getElementById('dt-chart').innerHTML.indexOf('冷态 10 Ω 参考线') >= 0 : false);

    // 模板 1 逐步推进
    A.expStart('phy', i1); await sleep(1000);
    const B = P.parts.find(p => p.type === 'bulbt'), S = P.parts.find(p => p.type === 'switch'), RH = P.parts.find(p => p.type === 'rheostat');
    RH.props.ratio = 1; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(600);
    ok('s1', A.expStart ? 'ok' : '');
    B.props.heatT = 0; S.props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(700);
    for (const r of [1, 0.75, 0.6, 0.45, 0.35]) {
      RH.props.ratio = r; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(2300);
      P.res = A.solveCircuit(); P.sel = B.id; A.dtRecord(); await sleep(240);
    }
    TB.tables = []; document.getElementById('dt-filltable').click(); await sleep(300);
    const t1 = TB.tables[0];
    ok('t1', { score: document.getElementById('phy-exp') ? (document.querySelector('#phy-exp .score, #phy-exp .exp-score') || {}).textContent : null, tableRows: t1 ? t1.rows : 0, cols: t1 ? t1.cols : 0 });

    // 模板 2
    A.expStart('phy', i2); await sleep(1000);
    const B2 = P.parts.find(p => p.type === 'bulbt'), S2 = P.parts.find(p => p.type === 'switch'), R2 = P.parts.find(p => p.type === 'rheostat');
    R2.props.ratio = 1; B2.props.heatT = 0; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(400);
    S2.props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(300);
    P.res = A.solveCircuit(); P.sel = B2.id; A.dtRecord(); await sleep(300);
    ok('t2row', DT.rows.length);

    // 题库
    const q = id => NB.api.QB.find(x => x.id === id);
    ok('p78', q('p78') ? q('p78').a : null);
    ok('p79', q('p79') ? q('p79').a : null);
    ok('p80', q('p80') ? { a: q('p80').a, tol: q('p80').tol } : null);
  } catch (e) { err.push(String(e && e.stack || e)); }
  document.getElementById('T').textContent = JSON.stringify({ err, log });
})();
`;
const page = dist.replace('</body>', '<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>' + js + '</script>\n</body>');
fs.writeFileSync('probe132.html', page);
console.log('ok');
