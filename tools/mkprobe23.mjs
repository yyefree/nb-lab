/* mkprobe23 — v4.6 阿伦尼乌斯：温度组 → 活化能回归实测 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe23.html';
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
    const NB = window.NB, A = NB.api, C = NB.state.C;
    R.version = NB.version;
    R.chem_exps = NB.catalog.chem.length;
    R.exp_cat = NB.catalog.chem.some(e => e.name === '温度对速率常数的影响（求活化能）');

    A.expStart('chem', 14);
    const f = C.items.find(v => v.kind === 'flask');
    R.build_ok = !!(f && (f.solutes.h2o2 || 0) > 0 && f.solids.mno2 > 0);
    R.tab_analysis = A.KIN.tab === 'analysis';

    const till = async (fn, max = 30) => { const t0 = A.KIN.t; while (!fn() && A.KIN.t - t0 < max) await sleep(100); };
    /* 恒温水浴：持续把容器温度钉在目标值（加热/散热循环会把它拉回环境温度） */
    let hold = null;
    const setT = T => { if (hold) clearInterval(hold); hold = setInterval(() => { f.temp = T; }, 60); };

    /* 室温组 */
    await till(() => A.KIN.t > 3.4);
    R.t_room = Math.round(f.temp);
    R.v0_room = +A.KIN.v0.toFixed(4);
    A.recRun();
    await sleep(200);

    /* 35 ℃ 水浴 */
    setT(35);
    A.resetKinetics();
    await sleep(300);
    await till(() => A.KIN.t > 3.4);
    R.t_35 = Math.round(f.temp);
    R.v0_35 = +A.KIN.v0.toFixed(4);
    A.recRun();
    await sleep(200);

    /* 45 ℃ 水浴 */
    setT(45);
    A.resetKinetics();
    await sleep(300);
    await till(() => A.KIN.t > 3.4);
    R.t_45 = Math.round(f.temp);
    R.v0_45 = +A.KIN.v0.toFixed(4);
    A.recRun();
    await sleep(300);
    if (hold) clearInterval(hold);

    R.runs = A.KIN.runs.length;
    R.temps = A.KIN.runs.map(r => r.temp);
    R.tfactor_room = +A.tFactor({ temp: 22 }).toFixed(3);
    R.tfactor_35 = +A.tFactor({ temp: 35 }).toFixed(3);
    R.tfactor_45 = +A.tFactor({ temp: 45 }).toFixed(3);
    R.double_per_10 = R.tfactor_45 / R.tfactor_35;
    R.fitEa = A.KIN.fitEa;
    R.ea_ok = !!(A.KIN.fitEa && Math.abs(A.KIN.fitEa.ea - 52) < 6);
    R.ea_r2_ok = !!(A.KIN.fitEa && A.KIN.fitEa.r2 > 0.95);
    R.v0_increases = R.v0_35 > R.v0_room && R.v0_45 > R.v0_35;

    const panel = document.getElementById('curve-panel');
    R.ea_box = (panel.querySelector('.kin-fit.ea') || {}).textContent?.replace(/\\s+/g, ' ').trim().slice(0, 90) || null;
    R.table_cols = panel.querySelectorAll('.kin-table thead th').length;
    R.rows = panel.querySelectorAll('.kin-table tbody tr').length;

    /* 步骤推进 */
    R.exp_step = NB.state.EXP ? NB.state.EXP.step : null;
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
