/* mkshot21 — v4.4 截图页：催化剂产气 / 曲线面板含 CSV 与初速率 */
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

/* 催化剂：锥形瓶 + MnO₂ + H₂O₂ 大量气泡 */
make('_shot_cat.html', 5000, `
  A.expStart('chem', 12);
  const f = NB.state.C.items.find(v => v.kind === 'flask');
  if (f) { A.addReagent(f, 'mno2'); NB.state.C.sel = f.id; A.renderChem(); A.renderInspector(); }
`);

/* 曲线面板：初速率 + CSV 按钮 */
make('_shot_csv.html', 12000, `
  A.expStart('chem', 10);
  A.curveToggle(true);
`);
