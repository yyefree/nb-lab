/* mkshot19 — v4.3 截图页：化学平衡血红色 + 浓度曲线 / 硫浑浊 */
import fs from 'fs';

const base = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

function make(name, wait, body) {
  const html = base.replace('</body>', `<script>
setTimeout(async () => {
  try {
    const NB = window.NB, A = NB.api;
    document.querySelector('.tab[data-view=chem]').click();
    ${body}
    await new Promise(r => setTimeout(r, ${wait}));
    A.renderCurve();
  } catch (e) { document.title = 'ERR ' + e.message; }
}, 1200);
</script></body>`);
  fs.writeFileSync(name, html);
  console.log('→', name);
}

/* 平衡：Fe³⁺ + SCN⁻ ⇌ Fe(SCN)₃，血红色 + 曲线 */
make('_shot_balance.html', 11000, `
  A.expStart('chem', 10);
  A.curveToggle(true);
`);

/* 速率：硫代硫酸钠 + 稀硫酸出现浑浊（自动加酸并计时） */
make('_shot_thio.html', 6000, `
  A.expStart('chem', 11);
  A.curveToggle(true);
  const b = NB.state.C.items.find(v => v.kind === 'beaker');
  if (b) { A.addReagent(b, 'h2so4'); NB.state.C.sel = b.id; A.renderChem(); A.renderInspector(); }
`);
