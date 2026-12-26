/* mkprobe26 — v4.9 电池内阻：路端电压跌落、U–I 拟合求 E 与 r、模板 9 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe26.html';
let html = fs.readFileSync(src, 'utf8');

html = html.replace('<head>', `<head><script>
window.__errs = [];
window.addEventListener('error', e => window.__errs.push(String(e.message)));
</script>`);

const script = `
<script>
setTimeout(async () => {
  const R = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const NB = window.NB, A = NB.api, P = NB.state.P, DT = NB.state.DT;
    R.version = NB.version;
    R.phy_exps = NB.catalog.phy.length;
    R.last_exp = NB.catalog.phy[NB.catalog.phy.length - 1].name;

    /* ---------- 1. 内阻导致端电压跌落 ---------- */
    P.parts = []; P.wires = []; P.sel = null;
    const mk = (type, x, y, props) => { const d = NB.state.PARTS ? NB.state.PARTS[type] : null; return null; };
    A.expStart('phy', 8);        // 测量电源的电动势和内阻
    await sleep(300);
    const bat = P.parts.find(p => p.type === 'battery');
    const sw = P.parts.find(p => p.type === 'switch');
    const rhe = P.parts.find(p => p.type === 'rheostat');
    R.bat_E = bat.props.voltage;
    R.bat_r = bat.props.r;
    sw.props.closed = true;
    P.res = A.solveCircuit(); A.renderPhy();
    await sleep(200);
    R.open_ok = !!P.res.ok && P.res.active;
    R.U_first = +P.res.battU.toFixed(3);
    R.I_first = +Math.abs(P.res.battI).toFixed(4);
    R.drop_ok = R.U_first < R.bat_E - 0.05;                    // 端电压低于电动势
    R.model_ok = Math.abs((R.bat_E - R.I_first * R.bat_r) - R.U_first) < 0.03;   // U = E - Ir

    /* 滑片减小阻值 → 电流变大、端电压更低 */
    rhe.props.ratio = 0.35; P.res = A.solveCircuit(); A.renderPhy(); await sleep(150);
    const U2 = P.res.battU, I2 = Math.abs(P.res.battI);
    rhe.props.ratio = 0.12; P.res = A.solveCircuit(); A.renderPhy(); await sleep(150);
    const U3 = P.res.battU, I3 = Math.abs(P.res.battI);
    R.mono = I2 > R.I_first && I3 > I2 && U2 < R.U_first && U3 < U2;

    /* ---------- 2. 记录 5 组并拟合 ---------- */
    DT.rows = [];
    const rr = [0.9, 0.7, 0.5, 0.3, 0.15];
    for (const k of rr) {
      rhe.props.ratio = k;
      P.res = A.solveCircuit(); A.renderPhy();
      A.dtRecord();
      await sleep(60);
    }
    R.rows = DT.rows.length;
    const f = A.fitEMF();
    R.fit_E = f ? +f.E.toFixed(2) : null;
    R.fit_r = f ? +f.r.toFixed(2) : null;
    R.fit_r2 = f ? +f.r2.toFixed(4) : null;
    R.fit_ok = !!f && Math.abs(f.E - R.bat_E) < 0.15 && Math.abs(f.r - R.bat_r) < 0.12 && f.r2 > 0.999;

    /* ---------- 3. 模板条件 ---------- */
    const def = NB.catalog.phy[8];
    R.conds = def.steps.map(s => { try { return s.c() ? 1 : 0; } catch (e) { return 'E'; } });

    /* ---------- 4. 内阻 0 时退化为理想电源 ---------- */
    bat.props.r = 0;
    P.res = A.solveCircuit(); A.renderPhy(); await sleep(120);
    R.ideal_U = +P.res.battU.toFixed(3);
    R.ideal_equals_E = Math.abs(P.res.battU - R.bat_E) < 0.02;

    /* 5Ω+20Ω 串联仍成立（回归）：复原焦耳模板数值关系 */
    A.expStart('phy', 7);
    await sleep(200);
    const sw2 = P.parts.find(p => p.type === 'switch');
    sw2.props.closed = true;
    P.res = A.solveCircuit(); A.renderPhy();
    await sleep(500);
    R.joule_I = +Math.abs(P.res.branch[P.parts.find(p => p.type === 'resistor').id].I).toFixed(3);
  } catch (e) {
    R.fatal = String(e && e.stack || e);
  }
  R.errs = window.__errs;
  const pre = document.createElement('pre');
  pre.id = 'T'; pre.textContent = JSON.stringify(R);
  document.body.appendChild(pre);
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync(out, html);
console.log('probe →', out);
