/* mkshot22 — v4.5 截图页：速率分析页签 / 画布手势放大 */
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

/* ① 速率分析：两组不同初始浓度 → n ≈ 1（按引擎时间推进，避免虚拟时钟跑空） */
fs.writeFileSync('_shot_kin.html', shell(`
  const till = async (fn, max = 40) => { while (!fn() && A.KIN.t < max) await sleep(80); };
  A.expStart('chem', 13);
  const fA = C.items.find(v => v.kind === 'flask');
  A.addReagent(fA, 'mno2');
  await till(() => A.KIN.t > 3.4);
  A.recRun();
  await till(() => fA.kmeta.halfAt != null, 30);
  await sleep(200);
  A.resetKinetics();
  const fB = A.addItem('flask');
  A.addReagent(fB, 'h2o');
  A.addReagent(fB, 'h2o2');
  A.addReagent(fB, 'mno2'); A.addReagent(fB, 'mno2');
  A.KIN.focusId = fB.id;
  A.KIN.series = { t: [], fe3: [], fescn: [], s: [], h2o2: [], o2: [] };
  A.KIN.tab = 'analysis'; A.curveToggle(true);
  await till(() => A.KIN.t > 3.4);
  A.recRun();
  await till(() => fB.kmeta.halfAt != null, 30);
  A.KIN.on = false;
  A.KIN.tab = 'analysis'; A.renderCurve();
`, 400));

/* ② 物理画布手势：放大 + 平移后的电路 */
fs.writeFileSync('_shot_gesture.html', shell(`
  document.querySelector('.tab[data-view=phy]').click();
  await sleep(300);
  A.setPhyView(1.5, 350, 150);
`, 600));
console.log('→ _shot_kin.html, _shot_gesture.html');
