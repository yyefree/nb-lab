/* mkprobe134.mjs — v5.78 两挡加热 / 并联分流 两个模板 + 电路计算卡 + 题库 p81~p83 */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {}; const errs = [];
  const A = NB.api, P = NB.state.P, DT = NB.state.DT, TB = NB.state.TB;
  const SS = () => P.parts.filter(p => p.type === 'switch');
  const RS = () => P.parts.filter(p => p.type === 'resistor');
  const gearTab = () => document.querySelector('#kb-tabs button[data-tab="gear"]');
  try {
    await sleep(700);
    /* ---------- 电路计算卡数值 ---------- */
    gearTab().click(); await sleep(300);
    out.gear = {
      open: !!(window.NB && true),
      out1: (document.getElementById('gear-out1') || {}).textContent,
      out2: (document.getElementById('gear-out2') || {}).textContent
    };

    /* ---------- 模板 1：两挡加热 ---------- */
    const i1 = NB.catalog.phy.findIndex(d => d.name.indexOf('两挡加热') === 0);
    A.expStart('phy', i1); await sleep(1200);
    const tr1 = []; const meas = [];
    const rec = async () => { P.res = A.solveCircuit(); P.sel = P.parts.find(p => p.type === 'resistor').id; A.dtRecord(); await sleep(200); };
    for (let k = 0; k < 40; k++) {
      const st = NB.state.EXP.step, n = NB.state.EXP.def.steps.length;
      tr1.push(st);
      if (st >= n) break;
      if (st === 0) { SS()[0].props.closed = false; SS()[1].props.closed = false; P.res = A.solveCircuit(); A.renderPhy(); await sleep(400); continue; }
      if (st === 1) { SS()[0].props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(500); meas.push({ step: 'low', I: +P.res.battI.toFixed(3) }); continue; }
      if (st === 2) { const b = P.parts.find(p => p.type === 'resistor'); meas.push({ step: 'lowU', U: +P.res.branch[b.id].U.toFixed(2), R: +(P.res.branch[b.id].U / P.res.branch[b.id].I).toFixed(2) }); await rec(); continue; }
      if (st === 3) { SS()[1].props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(600); meas.push({ step: 'high', I: +P.res.battI.toFixed(3), P: +(6 * P.res.battI).toFixed(2) }); continue; }
      if (st === 4) { await rec(); continue; }
      if (st === 5) { gearTab().click(); await sleep(400); continue; }
      await sleep(300);
    }
    out.t1 = { step: NB.state.EXP.step, n: NB.state.EXP.def.steps.length, score: Math.round(NB.state.EXP.score - (NB.state.EXP.pen || 0)), rows: DT.rows.length, R: DT.rows.map(r => +(r.U / r.I).toFixed(2)), trace: tr1.join(','), meas };

    /* ---------- 模板 2：并联分流 ---------- */
    const i2 = NB.catalog.phy.findIndex(d => d.name.indexOf('并联分流') === 0);
    A.expStart('phy', i2); await sleep(1200);
    const tr2 = []; const m2 = [];
    for (let k = 0; k < 40; k++) {
      const st = NB.state.EXP.step, n = NB.state.EXP.def.steps.length;
      tr2.push(st);
      if (st >= n) break;
      if (st === 0) { P.parts.find(p => p.type === 'switch').props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(600); m2.push({ step: 'main', I: +P.res.battI.toFixed(3) }); continue; }
      if (st === 1 || st === 2) { const rs = RS(); m2.push({ step: 'br', I1: +P.res.branch[rs[0].id].I.toFixed(3), I2: +P.res.branch[rs[1].id].I.toFixed(3) }); await sleep(400); continue; }
      if (st === 3) { gearTab().click(); await sleep(400); continue; }
      if (st === 4) { await sleep(400); continue; }
      await sleep(300);
    }
    out.t2 = { step: NB.state.EXP.step, n: NB.state.EXP.def.steps.length, score: Math.round(NB.state.EXP.score - (NB.state.EXP.pen || 0)), trace: tr2.join(','), m2 };

    /* ---------- 题库 ---------- */
    const qz = NB.catalog; const QQ = (window.NB.state && NB.state.QZ) || null;
    out.counts = { chem: NB.catalog.chem.length, phy: NB.catalog.phy.length };
  } catch (e) { errs.push(String(e && e.stack || e)); }
  document.getElementById('T').textContent = JSON.stringify({ err: errs, out });
})();
`;
const page = dist.replace('</body>', '<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>' + js + '</script>\n</body>');
fs.writeFileSync('probe134.html', page);
console.log('ok');
