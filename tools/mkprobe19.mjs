/* mkprobe19 — v4.3 反应速率与化学平衡引擎实测 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe19.html';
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

    /* ---- 1. 络合平衡 ---- */
    A.resetKinetics();
    const b = A.addItem('beaker');
    A.addReagent(b, 'fecl3');
    A.addReagent(b, 'kscn');
    R.init_fescn = +(b.solutes.fescn || 0).toFixed(3);
    R.init_fe3 = +(b.solutes.fecl3 || 0).toFixed(2);
    await sleep(400);
    R.mid_fescn = +(b.solutes.fescn || 0).toFixed(3);
    R.rising = R.mid_fescn > R.init_fescn;
    await sleep(6500);
    R.eq_fescn = +(b.solutes.fescn || 0).toFixed(3);
    R.eq_fe3 = +(b.solutes.fecl3 || 0).toFixed(2);
    R.eq_flag = !!(b.kmeta && b.kmeta.eq);
    R.eq_at = b.kmeta && b.kmeta.eqAt;
    /* 平衡时正逆速率应接近：再观察 1.2 s 变化量 */
    const snap = b.solutes.fescn;
    await sleep(1200);
    R.eq_drift = +Math.abs(b.solutes.fescn - snap).toFixed(4);

    /* 颜色：液体应偏红 */
    const liq = document.querySelector('#chem-svg .liq');
    R.liquid_note = liq ? ((liq.getAttribute('data-fill') || '') + ' | ' + (liq.getAttribute('fill') || '')) : 'no-node';

    /* ---- 2. 补加反应物 → 平衡正移 ---- */
    A.addReagent(b, 'kscn');
    await sleep(2500);
    R.after_add_fescn = +(b.solutes.fescn || 0).toFixed(3);
    R.shift_right = R.after_add_fescn > R.eq_fescn + 0.05;

    /* ---- 3. 升温 → 颜色加深（本模型：正移） ---- */
    const before = b.solutes.fescn;
    b.temp = 65;
    await sleep(2000);
    R.hot_fescn = +(b.solutes.fescn || 0).toFixed(3);
    R.hot_deeper = (b.solutes.fescn || 0) > before + 0.02;

    /* ---- 4. 硫代硫酸钠 + 稀硫酸 → 浑浊计时 ---- */
    A.resetKinetics();
    const b2 = A.addItem('beaker');
    A.addReagent(b2, 'na2s2o3');
    A.addReagent(b2, 'h2so4');
    await sleep(6000);
    R.thio_done = !!(b2.kmeta && b2.kmeta.thioDone);
    R.thio_dur = b2.kmeta && b2.kmeta.thioDur;
    R.thio_s = +(b2.precip.s || 0).toFixed(3);

    /* 高温对照：用时更短 */
    A.resetKinetics();
    const b3 = A.addItem('beaker');
    b3.temp = 55;
    A.addReagent(b3, 'na2s2o3');
    A.addReagent(b3, 'h2so4');
    await sleep(3500);
    R.hot_thio_done = !!(b3.kmeta && b3.kmeta.thioDone);
    R.hot_thio_dur = b3.kmeta && b3.kmeta.thioDur;
    R.faster_when_hot = !!(R.hot_thio_dur !== null && R.thio_dur !== null && R.hot_thio_dur < R.thio_dur);

    /* ---- 5. 曲线面板 ---- */
    A.curveToggle(true);
    await sleep(600);
    const panel = document.getElementById('curve-panel');
    R.panel_on = !!(panel && panel.classList.contains('on'));
    R.panel_paths = panel ? panel.querySelectorAll('svg path').length : 0;
    R.series_len = NB.state.C && NB.api.KIN.series.t.length;
    R.panel_foot = panel ? (panel.querySelector('.curve-foot') || {}).textContent : null;

    /* ---- 6. 实验库 ---- */
    R.chem_exps = NB.catalog.chem.length;
    R.exp_balance = NB.catalog.chem.some(e => e.name === '浓度对化学平衡的影响');
    R.exp_rate = NB.catalog.chem.some(e => e.name === '温度对反应速率的影响');

    /* ---- 7. 药品库不含隐藏产物 ---- */
    R.lib_has_fescn = [...document.querySelectorAll('#chem-tools .tool, #chem-tools [data-sp]')]
      .some(e => /Fe\\(SCN\\)/.test(e.textContent));
    R.sp_count = 0;
    [...document.querySelectorAll('[data-sp]')].forEach(() => R.sp_count++);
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
