import { DT, P } from './core.js';
import { $, fmtI, toast } from '../core/util.js';
/* phy/table.js — 物理台的数据表、拟合与导出（v5.120 从 phy/ui.js 拆出） */
/* ---------- 数据表 ---------- */
function dtRecord() {
  const r = P.res;
  if (!r || !r.ok) { toast('电路尚未接通，无法记录读数'); return; }
  const am = P.parts.find(p => p.type === 'ammeter');
  const vm = P.parts.find(p => p.type === 'voltmeter');
  const target = P.parts.find(p => p.type === 'resistor') || P.parts.find(p => p.type === 'bulb');
  const U = vm ? Math.abs((r.branch[vm.id] || {}).U || 0)
    : (target ? Math.abs((r.branch[target.id] || {}).U || 0) : 0);
  const I = am ? Math.abs((r.branch[am.id] || {}).I || 0) : Math.abs(r.battI || 0);
  if (I < 1e-6) { toast('电流太小，先检查电路'); return; }
  DT.rows.push({ U, I, P: U * I });
  dtRender();
  toast('已记录 U=' + U.toFixed(2) + 'V，I=' + fmtI(I) + 'A，P=' + (U * I).toFixed(2) + 'W');
}

/* U–I 最小二乘：U = E − r·I（纵截距 = 电动势，斜率绝对值 = 内阻）
   —— 同一套最小二乘也用于伏安法：U = R·I，斜率就是待测电阻 */
function fitLine() {
  const n = DT.rows.length;
  if (n < 2) return null;
  const xs = DT.rows.map(r => r.I), ys = DT.rows.map(r => r.U);
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx < 1e-12) return null;
  const slope = sxy / sxx;
  const r2 = syy < 1e-12 ? 1 : (sxy * sxy) / (sxx * syy);
  return { slope, b: my - slope * mx, r2, count: n, mx, my };
}

function fitEMF() {
  const f = fitLine();
  if (!f || f.count < 3) return null;
  return { E: f.b, r: -f.slope, r2: f.r2, count: f.count };
}

/* 伏安法：斜率 > 0 说明 U 随 I 增大，是定值电阻；同时给出各组 R 的平均值与最大偏差 */
function fitR() {
  const f = fitLine();
  if (!f || f.slope <= 0) return null;
  const rs = DT.rows.map(r => r.U / r.I);
  const mean = rs.reduce((a, b) => a + b, 0) / rs.length;
  const dev = Math.max(...rs.map(x => Math.abs(x - mean) / mean)) * 100;
  return { R: f.slope, b: f.b, r2: f.r2, count: f.count, mean, dev, min: Math.min(...rs), max: Math.max(...rs) };
}

/* 伏安特性是不是"直线"：按 U 从小到大排，看各组 R 是否单调变大、涨幅多大
   钨丝灯泡升温后 R 变大 → 涨幅明显；定值电阻只在测量误差范围内抖动 */
function fitCurve() {
  const n = DT.rows.length;
  if (n < 3) return null;
  const rs = DT.rows.slice().sort((a, b) => a.U - b.U);
  const R = rs.map(r => r.U / r.I);
  const up = R.every((x, i) => i === 0 || x >= R[i - 1] - 1e-9);
  const rise = R[R.length - 1] - R[0];
  const pct = (rise / R[0]) * 100;
  return { n, R0: R[0], Rn: R[R.length - 1], rise, pct, up, curve: up && pct > 4 };
}

function dtRender() {
  const body = $('#dt-body'), chart = $('#dt-chart');
  if (!DT.rows.length) {
    body.innerHTML = '<div class="insp-empty">还没有数据。让电路工作后点“记录当前读数”。</div>';
    chart.innerHTML = '';
    return;
  }
  const fit = fitEMF();
  const fr = fitR();
  const cv = fitCurve();
  /* 斜率为正 = 定值电阻（U 随 I 增大）；斜率为负才是电源内阻实验，两者只显示对应的那一块 */
  const fits = !!(fit && fit.r > 0.01);
  const curved = !!(cv && cv.curve);
  const head = fr ? `<div class="kin-fit ea" style="margin-bottom:6px">
    <div class="kf-t">${curved ? 'U–I 拟合（R 不是定值，斜率只作参考）' : 'U–I 直线拟合（U = R·I，斜率即待测电阻）'}</div>
    <div class="kf-b">${curved
      ? `R 从 <b>${cv.R0.toFixed(1)} Ω</b> 升到 <b>${cv.Rn.toFixed(1)} Ω</b>（涨 ${cv.pct.toFixed(0)}%）· 平均 R̄ = ${fr.mean.toFixed(2)} Ω · R² = ${fr.r2.toFixed(3)} · ${fr.count} 组`
      : `<b>R = ${fr.R.toFixed(2)} Ω</b> · 平均 R̄ = ${fr.mean.toFixed(2)} Ω · 最大偏差 ${fr.dev.toFixed(2)}% · 截距 ${fr.b.toFixed(3)} V · R² = ${fr.r2.toFixed(3)} · ${fr.count} 组`}</div>
    ${curved ? `<div class="kf-b" style="margin-top:3px;color:#ffc078">各组 R 随 U 增大而<wbr>变大：灯丝温度越高电阻越大，<b>I–U 图线是弯的</b>，U/I 只代表"这一点"的电阻</div>` : ''}
  </div>` : '';
  body.innerHTML = `${head}${fits ? `<div class="kin-fit ea" style="margin-bottom:6px">
    <div class="kf-t">U–I 直线拟合（U = E − rI）</div>
    <div class="kf-b"><b>E = ${fit.E.toFixed(2)} V</b> · <b>r = ${fit.r.toFixed(2)} Ω</b> · R² = ${fit.r2.toFixed(3)} · ${fit.count} 组</div>
  </div>` : (fr ? '' : '<div class="kin-foot" style="padding:2px 2px 6px;color:#7d93a9">记录 3 组以上数据，自动拟合电动势 E 与内阻 r</div>')}
  <table class="dt"><thead><tr><th>#</th><th>U / V</th><th>I / A</th><th>P / W</th><th>R=U/I</th></tr></thead><tbody>
    ${DT.rows.map((r, i) => `<tr><td>${i + 1}</td><td>${r.U.toFixed(2)}</td><td>${r.I.toFixed(3)}</td><td>${(r.P == null ? r.U * r.I : r.P).toFixed(2)}</td><td>${(r.U / r.I).toFixed(1)}</td></tr>`).join('')}
  </tbody></table>`;
  chart.innerHTML = dtChart(fit, curved ? cv : null);
  body.scrollTop = body.scrollHeight;
}

function dtChart(fit, cv) {
  const W = 292, H = 152, pl = 34, pb = 24, pt = 12, pr = 12;
  const maxI = Math.max(...DT.rows.map(r => r.I), 0.1) * 1.18;
  const maxU = Math.max(...DT.rows.map(r => r.U), 1) * 1.15;
  const X = i => pl + (i / maxI) * (W - pl - pr);
  const Y = u => H - pb - (u / maxU) * (H - pt - pb);
  const pts = DT.rows.slice().sort((a, b) => a.I - b.I);
  const poly = pts.map(r => `${X(r.I).toFixed(1)},${Y(r.U).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}">
    <line x1="${pl}" y1="${H - pb}" x2="${W - pr}" y2="${H - pb}" stroke="#4a5462"/>
    <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${H - pb}" stroke="#4a5462"/>
    <text x="${W - pr}" y="${H - pb + 15}" font-size="9" fill="#8d99a7" text-anchor="end">I / A</text>
    <text x="${pl - 8}" y="${pt - 2}" font-size="9" fill="#8d99a7" text-anchor="middle">U/V</text>
    <text x="${pl - 5}" y="${H - pb}" font-size="8.5" fill="#6f7a88" text-anchor="end">0</text>
    <polyline points="${poly}" fill="none" stroke="#3f8cff" stroke-width="1.8"/>
    ${fit ? `<line x1="${X(0).toFixed(1)}" y1="${Y(fit.E).toFixed(1)}" x2="${X(maxI).toFixed(1)}" y2="${Y(Math.max(0, fit.E - fit.r * maxI)).toFixed(1)}" stroke="#ff8a5c" stroke-width="1.3" stroke-dasharray="4 3"/>` : ''}
    ${cv ? `<line x1="${X(0).toFixed(1)}" y1="${Y(0).toFixed(1)}" x2="${X(maxI).toFixed(1)}" y2="${Y(Math.min(maxU, cv.R0 * maxI)).toFixed(1)}" stroke="#6f7a88" stroke-width="1.1" stroke-dasharray="3 3"/><text x="${(X(maxI) - 4).toFixed(0)}" y="${(Y(Math.min(maxU, cv.R0 * maxI)) + 11).toFixed(0)}" font-size="8.5" fill="#8d99a7" text-anchor="end">冷态 10 Ω 参考线</text>` : ''}
    ${pts.map(r => `<circle cx="${X(r.I).toFixed(1)}" cy="${Y(r.U).toFixed(1)}" r="3.2" fill="#ffd166"/>`).join('')}
  </svg>`;
}

function dtExport() {
  if (!DT.rows.length) { toast('还没有数据可导出'); return; }
  const csv = '序号,U/V,I/A,P/W,R=U/I\n' + DT.rows.map((r, i) => `${i + 1},${r.U.toFixed(3)},${r.I.toFixed(4)},${(r.P == null ? r.U * r.I : r.P).toFixed(3)},${(r.U / r.I).toFixed(2)}`).join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '实验数据.csv';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('数据已导出为 CSV');
}

/* 导出当前电路图为 PNG（把页面样式内联进 SVG 快照） */
function phyExportPng() {
  try {
    const svg = $('#phy-svg');
    const vb = svg.viewBox.baseVal;
    if (!vb.width || !vb.height) { toast('画布还没准备好'); return; }
    const W = 1500, H = Math.round(W * vb.height / vb.width);
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', W);
    clone.setAttribute('height', H);
    const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    styleEl.textContent = Array.prototype.map.call(document.querySelectorAll('style'), s => s.textContent).join('\n');
    clone.insertBefore(styleEl, clone.firstChild);
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('x', vb.x); bg.setAttribute('y', vb.y);
    bg.setAttribute('width', vb.width); bg.setAttribute('height', vb.height);
    bg.setAttribute('fill', '#11151a');
    clone.insertBefore(bg, styleEl.nextSibling);
    const xml = new XMLSerializer().serializeToString(clone);
    const blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>' + xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#11151a';
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(img, 0, 0, W, H);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.download = 'NB物理' + (P.mode === 'sym' ? '电路图' : '实物图') + '.png';
      a.href = cv.toDataURL('image/png');
      a.click();
      toast('已导出 PNG 图片');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('导出失败，可直接截图保存'); };
    img.src = url;
  } catch (e) { toast('导出失败：' + e.message); }
}

export { dtChart, dtExport, dtRecord, dtRender, fitCurve, fitEMF, fitLine, fitR, phyExportPng };