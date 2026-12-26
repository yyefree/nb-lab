/* mkprobe22 — v4.5 速率定量分析（半衰期 / ln v₀–ln c₀ 回归 / 级数）+ 物理画布手势 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe22.html';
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

    /* ---------- 1. 速率分析页签与数据采集 ---------- */
    A.expStart('chem', 13);   /* 过氧化氢分解速率与浓度的定量关系 */
    R.exp_build_ok = C.items.some(v => v.kind === 'flask' && v.solutes.h2o2 > 0);
    R.panel_on = document.getElementById('curve-panel').classList.contains('on');
    R.tab_analysis = A.KIN.tab === 'analysis';
    R.has_tabs = !!document.querySelector('#curve-panel [data-kin=tab-analysis]');
    R.has_rec_btn = !!document.querySelector('#curve-panel [data-kin=rec]');

    const fA = C.items.find(v => v.kind === 'flask');
    A.addReagent(fA, 'mno2');
    await sleep(3000);
    R.runA_v0 = +(A.KIN.v0).toFixed(4);
    R.runA_c0 = +((fA.kmeta.h2o2_0 / Math.max(10, fA.vol)).toFixed(4));
    document.querySelector('#curve-panel [data-kin=rec]').click();
    await sleep(300);
    R.runs1 = A.KIN.runs.length;

    /* 等半衰期出现 */
    let waited = 0;
    while (fA.kmeta.halfAt == null && waited < 26000) { await sleep(500); waited += 500; }
    R.runA_half = fA.kmeta.halfAt;
    R.half_detected = fA.kmeta.halfAt != null;
    await sleep(400);
    document.querySelector('#curve-panel [data-kin=rec]').click();  /* 覆盖同一组（同 c0/v0 应被拒） */
    R.runs_dup_blocked = A.KIN.runs.length === 1;

    /* ---------- 2. 第二组：更低初始浓度 ---------- */
    A.resetKinetics();
    const fB = A.addItem('flask');
    A.addReagent(fB, 'h2o');
    A.addReagent(fB, 'h2o2');
    A.addReagent(fB, 'mno2');
    A.addReagent(fB, 'mno2');
    A.KIN.focusId = fB.id;
    A.KIN.series = { t: [], fe3: [], fescn: [], s: [], h2o2: [], o2: [] };
    await sleep(3000);
    R.runB_v0 = +(A.KIN.v0).toFixed(4);
    R.runB_c0 = +((fB.kmeta.h2o2_0 / Math.max(10, fB.vol)).toFixed(4));
    R.runB_vol = fB.vol;
    R.runA_vol = fA.vol;
    R.runA_mno2 = fA.solids.mno2;
    R.runB_mno2 = fB.solids.mno2;
    A.recRun();
    await sleep(300);
    R.runs2 = A.KIN.runs.length;
    R.fit = A.KIN.fit;
    R.order_ok = !!(A.KIN.fit && Math.abs(A.KIN.fit.n - 1) < 0.35);
    R.r2_ok = !!(A.KIN.fit && A.KIN.fit.r2 > 0.9);

    /* 面板渲染：表格与拟合文本 */
    const panel = document.getElementById('curve-panel');
    R.has_table = !!panel.querySelector('.kin-table');
    R.fit_text = (panel.querySelector('.kin-fit') || {}).textContent.replace(/\\s+/g, ' ').trim().slice(0, 80);
    R.rows_in_table = panel.querySelectorAll('.kin-table tbody tr').length;

    /* ---------- 3. 曲线页签自适应（H₂O₂ 体系画 H₂O₂/O₂） ---------- */
    A.KIN.tab = 'curve'; A.renderCurve();
    await sleep(200);
    R.legend_txt = (panel.querySelector('.curve-legend') || {}).textContent.replace(/\\s+/g, '').trim();
    R.h2mode_legend = /H₂O₂|O₂/.test(R.legend_txt);

    /* ---------- 4. 物理画布手势 ---------- */
    document.querySelector('.tab[data-view=phy]').click();
    await sleep(400);
    const svg = document.getElementById('phy-svg');
    const vb0 = svg.getAttribute('viewBox');
    const r = svg.getBoundingClientRect();
    const cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.5;
    svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, clientX: cx, clientY: cy, bubbles: true, cancelable: true }));
    await sleep(120);
    const vb1 = svg.getAttribute('viewBox');
    R.wheel_zoom = vb1 !== vb0;
    R.zoom_label = document.getElementById('phy-zoom').textContent;
    R.zoom_in = parseFloat(R.zoom_label) > 100;

    /* 平移：中键拖动 */
    const vb1x = parseFloat(vb1.split(' ')[0]);
    svg.dispatchEvent(new PointerEvent('pointerdown', { button: 1, pointerId: 5, clientX: cx, clientY: cy, bubbles: true }));
    svg.dispatchEvent(new PointerEvent('pointermove', { pointerId: 5, clientX: cx + 90, clientY: cy + 40, bubbles: true }));
    svg.dispatchEvent(new PointerEvent('pointerup', { button: 1, pointerId: 5, clientX: cx + 90, clientY: cy + 40, bubbles: true }));
    await sleep(120);
    const vb2 = svg.getAttribute('viewBox');
    R.pan_shift = +(vb1x - parseFloat(vb2.split(' ')[0])).toFixed(1);
    R.pan_ok = Math.abs(R.pan_shift) > 10;

    /* 双击复位 */
    svg.dispatchEvent(new MouseEvent('dblclick', { clientX: cx, clientY: cy, bubbles: true }));
    await sleep(120);
    R.reset_vb = svg.getAttribute('viewBox');
    R.reset_ok = R.reset_vb === '0.00 0.00 700.00 560.00';
    R.zoom_label_after_reset = document.getElementById('phy-zoom').textContent;

    /* 5. 库与回归 */
    R.chem_exps = NB.catalog.chem.length;
    R.phy_exps = NB.catalog.phy.length;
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
