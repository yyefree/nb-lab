/* mkshot45 — 导线自由布线（折点手柄 / 属性卡）截图页：node tools/mkshot45.mjs free|way */
import fs from 'fs';
const mode = process.argv[2] || 'free';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const body = `
<script>
setTimeout(() => {
  const A = window.NB.api, P = window.NB.state.P;
  const tab = document.querySelector('.tab[data-view="phy"]'); if (tab) tab.click();
  A.preset('series', true);
  setTimeout(() => {
    /* 取一根长导线（滑动变阻器 ↔ 电源负极），按显式折点排成手工绕线的样子 */
    const wi = 4, w = P.wires[wi];
    const ch = A.wireAnchors(w);
    const S = ch[0], E = ch[ch.length - 1];
    const mid = Math.round((S.x + E.x) / 2);
    const pts = '${mode}' === 'way'
      ? [{ x: Math.round(S.x), y: 300 }, { x: mid, y: 300 }, { x: mid, y: 430 }, { x: Math.round(E.x), y: 430 }]
      : [{ x: Math.round(S.x), y: 430 }, { x: Math.round(E.x), y: 430 }];
    A.wireClearPoints(w);
    pts.reverse().forEach(pt => A.wireInsertPoint(w, 0, pt.x, pt.y));
    P.selWire = wi; P.sel = null; P.selMulti = [];
    A.renderPhy(); A.renderPhyInspector();
    A.setStatus2('${mode}' === 'way'
      ? '同一根导线 4 个折点：想怎么绕就怎么绕，拖圆柄随时改形状'
      : '选中导线后每段中点有青色「＋」：拖出即加折点，拖圆柄改形状，双击删折点', true);
  }, 700);
}, 600);
</script>`;
html = html.replace('</body>', body + '</body>');
fs.writeFileSync('_shot45_' + mode + '.html', html);
console.log('_shot45_' + mode + '.html');
