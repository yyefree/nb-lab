/* mkprobe25 — v4.8 电功率 / 焦耳定律：功率、电能累积、Q=I²Rt 比例、温升、数据表 P 列 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe25.html';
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
  const till = async (f, ms = 30000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await sleep(100); };
  try {
    const NB = window.NB, A = NB.api, P = NB.state.P, DT = NB.state.DT;
    R.version = NB.version;
    R.phy_exps = NB.catalog.phy.length;
    R.exp_names = NB.catalog.phy.map(e => e.name.slice(0, 10));

    /* ---------- 1. 串联预设：功率与电能累积 ---------- */
    A.preset('series', true);
    const bulb = P.parts.find(p => p.type === 'bulb');
    const bat = P.parts.find(p => p.type === 'battery');
    await sleep(300);
    R.series_bulb_U = +P.res.branch[bulb.id].U.toFixed(3);
    R.series_bulb_P = +P.res.branch[bulb.id].P.toFixed(3);
    R.series_batP = +(P.res.battU * Math.abs(P.res.battI)).toFixed(3);

    A.energyReset();
    await sleep(3000);
    const e1 = A.energyOf(bulb.id);
    R.after3s_W = +e1.W.toFixed(2);
    R.after3s_Q = +e1.Q.toFixed(2);
    R.EN_t = +A.EN.t.toFixed(1);
    R.totalJ = +A.EN.totalJ.toFixed(2);
    R.energy_matches_P = Math.abs(e1.W - R.series_bulb_P * A.EN.t) / Math.max(0.1, e1.W) < 0.35;
    R.Q_equals_W_for_bulb = Math.abs(e1.Q - e1.W) / Math.max(0.1, e1.W) < 0.2;   // 灯泡是纯电阻，Q≈W
    R.heatT_risen = (bulb.props.heatT || 0) > 0.5;

    /* ---------- 2. 焦耳定律：同电流下 Q ∝ R ---------- */
    A.expStart('phy', 7);   // 焦耳定律模板（索引 7）
    await sleep(400);
    const rs = P.parts.filter(p => p.type === 'resistor');
    R.joule_rs = rs.map(r => r.props.r);
    const sw = P.parts.find(p => p.type === 'switch');
    sw.props.closed = true;
    P.res = A.solveCircuit(); A.renderPhy();
    await sleep(6000);
    const q = rs.map(r => A.energyOf(r.id).Q);
    R.joule_Q = q.map(x => +x.toFixed(3));
    R.joule_ratio = +(Math.max(...q) / Math.max(1e-6, Math.min(...q))).toFixed(2);
    R.joule_ratio_ok = R.joule_ratio > 3.2 && R.joule_ratio < 4.8;   // 20Ω:5Ω = 4:1
    const I = Math.abs(P.res.branch[rs[0].id].I);
    R.joule_I = +I.toFixed(3);
    R.Q_theory = +(I * I * 20 * A.EN.t).toFixed(2);
    R.Q_measured = +A.energyOf(rs.find(r => r.props.r === 20).id).Q.toFixed(2);
    R.heatT = rs.map(r => +(r.props.heatT || 0).toFixed(1));

    /* 断电 → 温度下降 */
    const tHot = Math.max(...rs.map(r => r.props.heatT || 0));
    sw.props.closed = false;
    P.res = A.solveCircuit(); A.renderPhy();
    await sleep(3500);
    const tCold = Math.max(...rs.map(r => r.props.heatT || 0));
    R.cooling = +(tHot - tCold).toFixed(2);
    R.cooling_ok = tCold < tHot;
    const jdef = NB.catalog.phy[7];
    R.joule_conds = jdef.steps.map(s => { try { return s.c() ? 1 : 0; } catch (e) { return 'E'; } });

    /* ---------- 3. 额定功率模板：数据表 P 列 ---------- */
    A.expStart('phy', 6);   // 测额定功率模板（索引 6）
    await sleep(400);
    const b2 = P.parts.find(p => p.type === 'bulb');
    const rhe = P.parts.find(p => p.type === 'rheostat');
    /* 调滑片到灯泡电压 ≈2.5 V */
    let ratio = 1.0, guard = 0;
    while (guard++ < 60) {
      rhe.props.ratio = ratio;
      P.res = A.solveCircuit();
      const U = P.res.branch[b2.id] ? P.res.branch[b2.id].U : 0;
      if (Math.abs(U - 2.5) < 0.08) break;
      ratio += U < 2.5 ? -0.02 : 0.02;
      ratio = Math.max(0.02, Math.min(1, ratio));
    }
    R.rated_U = +P.res.branch[b2.id].U.toFixed(3);
    R.rated_I = +Math.abs(P.res.branch[b2.id].I).toFixed(4);
    R.rated_P = +(R.rated_U * R.rated_I).toFixed(3);
    A.dtRecord();
    await sleep(200);
    R.dt_rows = DT.rows.length;
    R.dt_P_col = DT.rows.length ? +(DT.rows[0].P || 0).toFixed(3) : null;
    R.dt_has_P = DT.rows.length > 0 && Math.abs((DT.rows[0].P || 0) - R.rated_P) < 0.05;

    /* 5 步条件体检 */
    const def = NB.catalog.phy[6];
    R.rated_conds = def.steps.map(s => { try { return s.c() ? 1 : 0; } catch (e) { return 'E'; } });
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
