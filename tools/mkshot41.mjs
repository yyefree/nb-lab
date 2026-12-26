/* mkshot41 — 器材分组验收截图：group（组框+属性卡）/ dup（复制本组两套并列） */
import fs from 'fs';
const mode = process.argv[2] || 'group';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
(function () {
  const A = window.NB.api, P = window.NB.state.P;
  document.querySelector('.tab[data-view="phy"]').click();
  A.preset('series');
  const bat = P.parts.find(p => p.type === 'battery');
  const sw = P.parts.find(p => p.type === 'switch');
  const bulb = P.parts.find(p => p.type === 'bulb');
  const g = A.groupNew();
  A.groupJoin(g, bat); A.groupJoin(g, sw); A.groupJoin(g, bulb);
  A.solveCircuit();
  P.sel = bat.id;
  A.renderPhy(); A.renderPhyInspector();

  if ('${mode}' === 'dup') {
    A.duplicateGroup(g, 0, 0);
    const ng = P.groups[P.groups.length - 1];
    /* 把新组整块挪到画布左下空区（避开变阻器与右侧属性卡） */
    const ps = A.groupParts(ng);
    const x1 = Math.min.apply(null, ps.map(p => p.x)), y1 = Math.min.apply(null, ps.map(p => p.y));
    ps.forEach(p => { p.x = Math.round(p.x - x1 + 30); p.y = Math.round(p.y - y1 + 420); });
    const nb = ps.filter(p => p.type === 'battery')[0];
    P.sel = nb ? nb.id : P.sel;
    A.solveCircuit();
    /* 折叠左下「电表读数」浮层，别挡住新组 */
    const mh = document.getElementById('phy-mhead');
    const mw = document.getElementById('phy-meterswrap');
    if (mh && mw && !mw.classList.contains('closed')) mh.click();
    A.setPhyView(0.96, 350, 300);
    A.renderPhy(); A.renderPhyInspector();
    A.setStatus2('复制本组：组 1 → 组 2，组内元件与组内导线一起复制，两套电路各 0.142 A', true);
  } else {
    A.setStatus2('组 1 已包含 电源 / 开关 / 小灯泡：拖动任一个整组跟随，整组旋转、镜像、复制都在一起', true);
  }
})();
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot41.html', html);
console.log('shot41 ok -> ' + mode);
