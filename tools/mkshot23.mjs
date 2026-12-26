/* mkshot23 — v4.6 截图页：三个温度 → 活化能回归 */
import fs from 'fs';

const base = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const shell = (body, wait) => base.replace('</body>', `<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const NB = window.NB, A = NB.api, C = NB.state.C;
    ${body}
    await sleep(${wait});
  } catch (e) { document.title = 'ERR ' + e.message; }
}, 1200);
</script></body>`);

fs.writeFileSync('_shot_ea.html', shell(`
  const till = async (fn, max = 30) => { const t0 = A.KIN.t; while (!fn() && A.KIN.t - t0 < max) await sleep(80); };
  A.expStart('chem', 14);
  const f = C.items.find(v => v.kind === 'flask');
  let hold = null;
  const setT = T => { if (hold) clearInterval(hold); hold = setInterval(() => { f.temp = T; }, 60); };

  await till(() => A.KIN.t > 3.4);
  A.recRun();
  setT(35); A.resetKinetics(); await sleep(300);
  await till(() => A.KIN.t > 3.4);
  A.recRun();
  setT(45); A.resetKinetics(); await sleep(300);
  await till(() => A.KIN.t > 3.4);
  A.recRun();
  A.KIN.on = false;
  A.KIN.tab = 'analysis'; A.renderCurve();
`, 400));
console.log('→ _shot_ea.html');
