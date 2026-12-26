/* mkshot40 — v5.13 验收截图：measure（测距+测角读数）/ pause（暂停） */
import fs from 'fs';
const mode = process.argv[2] || 'measure';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
(function () {
  const A = window.NB.api, P = window.NB.state.P, M = A.MEAS;
  document.querySelector('.tab[data-view="phy"]').click();
  A.preset('series');
  const svg = document.getElementById('phy-svg');
  const ctm = svg.getScreenCTM();
  const W = (el, ax, ay) => {
    const p = svg.createSVGPoint(); p.x = ax; p.y = ay;
    const q = p.matrixTransform(ctm.inverse());
    return q;
  };
  /* 每个接线柱的世界坐标：用自身的 getCTM（到 svg 根），最可靠 */
  const termOf = type => Array.from(
    document.querySelectorAll('.part-g[data-type="' + type + '"] .term')
  ).map(el => {
    const p = svg.createSVGPoint();
    p.x = +el.getAttribute('cx'); p.y = +el.getAttribute('cy');
    const q = p.matrixTransform(el.getCTM());
    return { x: q.x, y: q.y };
  });
  const push = (x, y) => { const s = A.measSnap(x, y); A.measPush(s); };

  if ('${mode}' === 'measure') {
    A.measSetMode('dist');
    /* ① 电源负极 → 开关左端（真实接线柱，吸附取点） */
    const tb = termOf('battery');
    if (tb.length >= 2) { push(tb[0].x, tb[0].y); push(tb[1].x, tb[1].y); }
    /* ③ 左下空白处测一个 90° 夹角（栅格取点，不吸附） */
    A.measSetMode('angle');
    A.measPush({ x: 150, y: 500, snap: 'grid' });
    A.measPush({ x: 150, y: 340, snap: 'grid' });
    A.measPush({ x: 310, y: 340, snap: 'grid' });
    A.measSetMode(null);
    A.renderPhy();
    /* 顶栏按钮保持“测量”常态，提示条给出用法 */
    A.setStatus2('测量完成：黄色虚线为两点距离，圆心角为三点夹角（中间点为顶点），点 × 可删除', true);
    /* 让右侧属性卡显示变阻器，便于对照 */
    P.sel = P.parts.find(p => p.type === 'rheostat') ? P.parts.find(p => p.type === 'rheostat').id : P.parts[0].id;
    A.renderPhy(); A.renderPhyInspector();
  } else {
    document.getElementById('phy-current').click();
    P.sel = P.parts.find(p => p.type === 'bulb').id;
    A.renderPhy(); A.renderPhyInspector();
    document.getElementById('phy-pause').click();
    A.setStatus2('已暂停：电流动画、电能累积、加热与速率采样都停住，便于对照某一瞬间的读数', true);
  }
})();
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot40.html', html);
console.log('shot40 ok -> ' + mode);
