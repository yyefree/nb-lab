/* opt/scenes-heat.js — 热学场景绘制（v5.120 从 opt/core.js 拆出）：温度计/晶体熔化/水沸腾/冷热水混合/比热容对比 */

import { O, optCalc } from './core.js';
import { oText, oArrow, svgOpen } from './geom.js';
/* ================= v5.97 热：温度计 ================= */
function thermoScene() {
  const c = optCalc();
  const bx = 240, bw = 170, by = 452;                /* 烧杯 */
  const tx = 470;                                     /* 温度计 x */
  const tTop = 120, tBot = 400;                       /* 温度计玻璃管上下端 */
  const ratio = Math.max(0, Math.min(1, c.ratio));
  const colTop = tBot - (tBot - tTop) * ratio;
  let s = svgOpen();
  s += '<line x1="40" y1="' + by + '" x2="580" y2="' + by + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 烧杯与液体 */
  s += '<path d="M' + bx + ' ' + (by - 150) + ' L' + bx + ' ' + by + ' L' + (bx + bw) + ' ' + by + ' L' + (bx + bw) + ' ' + (by - 150) + '" fill="none" stroke="#8aa4c4" stroke-width="2.5"/>';
  s += '<rect x="' + (bx + 3) + '" y="' + (by - 104) + '" width="' + (bw - 6) + '" height="101" fill="rgba(63,140,255,.22)"/>';
  s += oText(bx + bw / 2, by + 22, '烧杯中的液体', { anchor: 'middle', size: 11.5, fill: '#5b6c86' });
  /* 温度计 */
  s += '<rect x="' + (tx - 9) + '" y="' + tTop + '" width="18" height="' + (tBot - tTop) + '" rx="9" fill="#f7fafd" stroke="#8aa4c4" stroke-width="1.8"/>';
  s += '<circle cx="' + tx + '" cy="' + (tBot + 12) + '" r="13" fill="#e8543f" stroke="#c23a28" stroke-width="1.6"/>';
  s += '<rect x="' + (tx - 4) + '" y="' + colTop + '" width="8" height="' + (tBot - colTop) + '" rx="4" fill="#e8543f"/>';
  /* 刻度：-20 ~ 110 每 10 ℃ 一条 */
  for (let v = -20; v <= 110; v += 10) {
    const y = tBot - (tBot - tTop) * ((v + 20) / 130);
    s += '<line x1="' + (tx + 12) + '" y1="' + y + '" x2="' + (tx + (v % 50 === 0 ? 26 : 19)) + '" y2="' + y + '" stroke="#b7c4d4" stroke-width="1.3"/>';
    if (v % 50 === 0) s += oText(tx + 30, y + 4, v, { size: 10.5, fill: '#8493a8' });
  }
  if (!O.act.insert) {
    s += oText(310, 96, '点操作栏「把温度计插入液体」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    return s;
  }
  if (O.act.read) {
    s += '<line x1="250" y1="' + colTop + '" x2="' + (tx - 12) + '" y2="' + colTop + '" stroke="#2f8f4e" stroke-width="1.5" stroke-dasharray="6 5" marker-end="url(#ah-2f8f4e)"/>';
    s += oText(246, colTop - 8, '视线与液柱上表面相平', { anchor: 'end', size: 11.5, fill: '#2f8f4e', weight: 600 });
    s += oText(tx, 100, '读数 ' + c.t + ' ℃', { anchor: 'middle', size: 14, fill: '#e8543f', weight: 700 });
  } else {
    s += oText(tx, 100, '点「平视读出温度」', { anchor: 'middle', size: 12, fill: '#8493a8' });
  }
  s += oText(310, 500, '量程 −20 ~ 110 ℃，分度值 1 ℃：液体热胀冷缩使液柱升降，读数 = ' + c.t + ' ℃', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* 温度-时间曲线小图（melt / boil 共用） */
function curveMini(points, curTt, curT, label) {
  const x0 = 60, y0 = 420, w = 250, h = 150;         /* 左下角与宽高 */
  const mapX = t => x0 + (t / 12) * w;
  const mapY = T => y0 - (T / 120) * h;
  let s = '';
  s += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + (x0 + w) + '" y2="' + y0 + '" stroke="#b7c4d4" stroke-width="1.4"/>';
  s += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + x0 + '" y2="' + (y0 - h) + '" stroke="#b7c4d4" stroke-width="1.4"/>';
  s += oText(x0 + w / 2, y0 + 20, '加热时间 / min', { anchor: 'middle', size: 10.5, fill: '#8493a8' });
  s += oText(x0 - 8, y0 - h / 2, 'T/℃', { anchor: 'end', size: 10.5, fill: '#8493a8' });
  s += '<polyline points="' + points.map(p => mapX(p[0]) + ',' + mapY(p[1])).join(' ') + '" fill="none" stroke="#3f8cff" stroke-width="2.2"/>';
  s += '<circle cx="' + mapX(curTt) + '" cy="' + mapY(curT) + '" r="5" fill="#e8543f"/>';
  s += oText(x0 + 4, y0 - h - 8, label, { size: 11, fill: '#5b6c86', weight: 600 });
  return s;
}

/* ================= v5.97 热：晶体熔化 ================= */
function meltScene() {
  const c = optCalc();
  const cx = 452, by = 430;                          /* 试管右移，给左侧温度—时间图像让位 */
  let s = svgOpen();
  s += '<line x1="250" y1="' + by + '" x2="596" y2="' + by + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 酒精灯 */
  s += '<rect x="' + (cx - 34) + '" y="' + (by - 46) + '" width="68" height="46" rx="6" fill="#dbe6f2" stroke="#8aa4c4"/>';
  if (O.act.heat) {
    s += '<path d="M' + cx + ' ' + (by - 46) + ' q 16 -26 0 -46 q -16 20 0 46" fill="#f2a13c"/>';
    s += oText(cx + 44, by - 54, '持续加热', { size: 11, fill: '#c1791f' });
  }
  /* 试管与海波 */
  s += '<path d="M' + (cx - 26) + ' 150 L' + (cx - 26) + ' ' + (by - 90) + ' q 26 26 52 0 L' + (cx + 26) + ' 150 Z" fill="#f7fafd" stroke="#8aa4c4" stroke-width="2.2"/>';
  const fill = c.tt < 2 ? '#eef2f7' : (c.tt <= 8 ? '#e6eef8' : '#cfe0f2');
  s += '<path d="M' + (cx - 23) + ' 200 L' + (cx - 23) + ' ' + (by - 96) + ' q 23 22 46 0 L' + (cx + 23) + ' 200 Z" fill="' + fill + '" stroke="#b7c4d4"/>';
  /* 标签统一放左侧、右对齐，避免盖住图像 */
  s += oText(cx - 34, 214, '海波（晶体）· 熔点 48 ℃', { anchor: 'end', size: 11.5, fill: '#5b6c86' });
  if (O.act.observe) {
    s += oText(cx - 34, 244, c.state, { anchor: 'end', size: 12.5, fill: c.plateau ? '#e8543f' : '#2f8f4e', weight: 700 });
    s += oText(cx - 34, 266, 'T = ' + c.t + ' ℃', { anchor: 'end', size: 12.5, fill: '#e8543f', weight: 700 });
  } else {
    s += oText(cx - 34, 244, '点「观察温度与状态」', { anchor: 'end', size: 11.5, fill: '#8493a8' });
  }
  /* 曲线 */
  s += curveMini([[0, 20], [2, 48], [8, 48], [12, 80]], c.tt, c.t, '温度—时间图像');
  s += oText(310, 500, c.plateau ? '熔化过程：继续吸热但温度停在 48 ℃ 不变（固液共存）' : c.heat, { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 热：水沸腾 ================= */
function boilScene() {
  const c = optCalc();
  const bx = 356, bw = 150, by = 424;                /* 烧杯右移，左下给温度—时间图像 */
  const midx = bx + bw / 2;
  let s = svgOpen();
  s += '<line x1="250" y1="' + by + '" x2="596" y2="' + by + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 加热源 */
  s += '<rect x="' + (midx - 34) + '" y="' + (by - 10) + '" width="68" height="10" rx="3" fill="#dbe6f2" stroke="#8aa4c4"/>';
  if (O.act.heat) s += '<path d="M' + midx + ' ' + (by + 34) + ' q 14 -22 0 -38 q -14 18 0 38" fill="#f2a13c"/>';
  /* 烧杯 + 水 */
  s += '<path d="M' + bx + ' ' + (by - 132) + ' L' + bx + ' ' + by + ' L' + (bx + bw) + ' ' + by + ' L' + (bx + bw) + ' ' + (by - 132) + '" fill="none" stroke="#8aa4c4" stroke-width="2.5"/>';
  s += '<rect x="' + (bx + 3) + '" y="' + (by - 86) + '" width="' + (bw - 6) + '" height="83" fill="rgba(63,140,255,.22)"/>';
  /* 气泡：沸腾时多且上升 */
  if (O.act.heat) {
    const n = c.boiling ? 16 : 6;
    for (let i = 0; i < n; i++) {
      const px = bx + 16 + (i * 31) % (bw - 30);
      const py = by - 16 - ((i * 29 + (c.tt * 22)) % 70);
      const r = c.boiling ? 3 + (i % 3) : 2;
      s += '<circle cx="' + px + '" cy="' + py + '" r="' + r + '" fill="rgba(255,255,255,.85)" stroke="#8fc3ea"/>';
    }
  }
  /* 温度计 + 读数 */
  const tx = 556, colTop = 396 - 236 * Math.min(1, c.t / 120);
  s += '<rect x="' + (tx - 8) + '" y="160" width="16" height="236" rx="8" fill="#f7fafd" stroke="#8aa4c4" stroke-width="1.6"/>';
  s += '<circle cx="' + tx + '" cy="402" r="10" fill="#e8543f" stroke="#c23a28" stroke-width="1.4"/>';
  s += '<rect x="' + (tx - 3) + '" y="' + colTop + '" width="6" height="' + (396 - colTop) + '" rx="3" fill="#e8543f"/>';
  s += oText(tx, 148, c.t + ' ℃', { anchor: 'middle', size: 13, fill: '#e8543f', weight: 700 });
  s += oText(tx - 14, 190, '温度计', { anchor: 'end', size: 11, fill: '#8493a8' });
  if (O.act.observe) {
    s += oText(tx - 14, 420, c.state, { anchor: 'end', size: 12, fill: c.boiling ? '#e8543f' : '#2f8f4e', weight: 700 });
    s += oText(tx - 14, 442, '沸点 ' + c.bp + ' ℃', { anchor: 'end', size: 11.5, fill: '#8493a8' });
  } else {
    s += oText(tx - 14, 420, '点「观察气泡与温度」', { anchor: 'end', size: 11, fill: '#8493a8' });
  }
  /* 曲线 */
  s += curveMini([[0, 20], [8, Math.min(100, c.bp)], [12, Math.min(100, c.bp)]], c.tt, c.t, '温度—时间图像');
  s += oText(310, 500, c.boiling ? '沸腾时继续吸热，温度保持 ' + c.bp + ' ℃ 不变' : '加热升温中', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 热：冷热水混合 ================= */
function heatScene() {
  const c = optCalc();
  let s = svgOpen();
  const mk = (x, y, col, label, sub) => {
    let g = '<path d="M' + x + ' ' + y + ' L' + x + ' ' + (y + 110) + ' L' + (x + 120) + ' ' + (y + 110) + ' L' + (x + 120) + ' ' + y + '" fill="none" stroke="#8aa4c4" stroke-width="2.2"/>';
    g += '<rect x="' + (x + 3) + '" y="' + (y + 30) + '" width="114" height="77" fill="' + col + '"/>';
    g += oText(x + 60, y - 8, label, { anchor: 'middle', size: 11.5, fill: '#5b6c86', weight: 600 });
    g += oText(x + 60, y + 132, sub, { anchor: 'middle', size: 11, fill: '#8493a8' });
    return g;
  };
  s += '<line x1="40" y1="' + 452 + '" x2="580" y2="' + 452 + '" stroke="#c3d1e0" stroke-width="3"/>';
  s += mk(70, 300, 'rgba(232,84,63,.22)', '热水', c.m1 + ' g · ' + c.t1 + ' ℃');
  s += mk(250, 300, 'rgba(63,140,255,.22)', '冷水', c.m2 + ' g · ' + c.t2 + ' ℃');
  if (!O.act.mix) {
    s += oArrow(200, 360, 244, 360, '#8a5cf6', 2.2);
    s += oText(222, 344, '倒入', { anchor: 'middle', size: 11, fill: '#8a5cf6' });
    s += oText(310, 170, '点操作栏「把冷水倒入热水」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    return s;
  }
  s += oArrow(200, 360, 244, 360, '#8a5cf6', 2.2);
  s += mk(400, 300, 'rgba(138,92,246,.20)', '混合后', c.tmix + ' ℃');
  if (O.act.read) {
    s += oText(460, 276, 'Q放 = ' + c.qout + ' kJ', { anchor: 'middle', size: 11.5, fill: '#e8543f', weight: 600 });
    s += oText(460, 240, 'Q吸 = ' + c.qin + ' kJ', { anchor: 'middle', size: 11.5, fill: '#3f8cff', weight: 600 });
    s += oText(310, 96, '末温 t = (m₁t₁ + m₂t₂) / (m₁ + m₂) = ' + c.tmix + ' ℃', { anchor: 'middle', size: 13, fill: '#5b6c86', weight: 600 });
  } else {
    s += oText(310, 96, '点「读混合后的末温」', { anchor: 'middle', size: 12, fill: '#8493a8' });
  }
  s += oText(310, 500, '不计热损失：Q放 = Q吸 → c m₁(t₁ − t) = c m₂(t − t₂)，与比热容无关', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}
/* ================= v5.122 热：比热容对比（水 vs 食用油） ================= */
/* 左下双曲线：水（蓝）、油（橙）两条升温线；纵轴 0~200 ℃、横轴 0~12 min */
/* 某液体加热 t 分钟后的温度：口径与 optCalc 完全一致（Q = P·t、Δt = Q/(c·m)），
   cap 由调用方从 optCalc 结果里取（水 100 ℃ 沸点 / 油 200 ℃ 教学上限），不在这里硬编码 */
function tempAt(cv, t, cap) {
  const mass = Math.max(0.05, (O.p.mass || 200) / 1000);       /* kg */
  const Q = (O.p.P || 100) * t * 60;                           /* J */
  return Math.min(cap, 20 + Q / (cv * mass));
}
function curveTwo(c, label) {
  const x0 = 54, y0 = 438, w = 246, h = 112;              /* 左下角留出底部说明行 */
  const capY = c.capO || 200;                             /* 纵轴满量程取油的升温上限，水 100 ℃ 落在标尺不到一半处 */
  const mapX = t => x0 + (Math.min(12, Math.max(0, t)) / 12) * w;
  const mapY = T => y0 - (Math.min(capY, Math.max(0, T)) / capY) * h;
  const series = [[c.Cw, c.capW, '#3f8cff'], [c.Co, c.capO, '#e8543f']];   /* 水（蓝）、油（橙） */
  let s = '';
  s += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + (x0 + w) + '" y2="' + y0 + '" stroke="#b7c4d4" stroke-width="1.4"/>';
  s += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + x0 + '" y2="' + (y0 - h) + '" stroke="#b7c4d4" stroke-width="1.4"/>';
  series.forEach(([cv, cap, col]) => {
    const pts = [];
    for (let t = 0; t <= 12.001; t += 1) pts.push(mapX(t) + ',' + mapY(tempAt(cv, t, cap)));
    s += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + col + '" stroke-width="2.2"/>';
    s += '<circle cx="' + mapX(c.tt) + '" cy="' + mapY(tempAt(cv, c.tt, cap)) + '" r="4.5" fill="' + col + '"/>';
  });
  s += oText(x0 + w / 2, y0 + 19, '加热时间 / min', { anchor: 'middle', size: 10.5, fill: '#8493a8' });
  s += oText(x0 - 8, y0 - h / 2, 'T/℃', { anchor: 'end', size: 10.5, fill: '#8493a8' });
  s += oText(x0, y0 - h - 9, label, { size: 11, fill: '#5b6c86', weight: 600 });
  return s;
}
function speedScene() {
  const c = optCalc();
  const by = 300;                                        /* 台面高度 */
  const w = 112, top = by - 140;
  let s = svgOpen();
  /* 单只烧杯 + 温度计 + 加热器；标签一律放在杯下，避免压住液面与读数 */
  const mk = (x, liq, tval, col, cval) => {
    let g = '';
    g += '<path d="M' + x + ' ' + top + ' L' + x + ' ' + by + ' L' + (x + w) + ' ' + by + ' L' + (x + w) + ' ' + top + '" fill="none" stroke="#8aa4c4" stroke-width="2.2"/>';
    g += '<rect x="' + (x + 3) + '" y="' + (by - 80) + '" width="' + (w - 6) + '" height="77" fill="' + col + '"/>';
    /* 温度计：液柱按 20~capO 映射（与曲线纵轴同一标尺），玻璃泡压到杯底附近 */
    const tx = x + w / 2, tTop = by - 232, tBot = by - 28;
    const ratio = Math.max(0, Math.min(1, (tval - 20) / ((c.capO || 200) - 20)));
    const colTop = tBot - (tBot - tTop) * ratio;
    g += '<rect x="' + (tx - 8) + '" y="' + tTop + '" width="16" height="' + (tBot - tTop) + '" rx="8" fill="#f7fafd" stroke="#8aa4c4" stroke-width="1.6"/>';
    g += '<circle cx="' + tx + '" cy="' + (tBot + 8) + '" r="9" fill="#e8543f" stroke="#c23a28" stroke-width="1.4"/>';
    g += '<rect x="' + (tx - 3) + '" y="' + colTop + '" width="6" height="' + (tBot - colTop) + '" rx="3" fill="#e8543f"/>';
    g += oText(tx, tTop - 12, tval + ' ℃', { anchor: 'middle', size: 12.5, fill: '#e8543f', weight: 700 });
    g += oText(x + w / 2, by + 22, liq + ' · ' + c.mass + ' g', { anchor: 'middle', size: 11.5, fill: '#5b6c86', weight: 600 });
    g += oText(x + w / 2, by + 40, 'c = ' + cval, { anchor: 'middle', size: 10.5, fill: '#8493a8' });
    if (O.act.heat) {
      g += '<rect x="' + (x + 20) + '" y="' + (by - 7) + '" width="' + (w - 40) + '" height="8" rx="3" fill="#f2a13c" stroke="#c1791f"/>';
      g += oText(x + w / 2, by + 58, 'P = ' + c.P + ' W', { anchor: 'middle', size: 10.5, fill: '#c1791f' });
    }
    return g;
  };
  s += '<line x1="320" y1="' + by + '" x2="600" y2="' + by + '" stroke="#c3d1e0" stroke-width="3"/>';
  s += mk(330, '水', c.tw, 'rgba(63,140,255,.22)', '4.2×10³ J/(kg·℃)');
  s += mk(468, '食用油', c.to, 'rgba(242,161,60,.20)', '≈2.1×10³ J/(kg·℃)');
  s += curveTwo(c, '温度—时间图像');
  /* 左上角信息区（x 40~300、y 60~290 空着，正好放热量与升温对比） */
  if (!O.act.heat && c.tt <= 0) {
    s += oText(172, 120, '点操作栏「同时给水和油加热」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    s += oText(172, 150, '同样加热，谁升温快？', { anchor: 'middle', size: 12, fill: '#8493a8' });
    s += oText(310, 496, '质量相同、加热功率相同：比较两杯液体升温快慢', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
    return s;
  }
  s += oText(172, 96, 'Q = Pt = ' + c.Q + ' J（两杯相同）', { anchor: 'middle', size: 11.5, fill: '#5b6c86' });
  s += oText(172, 118, 'Δt = Q / (c·m)：c 越大，Δt 越小', { anchor: 'middle', size: 11, fill: '#8493a8' });
  if (O.act.observe) {
    s += oText(172, 168, '升高温度对比', { anchor: 'middle', size: 11.5, fill: '#5b6c86', weight: 600 });
    s += oText(172, 192, '水 Δt = ' + c.dtw + ' ℃（蓝线）', { anchor: 'middle', size: 11.5, fill: '#3f8cff', weight: 600 });
    s += oText(172, 214, '油 Δt = ' + c.dto + ' ℃（橙线）', { anchor: 'middle', size: 11.5, fill: '#e8543f', weight: 600 });
  } else {
    s += oText(172, 180, '点「读两支温度计」', { anchor: 'middle', size: 12, fill: '#8493a8' });
  }
  const tail = c.boiling && c.smoking
    ? '水已沸腾、食用油也到 200 ℃（接近冒烟分解）：两杯都只吸热不再升温'
    : c.boiling ? '水已到 100 ℃（沸腾，温度不再升高），油还在继续升温'
      : c.smoking ? '食用油已到 200 ℃ 教学上限（接近冒烟分解），水还在继续升温'
        : '质量相同、吸热相同：食用油升温约为水的 2 倍，说明水的比热容更大';
  s += oText(310, 496, tail, { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}
export { thermoScene, meltScene, boilScene, heatScene, speedScene };