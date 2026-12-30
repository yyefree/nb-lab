/* opt/geom.js — 光热实验台的几何/数值与 SVG 绘制小工具（v5.120 从 opt/core.js 拆出）
   只提供无状态的纯函数，供 core 的计算与两个场景模块共用，不反向依赖任何模块。 */

const q2 = v => Math.round(v * 100) / 100;
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

const oText = (x, y, s, o) => {
  o = o || {};
  return '<text x="' + x + '" y="' + y + '" fill="' + (o.fill || '#5b6c86') + '" font-size="' + (o.size || 13) +
    '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + (o.weight ? ' font-weight="' + o.weight + '"' : '') +
    (o.style ? ' style="' + o.style + '"' : '') + '>' + s + '</text>';
};
const oArrow = (x1, y1, x2, y2, color, w) =>
  '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color +
  '" stroke-width="' + (w || 2.5) + '" stroke-linecap="round" marker-end="url(#ah-' + color.replace('#', '') + ')"/>';
const ODEFS = ['#e8543f', '#2f8f4e', '#3f8cff', '#8a5cf6', '#e0a020'].map(c =>
  '<marker id="ah-' + c.replace('#', '') + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">' +
  '<path d="M0 0 L10 5 L0 10 z" fill="' + c + '"/></marker>').join('');

function svgOpen() {
  return '<defs>' + ODEFS + '</defs>' +
    '<rect x="0" y="0" width="620" height="520" fill="none"/>';
}
/* 法线：虚线 + 直角符号 */
function oNormal(x, y1, y2) {
  return '<line x1="' + x + '" y1="' + y1 + '" x2="' + x + '" y2="' + y2 + '" stroke="#9aa8bb"' +
    ' stroke-width="1.6" stroke-dasharray="7 6"/>';
}

export { q2, rad, deg, oText, oArrow, svgOpen, oNormal };