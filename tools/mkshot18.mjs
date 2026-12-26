/* mkshot18 — v4.2 截图页：电动机 / 指针表盘 */
import fs from 'fs';

const src = 'dist/NB虚拟实验室.html';
const base = fs.readFileSync(src, 'utf8');

function make(name, body) {
  const html = base.replace('</body>', `<script>
setTimeout(() => {
  try {
    const NB = window.NB, A = NB.api;
    document.querySelector('.tab[data-view=phy]').click();
    ${body}
  } catch (e) { document.title = 'ERR ' + e; }
}, 1500);
</script></body>`);
  fs.writeFileSync(name, html);
  console.log('→', name);
}

make('_shot_motor.html', `
  A.preset('motor', true);
  const m = NB.state.P.parts.find(p => p.type === 'motor');
  NB.state.P.sel = m.id;
  A.setPhyZoom(1.45);
  A.renderPhy(); A.renderPhyInspector();
`);

make('_shot_meter18.html', `
  A.preset('motor', true);
  const am = NB.state.P.parts.find(p => p.type === 'ammeter');
  am.x = 396; am.y = 264;
  const r = NB.state.P.parts.find(p => p.type === 'rheostat'); r.props.ratio = 0.25;
  NB.state.P.sel = null;
  NB.state.P.res = A.solveCircuit();
  A.setPhyZoom(1.75);
  A.renderPhy(); A.renderPhyInspector();
`);
