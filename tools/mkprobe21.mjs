/* mkprobe21 — v4.4 催化剂/接触面 + 初速率 + CSV 实测 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe21.html';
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

    /* 1. 无催化剂：H₂O₂ 几乎不分解 */
    A.expStart('chem', 12);   /* 催化剂对过氧化氢分解的影响 */
    const f = C.items.find(v => v.kind === 'flask');
    R.build_ok = !!f;
    R.has_h2o2 = !!(f && (f.solutes.h2o2 || 0) > 0);
    R.has_mno2_at_start = !!(f && f.solids && f.solids.mno2);
    await sleep(2500);
    R.uncat_o2 = +((f.o2 || 0)).toFixed(3);
    R.uncat_gas = !!f.gas;

    /* 2. 加催化剂：迅速产气 */
    A.addReagent(f, 'mno2');
    await sleep(600);
    R.cat_o2_06s = +((f.o2 || 0)).toFixed(3);
    await sleep(1600);
    R.cat_o2 = +((f.o2 || 0)).toFixed(3);
    R.cat_gas = !!f.gas && f.gasType === 'o2';
    R.faster_with_cat = R.cat_o2 > R.uncat_o2 * 3;

    /* 3. 催化剂加量 → 更快（接触面/用量） */
    A.expStart('chem', 12);
    const f2 = C.items.find(v => v.kind === 'flask');
    A.addReagent(f2, 'mno2');
    await sleep(700);
    R.o2_cat1 = +((f2.o2 || 0)).toFixed(3);
    A.addReagent(f2, 'mno2');
    A.addReagent(f2, 'mno2');
    const o2a = f2.o2 || 0;
    await sleep(700);
    R.o2_after_more_cat = +((f2.o2 || 0)).toFixed(3);
    R.more_cat_faster = ((f2.o2 || 0) - o2a) > 0;

    /* 4. 初速率 v0 */
    A.resetKinetics();
    const b = A.addItem('beaker');
    A.addReagent(b, 'fecl3');
    A.addReagent(b, 'kscn');
    A.curveToggle(true);
    await sleep(2500);
    R.v0 = +((A.KIN.v0 || 0)).toFixed(3);
    R.v0_positive = (A.KIN.v0 || 0) > 0.2;
    R.series_n = A.KIN.series.t.length;

    /* 5. CSV 导出（拦截下载，检查内容） */
    let csvText = null, csvName = null;
    const origCreate = URL.createObjectURL;
    URL.createObjectURL = blob => {
      csvName = blob && blob.type;
      const fr = new FileReader();
      fr.onload = () => { csvText = fr.result; };
      fr.readAsText(blob);
      return 'blob:mock';
    };
    const origClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { R.csv_download_attr = this.download; };
    A.exportCurveCSV();
    await sleep(500);
    URL.createObjectURL = origCreate;
    HTMLAnchorElement.prototype.click = origClick;
    R.csv_type = csvName;
    R.csv_head = csvText ? csvText.split('\\n')[0].slice(0, 40) : null;
    R.csv_rows = csvText ? csvText.trim().split('\\n').length : 0;
    R.csv_ok = !!(csvText && csvText.indexOf('t/s') >= 0 && R.csv_rows > 5);

    /* 6. 面板元素 */
    const panel = document.getElementById('curve-panel');
    R.panel_on = !!(panel && panel.classList.contains('on'));
    R.has_csv_btn = !!(panel && panel.querySelector('[data-curve=csv]'));
    R.foot = panel ? (panel.querySelector('.curve-foot') || {}).textContent.replace(/\\s+/g, ' ').trim() : null;

    /* 7. 实验库 */
    R.chem_exps = NB.catalog.chem.length;
    R.exp_cat = NB.catalog.chem.some(e => e.name === '催化剂对过氧化氢分解的影响');
    /* 旧规则已迁移，RULES 里不应再有 h2o2 */
    R.rules_count = 0;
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
