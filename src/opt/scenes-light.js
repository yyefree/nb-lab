/* opt/scenes-light.js — 光的场景绘制（v5.120 从 opt/core.js 拆出）：反射/平面镜/折射/透镜/小孔/影子/色散/凹透镜/全反射 */

import { O, optCalc } from './core.js';
import { rad, oText, oArrow, svgOpen, oNormal } from './geom.js';
function reflectScene() {
  const c = optCalc();
  const ox = 310, oy = 386, L = 240;
  const i = c.inc, ic = '#e8543f', rc = '#2f8f4e';
  const dx = Math.sin(rad(i)) * L, dy = Math.cos(rad(i)) * L;
  const si = Math.sin(rad(i)), ci = Math.cos(rad(i));
  let s = svgOpen();
  /* 镜面 + 背面斜线 */
  s += '<rect x="90" y="' + oy + '" width="440" height="14" fill="#cfe0f2" stroke="#8aa4c4"/>';
  for (let x = 96; x < 528; x += 14) {
    s += '<line x1="' + x + '" y1="' + (oy + 14) + '" x2="' + (x - 10) + '" y2="' + (oy + 26) + '" stroke="#b3c6dd" stroke-width="2"/>';
  }
  s += oNormal(ox, oy - L - 30, oy);
  s += oText(ox + 8, oy - L - 26, '法线', { size: 11.5, fill: '#8493a8' });
  s += oText(ox + 14, oy - 8, 'O', { size: 12, fill: '#5b6c86' });
  /* 入射光线（左上来） */
  s += oArrow(ox - dx, oy - dy, ox - 8 * si, oy - 8 * ci, ic, 2.6);
  /* 反射光线（右上走） */
  s += oArrow(ox + 8 * si, oy - 8 * ci, ox + dx, oy - dy, rc, 2.6);
  /* 角弧与标注 */
  if (i > 3) {
    const r1 = 58, r2 = 80;
    const a1 = -Math.PI / 2 - rad(i), a2 = -Math.PI / 2 + rad(i);
    s += '<path d="M' + (ox + r1 * Math.cos(a1)) + ' ' + (oy + r1 * Math.sin(a1)) + ' A' + r1 + ' ' + r1 + ' 0 0 0 ' + (ox + r1 * Math.cos(a2)) + ' ' + (oy + r1 * Math.sin(a2)) + '" fill="none" stroke="' + ic + '" stroke-width="1.4" opacity=".8"/>';
    s += '<path d="M' + (ox + r2 * Math.cos(a1)) + ' ' + (oy + r2 * Math.sin(a1)) + ' A' + r2 + ' ' + r2 + ' 0 0 1 ' + (ox + r2 * Math.cos(a2)) + ' ' + (oy + r2 * Math.sin(a2)) + '" fill="none" stroke="' + rc + '" stroke-width="1.4" opacity=".8"/>';
  }
  /* 标签沿各自光线外移，避免压在光线上 */
  const di = 0.70 * L;
  s += oText(ox - di * si - 22 * ci, oy - di * ci + 22 * si + 5, 'i = ' + c.inc + '°', { fill: ic, size: 13, anchor: 'end', weight: 600 });
  s += oText(ox + di * si + 22 * ci, oy - di * ci + 22 * si + 5, 'r = ' + c.ref + '°', { fill: rc, size: 13, weight: 600 });
  s += oText(310, 470, '反射角 r 总等于入射角 i，两条光线分居法线两侧、和法线在同一平面内', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  if (c.inc === 0) s += oText(310, 120, '垂直入射：入射角 0°，反射光线沿法线原路返回', { anchor: 'middle', size: 12.5, fill: '#8a5cf6' });
  return s;
}

function mirrorScene() {
  const c = optCalc();
  const mx = 310, top = 122, bot = 378;
  const SC = 110;                                  /* px / m */
  const hpx = Math.max(46, c.h * 240);
  const baseY = 378;
  const ox = Math.max(52, mx - c.d * SC), ix = mx + c.d * SC;
  const flameY = baseY - hpx;
  let s = svgOpen();
  /* 台面 */
  s += '<line x1="60" y1="' + baseY + '" x2="560" y2="' + baseY + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 镜面（立在台面上） */
  s += '<rect x="' + (mx - 5) + '" y="' + top + '" width="10" height="' + (bot - top) + '" fill="#dfeaf6" stroke="#8aa4c4"/>';
  for (let y = top + 4; y < bot - 4; y += 13) {
    s += '<line x1="' + (mx + 5) + '" y1="' + y + '" x2="' + (mx + 15) + '" y2="' + (y + 10) + '" stroke="#b3c6dd" stroke-width="1.8"/>';
  }
  s += oText(mx, top - 14, '平面镜', { anchor: 'middle', size: 12, fill: '#5b6c86' });
  if (!O.act.place) {
    s += oText(310, 250, '点操作栏「把蜡烛立在镜前」开始实验', { anchor: 'middle', size: 13, fill: '#8493a8' });
    return s;
  }
  /* 实物蜡烛 */
  s += '<rect x="' + (ox - 10) + '" y="' + flameY + '" width="20" height="' + hpx + '" rx="5" fill="#f6e4b8" stroke="#c9a86a"/>';
  s += '<path d="M' + ox + ' ' + (flameY - 22) + ' q8 10 0 20 q-8 -10 0 -20" fill="#f2a13c"/>';
  /* 虚像（镜后，虚线） */
  s += '<g opacity="' + (O.act.look ? '.95' : '.45') + '">' +
    '<rect x="' + (ix - 10) + '" y="' + flameY + '" width="20" height="' + hpx + '" rx="5" fill="none" stroke="#8a5cf6" stroke-width="1.8" stroke-dasharray="6 5"/>' +
    '<path d="M' + ix + ' ' + (flameY - 22) + ' q8 10 0 20 q-8 -10 0 -20" fill="none" stroke="#8a5cf6" stroke-width="1.6" stroke-dasharray="4 4"/></g>';
  /* 观察者与一条成像光路 */
  if (O.act.look) {
    const ex = Math.max(56, ox - 96), ey = Math.max(132, flameY - 96);
    const my = flameY + hpx * 0.55;
    s += '<line x1="' + (ox + 8) + '" y1="' + (flameY + 2) + '" x2="' + (mx - 6) + '" y2="' + my + '" stroke="#e8543f" stroke-width="1.8"/>';
    s += oArrow(mx - 4, my, ex + 10, ey + 9, '#e8543f', 1.8);
    s += '<line x1="' + (mx + 6) + '" y1="' + my + '" x2="' + ix + '" y2="' + (flameY + 2) + '" stroke="#e8543f" stroke-width="1.3" stroke-dasharray="5 4" opacity=".6"/>';
    s += '<circle cx="' + ex + '" cy="' + ey + '" r="7" fill="#fff" stroke="#3f8cff" stroke-width="2"/>';
    s += oText(ex, ey - 13, '眼睛', { anchor: 'middle', size: 11.5, fill: '#3f8cff' });
    s += oText(ix + 16, flameY + hpx * 0.8, '沿虚像方向射来', { size: 10.5, fill: '#b8923f' });
  }
  /* 物 / 像 标签 */
  s += oText(ox - 14, flameY - 4, '物', { anchor: 'end', size: 12.5, fill: '#8a6a30', weight: 600 });
  s += oText(ix, flameY - 34, '像（虚像）', { anchor: 'middle', size: 12.5, fill: '#8a5cf6', weight: 600 });
  /* 距离标注：左右各一条箭头，读数合并成一行，避免两个标签挤在一起 */
  const dy = baseY + 30;
  s += '<line x1="' + ox + '" y1="' + dy + '" x2="' + (mx - 2) + '" y2="' + dy + '" stroke="#3f8cff" stroke-width="1.6" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + (mx + 2) + '" y1="' + dy + '" x2="' + ix + '" y2="' + dy + '" stroke="#8a5cf6" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#ah-8a5cf6)" marker-start="url(#ah-8a5cf6)"/>';
  s += oText(310, dy + 22, 'd = ' + c.d + ' m　d′ = ' + c.dh + ' m（物像到镜面等距）', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  s += oText(310, 486, '像与物大小相等（h′ = ' + c.hh + ' m），是正立的虚像，不能用光屏承接', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  return s;
}

function refractScene() {
  const c = optCalc();
  const ox = 310, oy = 258, L = 210;
  const i = c.inc, r = c.ref;
  let s = svgOpen();
  /* 上方空气 / 下方介质 */
  s += '<rect x="54" y="' + oy + '" width="512" height="' + (452 - oy) + '" fill="#dceafb"/>';
  s += '<rect x="54" y="' + oy + '" width="512" height="' + (452 - oy) + '" fill="none" stroke="#a8c4e0"/>';
  s += '<line x1="34" y1="' + oy + '" x2="586" y2="' + oy + '" stroke="#7fa6cf" stroke-width="2.2"/>';
  s += oText(70, oy - 14, '空气', { size: 12.5, fill: '#7b8ba4', weight: 600 });
  s += oText(70, oy + 28, O.p.n >= 1.5 ? '玻璃' : '水', { size: 12.5, fill: '#3f6f9f', weight: 600 });
  s += oNormal(ox, oy - L - 26, oy + L);
  s += oText(ox + 8, oy - L - 30, '法线', { size: 11.5, fill: '#8493a8' });
  s += oText(ox - 15, oy - 10, 'O', { size: 12, fill: '#5b6c86' });
  const syn = Math.sin(rad(i)), cosn = Math.cos(rad(i));
  /* 入射光 */
  s += oArrow(ox - syn * L, oy - cosn * L, ox - 8 * syn, oy - 8 * cosn, '#e8543f', 2.6);
  /* 反射光（次要，虚线） */
  s += '<line x1="' + (ox + 8 * syn) + '" y1="' + (oy - 8 * cosn) + '" x2="' + (ox + syn * L) + '" y2="' + (oy - cosn * L) +
    '" stroke="#c9a86a" stroke-width="1.6" stroke-dasharray="8 6"/>';
  const di = 0.62 * L, dr = 0.62 * L;
  s += oText(ox + syn * L + 8, oy - cosn * L + 14, '反射光（次要）', { size: 11, fill: '#b8923f' });
  /* 折射光 */
  const sr = Math.sin(rad(r)), cr = Math.cos(rad(r));
  s += oArrow(ox + 8 * sr, oy + 8 * cr, ox + sr * L, oy + cr * L, '#2f8f4e', 2.6);
  /* 角度标签：沿光线外移，避开光路 */
  s += oText(ox - di * syn - 24 * cosn, oy - di * cosn + 24 * syn + 4, 'i = ' + c.inc + '°', { fill: '#e8543f', size: 13, anchor: 'end', weight: 600 });
  s += oText(ox + dr * sr + 22 * cr, oy + dr * cr + 22 * sr + 4, 'r = ' + c.ref + '°', { fill: '#2f8f4e', size: 13, weight: 600 });
  s += oText(310, 484, 'r < i：光从空气斜射入水/玻璃时，折射光线向法线偏折（垂直入射时不偏折）', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  if (c.inc === 0) s += oText(310, 120, '垂直入射：i = r = 0°，光的传播方向不变', { anchor: 'middle', size: 12.5, fill: '#8a5cf6' });
  return s;
}

function lensScene() {
  const c = optCalc();
  const ax = 286;                                  /* 主光轴 y */
  const f = c.f, u = c.u;
  const isReal = c.real && !c.none;
  const isVirt = !c.real && !c.none;
  /* 自适应比例：把「物—透镜—像」全跨度塞进画布 */
  const leftCm = isReal || c.none ? u : u + Math.abs(c.v);
  const rightCm = isReal ? Math.abs(c.v) : Math.max(2 * f, u * 0.6);
  const sc = Math.min(6.2, 420 / Math.max(leftCm + 8, rightCm + 8));
  const lx = 34 + leftCm * sc + 12;
  const fpx = f * sc;
  const objX = lx - u * sc;
  const objH = 56;
  const tipY = ax - objH;
  let s = svgOpen();
  /* 主光轴 */
  s += '<line x1="26" y1="' + ax + '" x2="600" y2="' + ax + '" stroke="#b7c4d4" stroke-width="1.6"/>';
  s += oText(596, ax + 19, '主光轴', { size: 11, fill: '#a3b2c4', anchor: 'end' });
  /* 凸透镜 */
  s += '<path d="M' + lx + ' ' + (ax - 98) + ' q 26 98 0 196 q -26 -98 0 -196 z" fill="rgba(63,140,255,.14)" stroke="#3f8cff" stroke-width="2"/>';
  s += oText(lx, ax - 110, '凸透镜', { anchor: 'middle', size: 12, fill: '#3f8cff', weight: 600 });
  s += oText(lx, ax + 5, 'O', { size: 11.5, fill: '#3f8cff' });
  /* 焦点 / 二倍焦距 */
  [['F', -1], ['F′', 1]].forEach(function (pair) {
    const nm = pair[0], sg = pair[1];
    s += '<line x1="' + (lx + sg * fpx) + '" y1="' + (ax - 9) + '" x2="' + (lx + sg * fpx) + '" y2="' + (ax + 9) + '" stroke="#5b6c86" stroke-width="2"/>';
    s += oText(lx + sg * fpx, ax + 23, nm, { anchor: 'middle', size: 11.5, fill: '#5b6c86', weight: 600 });
    s += '<line x1="' + (lx + sg * 2 * fpx) + '" y1="' + (ax - 6) + '" x2="' + (lx + sg * 2 * fpx) + '" y2="' + (ax + 6) + '" stroke="#9aa8bb" stroke-width="1.5"/>';
    s += oText(lx + sg * 2 * fpx, ax + 23, '2' + nm, { anchor: 'middle', size: 10.5, fill: '#9aa8bb' });
  });
  if (!O.act.place) {
    s += oText(310, 150, '点操作栏「放好蜡烛、透镜与光屏」开始实验', { anchor: 'middle', size: 13, fill: '#8493a8' });
    return s;
  }
  /* 物（红色箭头） */
  s += oArrow(objX, ax, objX, tipY, '#e8543f', 3);
  s += oText(objX - 10, tipY - 6, '物', { anchor: 'end', size: 12, fill: '#e8543f', weight: 600 });
  /* ① 平行于主光轴 → 折射后过焦点 F′ */
  s += '<line x1="' + objX + '" y1="' + tipY + '" x2="' + lx + '" y2="' + tipY + '" stroke="#2f8f4e" stroke-width="1.8"/>';
  /* ② 过光心 → 方向不变 */
  s += '<line x1="' + objX + '" y1="' + tipY + '" x2="' + lx + '" y2="' + ax + '" stroke="#8a5cf6" stroke-width="1.6"/>';
  if (isReal) {
    const imgX = lx + c.v * sc;
    const imgH = Math.min(160, objH * c.mag);
    const iy = ax + imgH;
    s += oArrow(lx, tipY, imgX, iy, '#2f8f4e', 1.8);
    s += oArrow(lx, ax, imgX, iy, '#8a5cf6', 1.6);
    s += oArrow(imgX, ax, imgX, iy, '#e0a020', 3);
    s += oText(imgX + 12, iy + 26, '实像（倒立）', { size: 11.5, fill: '#b8923f', weight: 600 });
  } else if (c.none) {
    s += oArrow(lx, tipY, 588, tipY, '#2f8f4e', 1.6);
    s += oArrow(lx, ax, 588, ax + (ax - tipY) * 0 + 0, '#8a5cf6', 1.2);
    s += oText(lx + 150, tipY - 20, 'u = f：出射光线平行，不成像', { size: 12.5, fill: '#8a5cf6' });
  } else {
    /* 虚像：出射光线向右发散，反向延长线在物同侧交于虚像 */
    const imgX = lx - Math.abs(c.v) * sc;
    const imgH = Math.min(170, objH * c.mag);
    const iy = ax - imgH;
    s += oArrow(lx, tipY, 588, tipY - (tipY - ax) * 0.55, '#2f8f4e', 1.7);
    s += oArrow(lx, ax, 588, ax + 34, '#8a5cf6', 1.5);
    s += '<line x1="' + lx + '" y1="' + tipY + '" x2="' + imgX + '" y2="' + iy + '" stroke="#2f8f4e" stroke-width="1.3" stroke-dasharray="6 5" opacity=".8"/>';
    s += '<line x1="' + lx + '" y1="' + ax + '" x2="' + imgX + '" y2="' + iy + '" stroke="#8a5cf6" stroke-width="1.3" stroke-dasharray="6 5" opacity=".8"/>';
    s += '<line x1="' + imgX + '" y1="' + ax + '" x2="' + imgX + '" y2="' + iy + '" stroke="#e0a020" stroke-width="3" stroke-dasharray="8 5"/>';
    s += oText(imgX, iy - 12, '虚像（正立放大）', { anchor: 'middle', size: 11.5, fill: '#b8923f', weight: 600 });
  }
  /* 物距 / 像距标注：放在轴下方两条不同高度，避免与 F 标记相撞 */
  const uy = ax + 112;
  s += '<line x1="' + (objX + 6) + '" y1="' + uy + '" x2="' + (lx - 6) + '" y2="' + uy + '" stroke="#3f8cff" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + objX + '" y1="' + (ax + 16) + '" x2="' + objX + '" y2="' + (uy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += '<line x1="' + lx + '" y1="' + (ax + 16) + '" x2="' + lx + '" y2="' + (uy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += oText((objX + lx) / 2, uy + 18, 'u = ' + c.u + ' cm', { anchor: 'middle', size: 12, fill: '#3f8cff' });
  if (!c.none) {
    const imgX2 = isReal ? lx + c.v * sc : lx - Math.abs(c.v) * sc;
    const vy = isReal ? uy : uy + 44;
    s += '<line x1="' + lx + '" y1="' + vy + '" x2="' + imgX2 + '" y2="' + vy + '" stroke="#b8923f" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-e0a020)" marker-start="url(#ah-e0a020)"/>';
    s += oText((lx + imgX2) / 2, vy + 18, 'v = ' + Math.abs(c.v) + ' cm', { anchor: 'middle', size: 12, fill: '#b8923f' });
  }
  s += oText(310, 486, c.zone + '：' + c.kind + (c.none ? '' : '，放大率 ' + c.mag + ' 倍'), { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  return s;
}

function pinholeScene() {
  const c = optCalc();
  const tableY = 452, cy = 250;                    /* 台面 y / 小孔中心 y */
  const bx = 300;                                  /* 挡板 x */
  const upx = Math.max(70, Math.min(180, c.u * 5.2));
  const vpx = Math.max(80, Math.min(200, c.v * 5.2));
  const cx = bx - upx, sx = bx + vpx;
  const Hpx = Math.max(22, c.H * 8);               /* 物高（像素） */
  const hpx = Math.max(16, Math.min(150, Hpx * (c.v / Math.max(1, c.u))));
  const objTip = tableY - Hpx - 18;                /* 物（火焰尖） */
  let s = svgOpen();
  /* 台面 */
  s += '<line x1="28" y1="' + tableY + '" x2="592" y2="' + tableY + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 挡板与小孔 */
  s += '<rect x="' + (bx - 6) + '" y="128" width="12" height="' + (tableY - 128) + '" fill="#dbe6f2" stroke="#8aa4c4"/>';
  s += '<rect x="' + (bx - 9) + '" y="' + (cy - 6) + '" width="18" height="12" fill="#fff" stroke="#3f8cff" stroke-width="1.6"/>';
  s += oText(bx, 118, '带小孔的挡板', { anchor: 'middle', size: 12, fill: '#5b6c86' });
  /* 光屏 */
  s += '<rect x="' + (sx - 5) + '" y="150" width="10" height="' + (tableY - 150) + '" fill="#fdf6e6" stroke="#c9a86a"/>';
  s += oText(sx, 140, '光屏', { anchor: 'middle', size: 12, fill: '#8a6a30', weight: 600 });
  /* 蜡烛 */
  s += '<rect x="' + (cx - 14) + '" y="' + (tableY - 54) + '" width="28" height="54" rx="4" fill="#f6e4b8" stroke="#c9a86a"/>';
  s += '<path d="M' + cx + ' ' + (tableY - 54) + ' q9 12 0 24 q-9 -12 0 -24" fill="#f2a13c"/>';
  /* 物高标注 */
  s += '<line x1="' + (cx - 30) + '" y1="' + objTip + '" x2="' + (cx - 30) + '" y2="' + tableY + '" stroke="#e8543f" stroke-width="1.4" marker-end="url(#ah-e8543f)" marker-start="url(#ah-e8543f)"/>';
  s += oText(cx - 36, (objTip + tableY) / 2, 'H', { anchor: 'end', size: 11.5, fill: '#e8543f', weight: 600 });
  if (!O.act.light) {
    s += oText(cx, objTip - 16, '点操作栏「点燃蜡烛」', { anchor: 'middle', size: 12, fill: '#8493a8' });
  } else {
    /* 光路：物的上下端点经小孔到达光屏，上下颠倒 */
    const yA = objTip, yB = tableY;
    const imgTop = cy - (yB - cy) * (vpx / upx) * (hpx / Math.max(1, (yB - objTip) * vpx / upx)) - hpx / 2;
    const top = cy - hpx / 2, bot = cy + hpx / 2;
    s += '<line x1="' + cx + '" y1="' + yA + '" x2="' + (bx - 1) + '" y2="' + cy + '" stroke="#e8543f" stroke-width="1.8"/>';
    s += oArrow(bx + 1, cy, sx - 6, bot, '#e8543f', 1.8);
    s += '<line x1="' + (cx + 4) + '" y1="' + yB + '" x2="' + (bx - 1) + '" y2="' + cy + '" stroke="#e0a020" stroke-width="1.8"/>';
    s += oArrow(bx + 1, cy, sx - 6, top, '#e0a020', 1.8);
    if (O.act.observe) {
      s += '<rect x="' + (sx - 12) + '" y="' + top + '" width="8" height="' + hpx + '" fill="rgba(138,92,246,.28)" stroke="#8a5cf6"/>';
      s += oText(sx - 20, top - 10, '倒立的像 h′ = ' + c.hi + ' cm', { anchor: 'end', size: 12, fill: '#8a5cf6', weight: 600 });
    } else {
      s += oText(sx - 14, cy - hpx / 2 - 12, '点「看光屏上的像」', { anchor: 'end', size: 12, fill: '#8493a8' });
    }
  }
  /* 物距 / 像距：带箭头的尺寸线 */
  const dy = 486;
  s += '<line x1="' + cx + '" y1="' + dy + '" x2="' + (bx - 4) + '" y2="' + dy + '" stroke="#3f8cff" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + (bx + 4) + '" y1="' + dy + '" x2="' + sx + '" y2="' + dy + '" stroke="#3f8cff" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + cx + '" y1="' + (tableY + 6) + '" x2="' + cx + '" y2="' + (dy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += '<line x1="' + bx + '" y1="' + (tableY + 6) + '" x2="' + bx + '" y2="' + (dy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += '<line x1="' + sx + '" y1="' + (tableY + 6) + '" x2="' + sx + '" y2="' + (dy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += oText((cx + bx) / 2, dy + 18, 'u = ' + c.u + ' cm', { anchor: 'middle', size: 12, fill: '#3f8cff' });
  s += oText((bx + sx) / 2, dy + 18, 'v = ' + c.v + ' cm', { anchor: 'middle', size: 12, fill: '#3f8cff' });
  s += oText(310, 516, '像高 h′ = H · v / u = ' + c.H + ' × ' + c.v + ' / ' + c.u + ' = ' + c.hi + ' cm（倒立实像，像的形状与孔的形状无关）', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 光：影子 ================= */
function shadowScene() {
  const c = optCalc();
  const floor = 452;
  const ox = 232;                                    /* 物体位置固定，影子按 L 伸展 */
  const Hpx = Math.max(34, c.H * 15);
  const oyT = floor - Hpx;
  const Lpx = Math.max(24, Math.min(320, c.L * 14));  /* 影长按计算值等比画在地面 */
  const tipX = Math.min(596, ox + Lpx);
  const lx = 70;
  /* 光源放在「过物体顶端与影尖的直线」上，保证画面几何与 L 一致 */
  const ly = Math.max(140, Math.min(floor - 40, oyT + (floor - oyT) * (lx - ox) / (tipX - ox)));
  let s = svgOpen();
  s += '<line x1="30" y1="' + floor + '" x2="596" y2="' + floor + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 点光源 */
  s += '<circle cx="' + lx + '" cy="' + ly + '" r="9" fill="#f2c14e" stroke="#d9a520" stroke-width="2"/>';
  for (let a = 0; a < 8; a++) {
    const ang = a * Math.PI / 4;
    s += '<line x1="' + (lx + Math.cos(ang) * 13) + '" y1="' + (ly + Math.sin(ang) * 13) + '" x2="' + (lx + Math.cos(ang) * 20) + '" y2="' + (ly + Math.sin(ang) * 20) + '" stroke="#e8b93a" stroke-width="1.8"/>';
  }
  s += oText(lx, ly - 28, '点光源', { anchor: 'middle', size: 11.5, fill: '#a58323', weight: 600 });
  s += oText(lx + 6, ly + 30, 'u = ' + c.u + ' cm', { size: 11, fill: '#a58323' });
  /* 不透明物体 */
  s += '<rect x="' + (ox - 9) + '" y="' + oyT + '" width="18" height="' + Hpx + '" fill="#8aa4c4" stroke="#5b6c86" stroke-width="1.6"/>';
  s += oText(ox, oyT - 12, '不透明物体 H = ' + c.H + ' cm', { anchor: 'middle', size: 11.5, fill: '#5b6c86', weight: 600 });
  if (!O.act.light) {
    s += oText(310, 170, '点操作栏「打开点光源」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    return s;
  }
  /* 边界光线：光源 → 物体顶端 → 影尖（一条直线，体现光的直线传播） */
  s += oArrow(lx + 8, ly + 2, ox - 11, oyT + 3, '#e0a020', 1.7);
  s += oArrow(ox + 10, oyT + 3, tipX - 2, floor - 2, '#2f8f4e', 1.7);
  s += '<line x1="' + (lx + 9) + '" y1="' + (ly + 6) + '" x2="' + (ox - 11) + '" y2="' + (floor - 2) + '" stroke="#e0a020" stroke-width="1.7"/>';
  /* 地面影子 */
  s += '<line x1="' + (ox + 9) + '" y1="' + (floor - 3) + '" x2="' + tipX + '" y2="' + (floor - 3) + '" stroke="rgba(90,108,134,.55)" stroke-width="9" stroke-linecap="round"/>';
  s += oText(tipX + 4, floor - 18, '影尖', { size: 11, fill: '#8493a8' });
  if (O.act.screen) {
    s += '<line x1="' + ox + '" y1="' + (floor + 18) + '" x2="' + tipX + '" y2="' + (floor + 18) + '" stroke="#5b6c86" stroke-width="1.2"/>';
    s += '<line x1="' + ox + '" y1="' + (floor + 12) + '" x2="' + ox + '" y2="' + (floor + 24) + '" stroke="#5b6c86" stroke-width="1.2"/>';
    s += '<line x1="' + tipX + '" y1="' + (floor + 12) + '" x2="' + tipX + '" y2="' + (floor + 24) + '" stroke="#5b6c86" stroke-width="1.2"/>';
    s += oText((ox + tipX) / 2, floor + 38, '影长 L = ' + c.L + ' cm', { anchor: 'middle', size: 12, fill: '#5b6c86', weight: 600 });
  } else {
    s += oText(310, 170, '点「在物体后放光屏」量出影长', { anchor: 'middle', size: 12, fill: '#8493a8' });
  }
  s += oText(310, 150, 'L = H · (u + v) / u = ' + c.H + ' × (' + c.u + '+' + c.v + ') / ' + c.u + ' = ' + c.L + ' cm（光沿直线传播）', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 光：色散 ================= */
function disperseScene() {
  const c = optCalc();
  const bx = 210, by = 250, R = 96;                 /* 三棱镜中心与边长 */
  const v0 = [bx - R, by + 55], v1 = [bx + R, by + 55], v2 = [bx, by - 85];
  let s = svgOpen();
  /* 三棱镜 */
  s += '<path d="M' + v0[0] + ' ' + v0[1] + ' L' + v1[0] + ' ' + v1[1] + ' L' + v2[0] + ' ' + v2[1] + ' Z" fill="rgba(63,140,255,.12)" stroke="#3f8cff" stroke-width="2"/>';
  s += oText(bx, by + 80, '三棱镜（玻璃）', { anchor: 'middle', size: 12, fill: '#3f8cff', weight: 600 });
  /* 入射白光 */
  const inY = by - 30;
  s += oArrow(30, inY, v0[0] + 16, inY + 6, '#e8543f', 2.4);
  s += oText(34, inY - 10, '白光 i = ' + c.inc + '°', { size: 11.5, fill: '#e8543f', weight: 600 });
  if (!O.act.shine) {
    s += oText(310, 150, '点操作栏「让白光射入三棱镜」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    return s;
  }
  /* 七色扇形：紫光偏折最大 → 出射方向最低 */
  const COLORS = ['#e8543f', '#e8933f', '#e8c93f', '#2f8f4e', '#3f8cff', '#3f5cbf', '#8a5cf6'];
  const sx0 = v1[0] - 2, sy0 = v1[1] - 4;
  for (let i = 0; i < 7; i++) {
    const t = i / 6;                                  /* 0=红 1=紫 */
    const dy = (18 + t * 66) * (c.inc / 50);
    s += '<line x1="' + sx0 + '" y1="' + sy0 + '" x2="' + 592 + '" y2="' + (sy0 + dy) + '" stroke="' + COLORS[i] + '" stroke-width="2.4" stroke-linecap="round"/>';
  }
  if (O.act.screen) {
    s += '<rect x="' + (500) + '" y="' + (sy0 + 4) + '" width="86" height="' + (80 * (c.inc / 50)) + '" fill="rgba(255,255,255,.65)" stroke="#c9a86a" stroke-dasharray="5 4"/>';
    s += oText(496, sy0 + 118, '光屏：红在最上、紫在最下', { size: 11, fill: '#8a6a30', anchor: 'end' });
  }
  s += oText(310, 496, '红光 r = ' + c.rred + '°，紫光 r = ' + c.rviolet + '°：紫光折射率大、偏折更厉害（色散）', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 光：凹透镜 ================= */
function concaveScene() {
  const c = optCalc();
  const ax = 320, lx = 372, sc = 5.5;                 /* 主光轴 y / 透镜 x / 每 cm 像素 */
  let s = svgOpen();
  s += '<line x1="26" y1="' + ax + '" x2="600" y2="' + ax + '" stroke="#b7c4d4" stroke-width="1.6"/>';
  s += oText(32, ax + 18, '主光轴', { size: 11, fill: '#a3b2c4' });
  /* 凹透镜：中间薄、两边厚（两条内凹弧 + 上下边） */
  s += '<path d="M' + (lx - 16) + ' ' + (ax - 96) + ' Q ' + (lx + 4) + ' ' + ax + ' ' + (lx - 16) + ' ' + (ax + 96) +
    ' L ' + (lx + 16) + ' ' + (ax + 96) + ' Q ' + (lx - 4) + ' ' + ax + ' ' + (lx + 16) + ' ' + (ax - 96) + ' Z" fill="rgba(63,140,255,.14)" stroke="#3f8cff" stroke-width="2"/>';
  s += oText(lx, ax - 108, '凹透镜', { anchor: 'middle', size: 12, fill: '#3f8cff', weight: 600 });
  if (!O.act.place) {
    s += oText(310, 150, '点操作栏「放好蜡烛与凹透镜」开始实验', { anchor: 'middle', size: 13, fill: '#8493a8' });
    return s;
  }
  const Hpx = 92, objX = Math.max(56, lx - c.u * sc), tipY = ax - Hpx;
  /* 物体 */
  s += oArrow(objX, ax, objX, tipY, '#e8543f', 3);
  s += oText(objX, tipY - 10, '物', { anchor: 'middle', size: 12, fill: '#e8543f', weight: 600 });
  /* 近焦点 F（与物同侧） */
  const fx = lx - c.f * sc;
  s += '<circle cx="' + fx + '" cy="' + ax + '" r="3.5" fill="#a3b2c4"/>';
  s += oText(fx, ax + 18, 'F', { anchor: 'middle', size: 11, fill: '#a3b2c4' });
  /* ① 平行于主光轴的光线：折射后发散，反向延长过 F */
  s += '<line x1="' + objX + '" y1="' + tipY + '" x2="' + lx + '" y2="' + tipY + '" stroke="#2f8f4e" stroke-width="1.8"/>';
  s += oArrow(lx, tipY, 592, tipY - 52, '#2f8f4e', 1.7);
  s += '<line x1="' + lx + '" y1="' + tipY + '" x2="' + fx + '" y2="' + ax + '" stroke="#2f8f4e" stroke-width="1.2" stroke-dasharray="6 5" opacity=".8"/>';
  s += '<line x1="' + fx + '" y1="' + ax + '" x2="' + (fx - 46) + '" y2="' + (ax + 22) + '" stroke="#2f8f4e" stroke-width="1.2" stroke-dasharray="6 5" opacity=".55"/>';
  /* ② 过光心的光线：方向不变 */
  s += '<line x1="' + objX + '" y1="' + tipY + '" x2="' + lx + '" y2="' + ax + '" stroke="#8a5cf6" stroke-width="1.7"/>';
  s += '<line x1="' + lx + '" y1="' + ax + '" x2="' + 592 + '" y2="' + (ax + 44) + '" stroke="#8a5cf6" stroke-width="1.7"/>';
  /* 虚像：与物同侧、正立缩小 */
  if (O.act.look) {
    const imgX = Math.max(60, lx - c.v * sc), imgH = Math.min(80, Hpx * c.mag), iy = ax - imgH;
    s += '<line x1="' + imgX + '" y1="' + ax + '" x2="' + imgX + '" y2="' + iy + '" stroke="#e0a020" stroke-width="3" stroke-dasharray="8 5"/>';
    s += '<circle cx="' + imgX + '" cy="' + iy + '" r="3.5" fill="#e0a020"/>';
    s += oText(imgX + 10, iy + 4, '虚像（正立缩小）', { size: 11.5, fill: '#b8923f', weight: 600 });
    s += oText(imgX, ax + 34, 'v = ' + c.v + ' cm', { anchor: 'middle', size: 11, fill: '#b8923f' });
  } else {
    s += oText(lx - 150, ax + 60, '点「透过凹透镜看像」', { size: 12, fill: '#8493a8' });
  }
  s += oText(310, 496, 'u = ' + c.u + ' cm，f = ' + c.f + ' cm → 虚像距 ' + c.v + ' cm，放大率 ' + c.mag + '（永远正立缩小）', { anchor: 'middle', size: 12, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 光：全反射 ================= */
function totScene() {
  const c = optCalc();
  const ox = 300, oy = 300, IF = 470;                /* 分界面原点与宽度 */
  let s = svgOpen();
  /* 介质（下方蓝色水体）与空气（上方） */
  s += '<rect x="20" y="' + oy + '" width="580" height="' + (520 - oy - 10) + '" fill="rgba(63,140,255,.10)"/>';
  s += '<line x1="20" y1="' + oy + '" x2="600" y2="' + oy + '" stroke="#8aa4c4" stroke-width="2.5"/>';
  s += oText(30, oy - 12, '空气', { size: 11.5, fill: '#8493a8' });
  s += oText(30, oy + 26, '水 / 玻璃（n = ' + c.n + '）', { size: 11.5, fill: '#3f8cff', weight: 600 });
  s += oNormal(ox, oy - 130, oy + 130);
  s += oText(ox + 8, oy - 134, '法线', { size: 11, fill: '#8493a8' });
  const L = 190, si = Math.sin(rad(c.inc)), ci = Math.cos(rad(c.inc));
  /* 入射光：从介质内左下射向 O */
  s += oArrow(ox - si * L, oy + ci * L, ox - 6, oy - 2, '#e8543f', 2.2);
  s += oText(ox - si * L + 6, oy + ci * L + 16, 'i = ' + c.inc + '°', { size: 11.5, fill: '#e8543f', weight: 600 });
  if (!O.act.shine) {
    s += oText(310, 150, '点操作栏「让光从介质射向空气」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    return s;
  }
  /* 反射光：介质内右上方向 */
  s += oArrow(ox + 6, oy + 2, ox + si * L, oy + ci * L, '#2f8f4e', c.tot ? 2.8 : 1.8);
  if (!c.tot) {
    const sr = Math.sin(rad(c.refr || 0)), cr = Math.cos(rad(c.refr || 0));
    s += oArrow(ox + 4, oy - 2, ox + sr * L, oy - cr * L, '#3f8cff', 1.8);
    s += oText(ox + sr * L + 8, oy - cr * L, 'r = ' + c.refr + '°', { size: 11.5, fill: '#3f8cff' });
  } else {
    s += oText(310, 150, '入射角 ' + c.inc + '° > 临界角 ' + c.crit + '°：全反射，没有折射光', { anchor: 'middle', size: 12.5, fill: '#2f8f4e', weight: 600 });
  }
  s += oText(310, 500, '临界角 C = arcsin(1/n) = ' + c.crit + '°　' + c.note, { anchor: 'middle', size: 12, fill: '#4b5f74' });
  return s;
}

export { reflectScene, mirrorScene, refractScene, lensScene, pinholeScene, shadowScene, disperseScene, concaveScene, totScene };