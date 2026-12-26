/* mkprobe24 — v4.7 平衡常数的温度依赖：升温变浅 / 降温变深 / K(T) 曲线 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe24.html';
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
    R.exp_cat = NB.catalog.chem.some(e => e.name === '温度对化学平衡的影响（放热方向）');

    /* 1. 平衡后升温 → 变浅 */
    A.expStart('chem', 11);
    const b = C.items.find(v => v.kind === 'beaker');
    R.build_ok = !!b && (b.solutes.fescn || 0) >= 0 && (b.solutes.fecl3 || 0) > 0;
    let hold = null;
    const setT = T => { if (hold) clearInterval(hold); hold = setInterval(() => { b.temp = T; }, 60); };

    let guard = 0;
    while (!(b.kmeta && b.kmeta.eq) && guard++ < 200) await sleep(150);
    R.eq_flag = !!(b.kmeta && b.kmeta.eq);
    R.eq_at = b.kmeta.eqAt;
    R.cp_eq = +(b.solutes.fescn || 0).toFixed(3);
    R.eqCp = b.kmeta.eqCp;
    R.K_room = b.kmeta.K;

    /* 升温 45 ℃ */
    setT(45);
    guard = 0;
    while (!(b.kmeta.hotSnap != null) && guard++ < 120) await sleep(150);
    await sleep(900);
    R.hotSnap = b.kmeta.hotSnap;
    R.cp_hot = +(b.solutes.fescn || 0).toFixed(3);
    R.K_hot = b.kmeta.K;
    R.lighter_when_hot = !!(b.kmeta.hotSnap != null && b.kmeta.eqCp != null && b.kmeta.hotSnap < b.kmeta.eqCp);

    /* 降温 22 ℃ → 变深 */
    setT(22);
    guard = 0;
    while (!(b.kmeta.coldSnap != null) && guard++ < 120) await sleep(150);
    await sleep(900);
    R.coldSnap = b.kmeta.coldSnap;
    R.cp_cold = +(b.solutes.fescn || 0).toFixed(3);
    R.K_cold = b.kmeta.K;
    R.deeper_when_cold = !!(b.kmeta.coldSnap != null && b.kmeta.hotSnap != null && b.kmeta.coldSnap > b.kmeta.hotSnap);

    /* 温度因子仍单调增（速率），但平衡常数单调减（放热） */
    R.tf_22 = +A.tFactor({ temp: 22 }).toFixed(3);
    R.tf_45 = +A.tFactor({ temp: 45 }).toFixed(3);
    R.tf_increases = R.tf_45 > R.tf_22;

    /* 颜色外观随 fescn 变化 */
    const note = () => (document.querySelector('.liq') || {}).getAttribute ? (document.querySelector('.liq') || {}).getAttribute('data-fill') : null;
    R.liquid_note = note();

    /* 2. 颜色加深/变浅的观感：对比 rgb 的 R 值 */
    const liq = document.querySelector('.liq');
    R.fill_now = liq ? (liq.getAttribute('data-fill') || '').slice(0, 60) : null;

    if (hold) clearInterval(hold);

    /* 3. 温度对速率（H₂O₂）仍正常：升温更快 */
    A.expStart('chem', 14);
    const f = C.items.find(v => v.kind === 'flask');
    let h2 = null;
    const setT2 = T => { if (h2) clearInterval(h2); h2 = setInterval(() => { f.temp = T; }, 60); };
    A.resetKinetics();
    await sleep(2500);
    R.v0_room = +A.KIN.v0.toFixed(4);
    setT2(45);
    A.resetKinetics();
    await sleep(2500);
    R.v0_hot = +A.KIN.v0.toFixed(4);
    R.rate_faster_hot = R.v0_hot > R.v0_room * 1.5;
    if (h2) clearInterval(h2);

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
