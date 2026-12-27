/* core/svg.js — SVG 画布坐标换算（化学、物理电学、力学、光学四个画布共用）
   原来这个函数长在 chem/interact.js 里，phy/ui.js 反过来 import 它，
   于是「物理层依赖化学层」成了架构体检里的越界项（audit613）。
   它是纯几何工具，与任何学科无关，下沉到 core 后 Phy 与 Chem 并列而不互引。 */

/* 屏幕坐标 → 画布坐标。用 getScreenCTM 反算，才能正确处理 viewBox 缩放
   和 preserveAspectRatio 留白（旧写法只按包围盒比例换算，宽高比不匹配时
   会整体偏移几十个像素，点接线柱就点不准）；getScreenCTM 不可用时退回包围盒换算。 */
function svgPt(svg, e) {
  const m = svg.getScreenCTM && svg.getScreenCTM();
  if (m && m.a && m.d) {
    const inv = m.inverse();
    const x = e.clientX, y = e.clientY;
    return {
      x: inv.a * x + inv.c * y + inv.e,
      y: inv.b * x + inv.d * y + inv.f
    };
  }
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  return {
    x: vb.x + (e.clientX - r.left) / r.width * vb.width,
    y: vb.y + (e.clientY - r.top) / r.height * vb.height
  };
}

export { svgPt };
