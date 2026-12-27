/* mkprobe133.mjs — v5.77 两个小灯泡模板逐步打分 */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {}; const errs = [];
  const A = NB.api, P = NB.state.P, DT = NB.state.DT, TB = NB.state.TB;
  const B = () => P.parts.find(p => p.type === 'bulbt');
  const SW = () => P.parts.find(p => p.type === 'switch');
  const RH = () => P.parts.find(p => p.type === 'rheostat');
  const RAT = [1, 0.75, 0.6, 0.45, 0.35];
  const rec = async (r) => { RH().props.ratio = r; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(2300); P.res = A.solveCircuit(); P.sel = B().id; A.dtRecord(); await sleep(200); };
  try {
    await sleep(700);
    /* ---------- 模板 1 ---------- */
    const i1 = NB.catalog.phy.findIndex(d => d.name.indexOf('小灯泡的 I–U 图线') === 0);
    A.expStart('phy', i1); await sleep(1200);
    const trace = [];
    for (let k = 0; k < 40; k++) {
      const st = NB.state.EXP.step, n = NB.state.EXP.def.steps.length;
      trace.push(st);
      if (st >= n) break;
      if (st === 0) { B().props.heatT = 0; RH().props.ratio = 1; P.res = A.solveCircuit(); A.renderPhy(); await sleep(400); continue; }
      if (st === 1) { SW().props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(400); continue; }
      if (st >= 2 && st <= 4) {
        const idx = Math.min(4, DT.rows.length);
        await rec(RAT[idx]); continue;
      }
      if (st === 5) { TB.tables = []; document.getElementById('dt-filltable').click(); await sleep(500); continue; }
      await sleep(300);
    }
    out.t1 = { step: NB.state.EXP.step, n: NB.state.EXP.def.steps.length, score: Math.round(NB.state.EXP.score - (NB.state.EXP.pen || 0)), rows: DT.rows.length, trace: trace.join(','), tbl: (TB.tables[0] || {}).rows };

    /* ---------- 模板 2 ---------- */
    const i2 = NB.catalog.phy.findIndex(d => d.name.indexOf('小灯泡和定值电阻：通了电') === 0);
    A.expStart('phy', i2); await sleep(1200);
    const tr2 = [];
    for (let k = 0; k < 40; k++) {
      const st = NB.state.EXP.step, n = NB.state.EXP.def.steps.length;
      tr2.push(st);
      if (st >= n) break;
      if (st === 0) { B().props.heatT = 0; RH().props.ratio = 1; P.res = A.solveCircuit(); A.renderPhy(); await sleep(400); continue; }
      if (st === 1) { SW().props.closed = true; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(600); continue; }
      if (st === 2) { RH().props.ratio = 0.2; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector(); await sleep(900); continue; }
      if (st === 3) { await sleep(1200); continue; }
      if (st === 4) { P.res = A.solveCircuit(); P.sel = B().id; A.dtRecord(); await sleep(400); continue; }
      if (st === 5) { SW().props.closed = false; P.res = A.solveCircuit(); A.renderPhy(); await sleep(2500); continue; }
      await sleep(300);
    }
    out.t2 = { step: NB.state.EXP.step, n: NB.state.EXP.def.steps.length, score: Math.round(NB.state.EXP.score - (NB.state.EXP.pen || 0)), rows: DT.rows.length, R: DT.rows.map(r => +(r.U / r.I).toFixed(2)), trace: tr2.join(',') };
  } catch (e) { errs.push(String(e && e.stack || e)); }
  document.getElementById('T').textContent = JSON.stringify({ err: errs, out });
})();
`;
const page = dist.replace('</body>', '<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>' + js + '</script>\n</body>');
fs.writeFileSync('probe133.html', page);
console.log('ok');
