/* mkprobe130.mjs — v5.76 探针：伏安法多组数据 + U–I 拟合求 R + 一键填画布表格 + 2 个新模板 + 3 道物理题 */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const errs = [];
  window.addEventListener('error', e => errs.push(String(e.message)));
  try {
    out.ver = NB.version;
    out.chemCount = NB.catalog.chem.length;
    out.phyCount = NB.catalog.phy.length;
    out.qb = A.QB.length;
    out.names = ['伏安法测未知电阻：5 组数据拟合求 R', '伏安法测电阻的操作规范：先断后接、滑片置最大'];
    out.found = out.names.map(n => NB.catalog.phy.some(d => d.name === n));

    /* ---- 1. ohm5 预设 + 各组电压电流 ---- */
    A.preset('ohm5', true);
    const rhe = NB.state.P.parts.find(p => p.type === 'rheostat');
    const sw = NB.state.P.parts.find(p => p.type === 'switch');
    const rx = NB.state.P.parts.find(p => p.type === 'resistor');
    const vm = NB.state.P.parts.find(p => p.type === 'voltmeter');
    sw.props.closed = true;
    const pts = [];
    for (const ratio of [1, 0.8, 0.6, 0.4, 0.2]) {
      rhe.props.ratio = ratio;
      NB.state.P.res = A.solveCircuit();
      const I = Math.abs(NB.state.P.res.battI || 0);
      const U = Math.abs(((NB.state.P.res.branch[rx.id] || {}).U) || 0);
      pts.push({ ratio, I: +I.toFixed(4), U: +U.toFixed(3), R: +(U / I).toFixed(2) });
    }
    out.pts = pts;
    out.rx = rx.props.r;

    /* ---- 2. 记录 5 组 → fitR → 填表 ---- */
    NB.state.DT.rows = [];
    for (const ratio of [1, 0.8, 0.6, 0.4, 0.2]) {
      rhe.props.ratio = ratio;
      NB.state.P.res = A.solveCircuit();
      NB.state.P.sel = rx.id;
      A.dtRecord();
    }
    out.rows = NB.state.DT.rows.length;
    const f = A.fitR();
    out.fit = f ? { R: +f.R.toFixed(3), mean: +f.mean.toFixed(3), dev: +f.dev.toFixed(3), b: +f.b.toFixed(4), r2: +f.r2.toFixed(5), n: f.count } : null;
    /* fitEMF 在电阻场景应返回负 r（不显示），确认不会误报 */
    out.fitEMF = (() => { const g = A.fitEMF(); return g ? { E: +g.E.toFixed(2), r: +g.r.toFixed(2) } : null; })();

    NB.state.TB.tables = [];
    document.getElementById('dt-filltable').click();
    await sleep(200);
    const t = NB.state.TB.tables[0];
    out.table = t ? { cols: t.cols, rows: t.rows, names: t.names, first: t.cells[0], last: t.cells[t.rows - 1], dom: document.querySelectorAll('#phy-tblayer .nbt-in').length } : null;

    /* ---- 3. 模板逐个跑 ---- */
    const runSteps = async (name, opt) => {
      const i = NB.catalog.phy.findIndex(d => d.name === name);
      if (i < 0) return { miss: true };
      A.expStart('phy', i);
      const t0 = Date.now();
      const trail = [];
      let last = -1, done = false;
      while (Date.now() - t0 < (opt.limit || 60000)) {
        const step = NB.state.EXP.step;
        if (step !== last) { trail.push(step); last = step; }
        if (opt.onStep) opt.onStep(step);
        if (step >= opt.total) break;
        await sleep(250);
      }
      return { total: opt.total, step: NB.state.EXP.step, trail, score: NB.state.EXP.score };
    };

    out.t1 = await runSteps(out.names[0], {
      total: 6, limit: 60000,
      onStep: step => {
        const sw2 = NB.state.P.parts.find(p => p.type === 'switch');
        const rh = NB.state.P.parts.find(p => p.type === 'rheostat');
        if (!sw2 || !rh) return;
        if (step === 0 && !sw2.props.closed) { sw2.props.closed = true; NB.state.P.res = A.solveCircuit(); return; }
        if (step >= 1 && step <= 3) {
          const want = [1, 0.8, 0.6, 0.4, 0.2][NB.state.DT.rows.length] ?? 0.2;
          rh.props.ratio = want;
          NB.state.P.res = A.solveCircuit();
          NB.state.P.sel = (NB.state.P.parts.find(p => p.type === 'resistor') || {}).id;
          if (NB.state.DT.rows.length < 5) A.dtRecord();
        }
        if (step === 5) {
          if (!NB.state.TB.tables.length || NB.state.TB.tables[0].rows < 5) document.getElementById('dt-filltable').click();
        }
      }
    });
    out.t1State = { rows: NB.state.DT.rows.length, tb: NB.state.TB.tables.length ? { rows: NB.state.TB.tables[0].rows, first: NB.state.TB.tables[0].cells[0] } : null };

    out.t2 = await runSteps(out.names[1], {
      total: 5, limit: 40000,
      onStep: step => {
        const sw2 = NB.state.P.parts.find(p => p.type === 'switch');
        const rh = NB.state.P.parts.find(p => p.type === 'rheostat');
        if (!sw2 || !rh) return;
        if (step === 0 && rh.props.ratio < 0.9) { rh.props.ratio = 1; NB.state.P.res = A.solveCircuit(); return; }
        if (step === 2 && !sw2.props.closed) { sw2.props.closed = true; NB.state.P.res = A.solveCircuit(); return; }
        if (step === 3 && NB.state.DT.rows.length < 1) { NB.state.P.sel = (NB.state.P.parts.find(p => p.type === 'resistor') || {}).id; A.dtRecord(); return; }
        if (step === 4 && sw2.props.closed) { sw2.props.closed = false; NB.state.P.res = A.solveCircuit(); }
      }
    });
    out.t2State = { rows: NB.state.DT.rows.length, closed: (NB.state.P.parts.find(p => p.type === 'switch') || {}).props.closed };

    /* ---- 4. 新题 ---- */
    out.p75 = A.qzScoreRate(A.QB.find(q => q.id === 'p75'), 10);
    out.p76a = (A.QB.find(q => q.id === 'p76') || {}).a;
    out.p77a = (A.QB.find(q => q.id === 'p77') || {}).a;
  } catch (e) { out.fatal = String(e && e.stack || e); }
  out.err = errs.slice(0, 4);
  document.getElementById('T').textContent = JSON.stringify(out);
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe130.html', page);
console.log('ok');
