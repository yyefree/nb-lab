/* mkshot42 — 控件工具栏验收截图：面板 + 固定徽标 + 弹簧 + 推力箭头 + 自由绘制 */
import fs from 'fs';
const mode = process.argv[2] || 'ctl';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
(function () {
  setTimeout(() => {
  const A = window.NB.api, P = window.NB.state.P, C = A.CTL;
  document.querySelector('.tab[data-view="phy"]').click();
  A.preset('series');
  const bat = P.parts.find(p => p.type === 'battery');
  const sw = P.parts.find(p => p.type === 'switch');
  const bulb = P.parts.find(p => p.type === 'bulb');
  const rheo = P.parts.find(p => p.type === 'rheostat');

  /* 固定电源、弹簧挂灯泡、推力推变阻器 */
  A.ctlToggle(bat.id, 'pin', bat, P.parts);
  A.ctlToggle(rheo.id, 'spring', rheo, P.parts);
  A.ctlToggle(sw.id, 'push', sw, P.parts);
  A.ctlToggle(P.parts.find(p => p.type === 'ammeter').id, 'wave', P.parts.find(p => p.type === 'ammeter'), P.parts);
  /* 灯泡被拉开一段，弹簧线可见 */
  /* 弹簧挂好后把变阻器拉开 150，抓图时正在振荡，弹簧线圈可见 */
  const spIt = A.CTL.items.find(x => x.kind === 'spring');
  if (spIt) { spIt.k = 0.05; spIt.damp = 0.99; }
  rheo.x = rheo.x + 150;
  /* 一段手绘标注 */
  C.paths.push([{ x: 60, y: 250 }, { x: 150, y: 214 }, { x: 240, y: 250 }, { x: 300, y: 226 }]);
  A.ctlSetTool('draw');
  const panel = document.getElementById('phy-ctlpanel');
  panel.hidden = false;
  A.paintCtlPanel();
  A.solveCircuit();
  A.setPhyView(1, 350, 280);
  A.renderPhy();
  P.sel = null; A.renderPhyInspector();
  A.setStatus2('控件工具栏：固定把器材钉住、弹簧拉回原位振荡、推力让器材滑行、绘制做标注、切割剪断导线', true);
  }, 600);
})();
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot42.html', html);
console.log('shot42 ok -> ' + mode);
