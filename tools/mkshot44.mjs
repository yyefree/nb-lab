/* mkshot44 — 框选多选 / 批量面板 / 组改名 截图页：node tools/mkshot44.mjs marquee|rename */
import fs from 'fs';
const mode = process.argv[2] || 'marquee';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const body = `
<script>
setTimeout(() => {
  const A = window.NB.api, P = window.NB.state.P;
  const svg = document.getElementById('phy-svg');
  const tab = document.querySelector('.tab[data-view="phy"]'); if (tab) tab.click();
  document.querySelectorAll('#phy-sel .pbtn')[0] && null;
  A.preset('series', true);
  setTimeout(() => {
    const ps = P.parts.slice(0, 3);
    if ('${mode}' === 'rename') {
      const g = A.groupNew();
      A.groupJoin(g, ps[0]); A.groupJoin(g, ps[1]);
      A.groupRename(g, '电源组A');
      P.sel = ps[0].id; P.selMulti = [];
      A.renderPhy(); A.renderPhyInspector();
    } else {
      P.selMulti = ps.map(p => p.id); P.sel = null;
      A.renderPhy(); A.renderPhyInspector();
      /* 画一条正在拖的选框（示意框选手感） */
      const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
      const x = Math.min.apply(null, xs) - 15, y = Math.min.apply(null, ys) - 20;
      const w = Math.max.apply(null, xs) + 150 - x, h = Math.max.apply(null, ys) + 120 - y;
      const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      r.setAttribute('class', 'marq');
      r.setAttribute('x', x); r.setAttribute('y', y);
      r.setAttribute('width', w); r.setAttribute('height', h); r.setAttribute('rx', 4);
      svg.appendChild(r);
      A.setStatus2('框选到 3 个元件：可「成组」「批量旋转 / 镜像 / 复制 / 删除」', true);
    }
  }, 500);
}, 600);
</script>`;
html = html.replace('</body>', body + '</body>');
fs.writeFileSync('_shot44_' + mode + '.html', html);
console.log('_shot44_' + mode + '.html');
