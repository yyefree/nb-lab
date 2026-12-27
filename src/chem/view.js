/* chem/view.js — 化学画布渲染、属性卡、记录与温度曲线 */
import { PROD, SP } from '../domain/chemdata.js';
import { C, addItem, addReagent, balanceReading, benchMass, buretteDrop, buretteFill, buretteRead, doFilter, electrodesOf, electrolyze, electrolyzeStop, flaskConc, flaskEye, flaskFill, flaskShake, galvanicSetup, galvanicStop, galvanize, ionReport, pipDeliver, pipFill, platesOf, drawLower, drip, dropAll, igniteAir, has, layerSummary, liquidStyle, omegaOf, phOf, phPaper, pourUpper, powerOn, react, satInfo, settleLayers, shakeExtract, stir, suck, waterEly, waterElyStop, waterGasTest } from './engine.js';
import { LAMP, RIG, VESSELS, geomOf, liquidGeom, nameOf } from './geom.js';
import { refreshPickUI } from './library.js';
import { bindPorts } from '../core/ports.js';
import { clamp, num, toast } from '../core/util.js';
import { $, $$ } from '../core/util.js';

/* ===================== 化学：渲染 ===================== */
const GLASS_DEFS = `
<defs>
  <linearGradient id="gGlass" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#cfe6ff" stop-opacity=".24"/>
    <stop offset=".3" stop-color="#ffffff" stop-opacity=".1"/>
    <stop offset=".62" stop-color="#eaf6ff" stop-opacity=".17"/>
    <stop offset="1" stop-color="#9fc0dd" stop-opacity=".2"/>
  </linearGradient>
  <linearGradient id="gFlame" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0" stop-color="#ff8b1f"/>
    <stop offset=".45" stop-color="#ffb43c"/>
    <stop offset="1" stop-color="#ffe9a3"/>
  </linearGradient>
  <linearGradient id="gMetal" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#e8eef5"/>
    <stop offset="1" stop-color="#b9c9d9"/>
  </linearGradient>
  <linearGradient id="gZinc" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#aeb9c4"/>
    <stop offset=".35" stop-color="#dfe7ee"/>
    <stop offset=".7" stop-color="#b6c1cc"/>
    <stop offset="1" stop-color="#96a2ae"/>
  </linearGradient>
  <linearGradient id="gCopper" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#9e4f2c"/>
    <stop offset=".35" stop-color="#d98c5c"/>
    <stop offset=".7" stop-color="#b96540"/>
    <stop offset="1" stop-color="#8d4326"/>
  </linearGradient>
  <radialGradient id="gGlow">
    <stop offset="0" stop-color="#ffc357" stop-opacity=".55"/>
    <stop offset="1" stop-color="#ffc357" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="gBurn">
    <stop offset="0" stop-color="#ffffff" stop-opacity=".95"/>
    <stop offset=".35" stop-color="#ffe9a3" stop-opacity=".8"/>
    <stop offset=".72" stop-color="#ffab3c" stop-opacity=".42"/>
    <stop offset="1" stop-color="#ff7a18" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="gBurnBlue">
    <stop offset="0" stop-color="#ffffff" stop-opacity=".9"/>
    <stop offset=".38" stop-color="#cfe9ff" stop-opacity=".72"/>
    <stop offset=".74" stop-color="#7fbcff" stop-opacity=".36"/>
    <stop offset="1" stop-color="#4f9bff" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="gBurnViolet">
    <stop offset="0" stop-color="#f4eaff" stop-opacity=".92"/>
    <stop offset=".38" stop-color="#c9a8ff" stop-opacity=".74"/>
    <stop offset=".74" stop-color="#8a5cf0" stop-opacity=".38"/>
    <stop offset="1" stop-color="#5b28c9" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="gBurnSpark">
    <stop offset="0" stop-color="#fff6d8" stop-opacity=".9"/>
    <stop offset=".34" stop-color="#ffcf6a" stop-opacity=".72"/>
    <stop offset=".7" stop-color="#ff8a24" stop-opacity=".4"/>
    <stop offset="1" stop-color="#d9410a" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="gLiqShade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff" stop-opacity=".38"/>
    <stop offset=".28" stop-color="#ffffff" stop-opacity="0"/>
    <stop offset="1" stop-color="#0b2b45" stop-opacity=".16"/>
  </linearGradient>
  <!-- 液体底部的加深层：让浅色溶液也能看出体积，不再"看不见" -->
  <linearGradient id="gLiqBot" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff" stop-opacity="0"/>
    <stop offset=".55" stop-color="#7fb6d8" stop-opacity=".14"/>
    <stop offset="1" stop-color="#245a7d" stop-opacity=".42"/>
  </linearGradient>
</defs>`;

function solidIcon(kind, G, i) {
  const cx = G.w / 2, by = G.baseY - 6;
  const dx = (i % 3 - 1) * 12, dy = (i % 2) * 5;
  const x = cx + dx, y = by - dy;
  switch (kind) {
    case 'zn': return `<g><circle cx="${x - 5}" cy="${y}" r="4" fill="#c3ccd6" stroke="#93a1ae" stroke-width=".7"/><circle cx="${x + 4}" cy="${y - 3}" r="3.4" fill="#cfd7e0" stroke="#93a1ae" stroke-width=".7"/></g>`;
    case 'fe': return `<g transform="translate(${x},${y - 10}) rotate(16)"><rect x="-2.6" y="-17" width="5.2" height="32" rx="2" fill="#8c96a1" stroke="#616b76" stroke-width=".6"/><circle cx="0" cy="-18" r="3.8" fill="#9aa5b0" stroke="#616b76" stroke-width=".6"/></g>`;
    case 'caco3': return `<g><path d="M${x - 9},${y} l4,-7 l7,-1 l5,5 l-3,6 l-8,1 z" fill="#f4f8fc" stroke="#b9c6d4" stroke-width=".8"/><path d="M${x + 4},${y + 3} l5,-5 l6,4 l-2,6 l-7,1 z" fill="#eef4fa" stroke="#b9c6d4" stroke-width=".8"/></g>`;
    case 'cuo': case 'mno2': return `<g fill="${kind === 'cuo' ? '#2b2f34' : '#3b3f45'}">${[[-8, 0], [-3, -3], [2, 1], [7, -2], [5, 3], [-5, 3]].map(p => `<circle cx="${x + p[0]}" cy="${y + p[1]}" r="2.3"/>`).join('')}</g>`;
    case 'cu': return `<g><path d="M${x - 10},${y - 2} l16,-5 l6,4 l-16,5 z" fill="#c8773f" stroke="#9a5628" stroke-width=".7"/></g>`;
    case 'sand': return `<g fill="#cbb894" stroke="#a89373" stroke-width=".6">${[[-8, 1], [-2, -2], [4, 0], [8, -2], [5, 3], [-4, 3]].map(p => `<circle cx="${x + p[0]}" cy="${y + p[1]}" r="2"/>`).join('')}</g>`;
    case 'nacl': return `<g fill="#ffffff" stroke="#8fa6bd" stroke-width="1">${[[-7, 0], [0, -2], [7, 0], [3, 3], [-3, 3]].map(p => `<rect x="${x + p[0] - 2.8}" y="${y + p[1] - 2.8}" width="5.6" height="5.6" rx=".9"/>`).join('')}</g>`;
    default: return `<g fill="#e9eff6" stroke="#c3cedb" stroke-width=".7">${[[-6, 0], [0, -2], [6, 0], [3, 3], [-3, 3]].map(p => `<circle cx="${x + p[0]}" cy="${y + p[1]}" r="2.4"/>`).join('')}</g>`;
  }
}

/* ============ 容器内物料：沉积层与物件（v5.65 精细绘制） ============ */
/* 一个扁圆丘的路径：药品堆在容器底部，量越多越高、越宽 */
function moundPath(cx, y, hw, h) {
  const w = hw;
  return `M${(cx - w).toFixed(1)},${y.toFixed(1)}
    C${(cx - w * .74).toFixed(1)},${(y - h * .62).toFixed(1)} ${(cx - w * .38).toFixed(1)},${(y - h).toFixed(1)} ${cx.toFixed(1)},${(y - h).toFixed(1)}
    C${(cx + w * .38).toFixed(1)},${(y - h).toFixed(1)} ${(cx + w * .74).toFixed(1)},${(y - h * .62).toFixed(1)} ${(cx + w).toFixed(1)},${y.toFixed(1)} Z`;
}
/* 丘上的颗粒：固定伪随机，保证每次渲染位置一致（不影响判定，只是外观） */
function grainDots(cx, y, hw, h, col, n, r0) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = ((i * 37 + 11) % 100) / 100;
    const v = ((i * 61 + 7) % 100) / 100;
    const px = cx + (u - .5) * hw * 1.72;
    const k = 1 - Math.abs(px - cx) / Math.max(1, hw);
    const py = y - 0.5 - h * Math.max(.12, k) * (0.35 + v * 0.6);
    const r = (r0 || 0.95) + ((i * 13) % 3) * 0.38;
    s += `<circle cx="${px.toFixed(1)}" cy="${Math.min(y - 0.4, py).toFixed(1)}" r="${r.toFixed(1)}" fill="${col}"/>`;
  }
  return s;
}
/* 铁钉：钉子有钉帽、钉身、钉尖；frac 是已经锈蚀的比例，锈斑按比例爬满钉身 */
function nailSVG(cx, baseY, mass, frac, coat) {
  const h = clamp(22 + mass * 2.6, 22, 34);
  let g = `<g transform="translate(${cx.toFixed(1)},${baseY.toFixed(1)}) rotate(-6)">
    <path d="M-2.1,${(4 - h).toFixed(1)} V-4.5 L0,0 L2.1,-4.5 V${(4 - h).toFixed(1)} Z" fill="url(#gMetal)" stroke="#5b6672" stroke-width=".7" stroke-linejoin="round"/>
    <ellipse cx="0" cy="${(4 - h).toFixed(1)}" rx="4.3" ry="1.8" fill="#e3eaf1" stroke="#5b6672" stroke-width=".7"/>
    <rect x="-1.7" y="${(4 - h).toFixed(1)}" width="1" height="${(h - 9).toFixed(1)}" fill="#ffffff" opacity=".5"/>`;
  if (frac > 0.02) {
    const n = clamp(Math.round(frac * 7), 1, 7);
    for (let i = 0; i < n; i++) {
      const yy = -(5 + (h - 11) * (((i * 41 + 13) % 100) / 100));
      const side = (i % 2 ? 0.85 : -0.9) * (0.7 + ((i * 29) % 10) / 20);
      g += `<ellipse cx="${side.toFixed(1)}" cy="${yy.toFixed(1)}" rx="${(1.05 + (i % 3) * .32).toFixed(1)}"
        ry="${(0.85 + (i % 2) * .38).toFixed(1)}" fill="#a4532a" opacity=".92"/>`;
    }
    /* 锈蚀到一半以上：钉帽也发红 */
    if (frac > 0.4) g += `<ellipse cx="0" cy="${(4 - h).toFixed(1)}" rx="3.6" ry="1.4" fill="#a4532a" opacity=".8"/>`;
  }
  /* 置换出来的铜覆盖在钉身上（Fe + CuSO₄ → Cu） */
  if (coat) {
    for (let i = 0; i < 5; i++) {
      const yy = -(6 + (h - 13) * (((i * 53 + 17) % 100) / 100));
      const side = (i % 2 ? 0.8 : -0.85) * (0.75 + ((i * 19) % 10) / 22);
      g += `<ellipse cx="${side.toFixed(1)}" cy="${yy.toFixed(1)}" rx="${(1.2 + (i % 3) * .3).toFixed(1)}"
        ry="${(1 + (i % 2) * .35).toFixed(1)}" fill="${coat}" opacity=".88"/>`;
    }
  }
  return g + '</g>';
}
/* 铁锈粉末：红褐色细屑堆在钉下，并溅几粒在器壁上 */
function rustDust(cx, y, hw, m, wallX) {
  const h = clamp(1.2 + m * 2.2, 1.2, 7);
  let s = `<path d="${moundPath(cx, y, hw * .92, h)}" fill="#a4532a" opacity=".78"/>`;
  s += grainDots(cx, y, hw * .92, h, '#8a3f21', 6, 0.7);
  if (wallX !== undefined) {
    s += `<circle cx="${(wallX + 1.2).toFixed(1)}" cy="${(y - h - 5).toFixed(1)}" r="1" fill="#a4532a" opacity=".7"/>
      <circle cx="${(wallX + 1.9).toFixed(1)}" cy="${(y - h - 11).toFixed(1)}" r=".8" fill="#a4532a" opacity=".55"/>`;
  }
  return s;
}
/* 容器底部所有物料：沉淀丘 + 固体（铁钉 / 粒堆） */
function depositSVG(v, G, lg) {
  const pk = Object.keys(v.precip || {}).filter(k => v.precip[k] > 0.12);
  const sk = Object.keys(v.solids || {}).filter(k => v.solids[k] > 0.02);
  if (!pk.length && !sk.length) return '';
  const f = liquidGeom(v.kind, G.baseY - 6);
  const cx = (f.x1 + f.x2) / 2;
  const hw = Math.max(5, (f.x2 - f.x1) / 2 - 1.5);
  const y = G.baseY - 5;
  let out = '';
  /* 沉淀：贴底一层，越厚越高的颜色丘 */
  pk.forEach((k, i) => {
    const m = v.precip[k];
    const col = (PROD[k] && PROD[k].c) || '#dfe7ef';
    const h = clamp(1.7 + m * 1.4, 1.7, 9 - i * 1.2);
    out += `<path d="${moundPath(cx, y - i * 0.9, hw, h)}" fill="${col}" opacity=".93"/>`;
    out += grainDots(cx, y - i * 0.9, hw, h, col, 8, 0.85);
  });
  /* 铁钉 / 铁锈 */
  const feM = v.solids.fe || 0, rustM = v.solids.fe2o3 || 0;
  if (feM > 0.02 || rustM > 0.02) {
    const frac = rustM / Math.max(0.001, feM + rustM);
    if (feM > 0.02) out += nailSVG(cx, y - (pk.length ? 1.2 : 0), feM, frac, (v.precip.cu || 0) > 0.03 ? '#c8773f' : null);
    if (rustM > 0.05) out += rustDust(cx, y + 0.4, hw, rustM, f.x1);
  }
  /* 其余固体：按质量堆成粒丘（颜色取药剂本色） */
  const rest = sk.filter(k => k !== 'fe' && k !== 'fe2o3');
  const total = rest.reduce((a, k) => a + v.solids[k], 0);
  if (total > 0.02) {
    const h = clamp(2.4 + Math.sqrt(total) * 3.4, 2.2, 16);
    rest.forEach((k, i) => {
      const col = (SP[k] && SP[k].c) || '#e9eff6';
      const dotCol = (SP[k] && SP[k].hi) || col;   /* 深色固体（如铁粉）用更亮的颗粒点勾出轮廓 */
      const w = hw * (rest.length > 1 ? 0.72 : 1);
      const ccx = rest.length > 1 ? cx + (i - (rest.length - 1) / 2) * hw * 0.62 : cx;
      out += `<path d="${moundPath(ccx, y - i * 0.6, w, Math.max(1.2, h - i * 0.8))}"
        fill="${col}" stroke="#b9c6d4" stroke-width=".5" opacity=".95"/>`;
      out += grainDots(ccx, y - i * 0.6, w, Math.max(1.2, h - i * 0.8), dotCol, clamp(Math.round(v.solids[k] * 4), 3, 12), 0.9);
    });
  }
  return out;
}

/* 量筒读数：视线决定读到的数值——平视准、仰视偏小、俯视偏大（一格 2 mL，取 ±2.5 mL） */
const EYE_NAME = { level: '平视', up: '仰视', down: '俯视' };
function cylRead(v) {
  const real = +(v.vol || 0).toFixed(1);
  const eye = v.eye || 'level';
  const err = eye === 'up' ? -2.5 : eye === 'down' ? 2.5 : 0;
  const g = VESSELS.cylinder;
  return { real, eye, eyeName: EYE_NAME[eye], read: +clamp(real + err, 0, g.cap).toFixed(1), err };
}

/* 分液漏斗的多层液体：除以液体总量，按密度从下往上叠着色带，用瓶体内壁做剪裁 */
function fsepLiquidSVG(v, G) {
  const ls = (v.layers || []).filter(l => l.vol > 0.2);
  if (!ls.length) return '';
  const per = G.levelH / G.cap;
  let y = 104;   /* 液体存在梨形瓶体里，从瓶体底部（y=104）往上叠 */
  const bands = ls.map(l => {
    const h = Math.max(1.2, l.vol * per);
    const col = l.tint || (SP[l.id] && SP[l.id].c) || '#cbe6f7';
    const r = `<rect x="0" y="${(y - h).toFixed(1)}" width="${G.w}" height="${h.toFixed(1)}" fill="${col}" opacity=".85"/>`;
    y -= h;
    return r;
  }).join('');
  const mix = (ls.length > 1 && !v.settled)
    ? `<rect x="0" y="${(104 - v.vol * per).toFixed(1)}" width="${G.w}" height="${(v.vol * per).toFixed(1)}" fill="#b9a37e" opacity=".28"/>`
    : '';
  return `<clipPath id="fsclip${v.id}"><path d="${G.inner}"/></clipPath>
    <g clip-path="url(#fsclip${v.id})">${bands}${mix}</g>`;
}

function cflaskLiquidSVG(v, G) {
  if (v.vol < 0.15) return '';
  const st = liquidStyle(v) || {};
  const t = clamp(G.baseY - G.levelH * (v.vol / G.cap), 12, 150);
  const hgt = G.baseY - t + 2;
  return `<clipPath id="cfclip${v.id}"><path d="${G.inner}"/></clipPath>
    <g clip-path="url(#cfclip${v.id})">
      <rect x="0" y="${t.toFixed(1)}" width="${G.w}" height="${hgt.toFixed(1)}" fill="${st.fill || '#cbe6f7'}" opacity="${st.alpha || .8}"/>
      <rect x="0" y="${t.toFixed(1)}" width="${G.w}" height="${hgt.toFixed(1)}" fill="url(#gLiqShade)"/>
    </g>`;
}

/* 电解器（U 形管）：两腿分别按气柱高度压低水面，气柱里标 H₂ / O₂ 与已收体积；
   腿口画尖嘴 + 旋塞，放电（通电）时两腿各有气泡上浮 */
function uwatSVG(v, G) {
  const w = v.wely || { t: 0, h2: 0, o2: 0 };
  const ratio = clamp((v.vol || 0) / G.cap, 0, 1);
  const base = 14 + (1 - ratio) * 104;              /* 没有气体时的水面 */
  const ga = Math.min(112, w.h2 * 2.2), gb = Math.min(112, w.o2 * 2.2);
  const La = clamp(base + ga, 10, 126), Lb = clamp(base + gb, 10, 126);
  const hasWater = (v.vol || 0) > 0.4;
  if (!hasWater && w.h2 < 0.1 && w.o2 < 0.1) return '';
  const st = liquidStyle(v) || {};
  const fill = st.fill || '#b9e0f7';
  const alpha = Math.max(0.6, Math.min(0.86, st.alpha || 0.7));
  const water = hasWater
    ? `<path d="M8,${La.toFixed(1)} V130 H104 V${Lb.toFixed(1)} H76 V106 H36 V${La.toFixed(1)} Z" fill="${fill}" opacity="${alpha}"/>
       <path d="M8,${La.toFixed(1)} V130 H104 V${Lb.toFixed(1)} H76 V106 H36 V${La.toFixed(1)} Z" fill="url(#gLiqShade)"/>
       <line x1="9" y1="${La.toFixed(1)}" x2="35" y2="${La.toFixed(1)}" stroke="#ffffff" stroke-width="1.6" opacity=".85"/>
       <line x1="77" y1="${Lb.toFixed(1)}" x2="103" y2="${Lb.toFixed(1)}" stroke="#ffffff" stroke-width="1.6" opacity=".85"/>`
    : '';
  /* 刻度：两腿各每 10 份一条短刻线（40 份满） */
  const ticks = [0, 10, 20, 30, 40].map(k => {
    const y = 130 - k * 2.8;
    return `<line x1="8" y1="${y.toFixed(1)}" x2="15" y2="${y.toFixed(1)}" stroke="#a9c1d6" stroke-width=".8" opacity=".75"/>
      <line x1="97" y1="${y.toFixed(1)}" x2="104" y2="${y.toFixed(1)}" stroke="#a9c1d6" stroke-width=".8" opacity=".75"/>`;
  }).join('');
  const gasBox = (x1, x2, top, bot, label, amt, tint) => {
    if (bot - top < 1.2 || !(parseFloat(amt) > 0.05)) return '';
    const cx = (x1 + x2) / 2, mid = (top + bot) / 2;
    return `<rect x="${x1}" y="${top.toFixed(1)}" width="${x2 - x1}" height="${(bot - top).toFixed(1)}" fill="${tint}" opacity=".72"/>
      <line x1="${x1}" y1="${bot.toFixed(1)}" x2="${x2}" y2="${bot.toFixed(1)}" stroke="#ffffff" stroke-width="1.4" opacity=".8"/>
      ${bot - top > 16 ? `<text x="${cx}" y="${(mid - 2).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#2f6b93">${label}</text>
      <text x="${cx}" y="${(mid + 8).toFixed(1)}" text-anchor="middle" font-size="6.6" fill="#4a7d9e">${amt}</text>` : ''}`;
  };
  const gasMask = (x1, x2, bot) => (bot - 10 < 1.2 ? '' : `<rect x="${x1}" y="10" width="${x2 - x1}" height="${(bot - 10).toFixed(1)}" fill="url(#gGlass)" opacity=".28"/>`);
  /* 尖嘴 + 旋塞：两腿口各一个，出口朝上 */
  const tip = (cx, on) => `<g>
    <path d="M${cx - 5},6 L${cx + 5},6 L${cx + 2},-2 L${cx - 2},-2 Z" fill="#e6f1fb" stroke="#9fb5cb" stroke-width="1.1"/>
    <rect x="${cx - 7}" y="${on ? 4 : 3}" width="14" height="4" rx="1.6" fill="#c9a97e" stroke="#a8875c" stroke-width=".7"/>
  </g>`;
  /* 通电时两腿气泡上浮 */
  const bubs = v.wElyOn ? [0, 1, 2, 3].map(i => `<circle class="bub" cx="${16 + i * 5.2}" cy="${(La - 6 - i * 3).toFixed(1)}" r="${(1.5 + (i % 2) * .6).toFixed(1)}" fill="#ffffff" opacity="0" style="animation-delay:${(-i * .27).toFixed(2)}s"/>`).join('')
    + [0, 1, 2, 3].map(i => `<circle class="bub" cx="${84 + i * 5.2}" cy="${(Lb - 6 - i * 3).toFixed(1)}" r="${(1.5 + (i % 2) * .6).toFixed(1)}" fill="#ffffff" opacity="0" style="animation-delay:${(-i * .27 - .13).toFixed(2)}s"/>`).join('') : '';
  const tag = (cx, label, amt, col) => (amt > 0.05
    ? `<text x="${cx}" y="-24" text-anchor="middle" font-size="7.2" font-weight="700" fill="${col}">${label}</text>
       <text x="${cx}" y="-15" text-anchor="middle" font-size="6.4" fill="#8fb4d2">${amt.toFixed(1)} 份</text>`
    : '');
  return `<g>
    ${water}
    ${gasMask(8, 36, La)}${gasMask(76, 104, Lb)}
    ${ticks}
    ${tip(22, v.wElyOn)}${tip(90, v.wElyOn)}
    ${tag(22, 'H₂（阴极 −）', w.h2, '#5aa9d8')}${tag(90, 'O₂（阳极 ＋）', w.o2, '#e08b78')}
    ${bubs}
  </g>`;
}

function vesselSVG(v) {
  const G = VESSELS[v.kind];
  const st = liquidStyle(v);
  const lh = G.levelH * clamp(v.vol / G.cap, 0, 1);
  const topY = G.baseY - lh;
  const lg = lh > 0.8 ? liquidGeom(v.kind, topY) : null;
  const preKeys = Object.keys(v.precip).filter(k => v.precip[k] > 0.05);
  const solidKeys = Object.keys(v.solids).filter(k => v.solids[k] > 0.02);
  const boily = v.boiling || v.gas;
  /* 正放的集气瓶：导管要伸到瓶底（向上排空气法），瓶口可盖玻璃片 */
  const hoseIn = v.kind === 'gasjar' && !v.inverted
    && C.items.some(h => h.kind === 'hose' && (h.a === v.id || h.b === v.id));
  /* 燃烧的颜色按物质区分：Mg 耀眼白光、S 蓝紫、H₂ 淡蓝、Fe 火星橙红，其余暖白 */
  const burnTint = v.burnTint === 'violet' ? 'gBurnViolet'
    : v.burnTint === 'blue' ? 'gBurnBlue'
    : v.burnTint === 'spark' ? 'gBurnSpark' : 'gBurn';
  const bubbles = Array.from({ length: 9 }, (_, i) => {
    const bx = lg ? (lg.x1 + (lg.x2 - lg.x1) * (0.2 + 0.6 * ((i * 37) % 10) / 10)) : G.w / 2;
    const byy = lg ? topY + (G.baseY - topY) * (0.35 + 0.6 * ((i * 53) % 10) / 10) : G.baseY - 12;
    return `<circle class="bub" cx="${bx.toFixed(1)}" cy="${byy.toFixed(1)}" r="${(1.7 + (i % 3) * 0.6).toFixed(1)}" fill="#ffffff" opacity="0" style="animation-delay:${(-i * 0.21).toFixed(2)}s"/>`;
  }).join('');

  let deco = '';
  if (v.kind === 'beaker') {
    deco = [0.3, 0.55, 0.8].map(r => {
      const yy = (G.baseY - 6 - r * G.levelH).toFixed(0);
      return `<line x1="${G.w - 26}" y1="${yy}" x2="${G.w - 12}" y2="${yy}" stroke="#c3d3e2" stroke-width="1.1" opacity=".8"/>
        <text x="${G.w - 30}" y="${+yy + 3}" font-size="7" fill="#b3c3d3" text-anchor="end">${Math.round(r * G.cap)}</text>`;
    }).join('');
  }
  if (v.kind === 'flask') deco = `<rect x="42" y="16" width="26" height="4" rx="2" fill="#cfe0ef" opacity=".75"/>`;
  if (v.kind === 'gasjar') deco = `<path d="M24,16 H48" stroke="#cfe0ef" stroke-width="2.4" opacity=".7"/>`;
  if (v.kind === 'cylinder') {
    /* 量筒：每 2 mL 一条细刻度、10 mL 中刻度、20 mL 长刻度带数字；再画视线与读数 */
    const ticks = [];
    for (let m = 0; m <= 100; m += 2) {
      const yy = G.baseY - G.levelH * m / G.cap;
      const big = m % 20 === 0, mid = m % 10 === 0;
      const x1 = 31, x2 = big ? 21 : (mid ? 25 : 28);
      ticks.push(`<line x1="${x1}" y1="${yy.toFixed(1)}" x2="${x2}" y2="${yy.toFixed(1)}" stroke="#a9c1d6" stroke-width="${big ? 1.1 : 0.8}" opacity=".9"/>`);
      if (big) ticks.push(`<text x="33.5" y="${(yy + 3).toFixed(1)}" font-size="6.6" fill="#a9c1d6">${m}</text>`);
    }
    const rd = cylRead(v);
    const ly = topY;
    const eyeY = rd.eye === 'up' ? ly + 18 : (rd.eye === 'down' ? ly - 18 : ly);
    deco = ticks.join('') + `
      <text x="${(G.w / 2).toFixed(1)}" y="2.5" font-size="6" fill="#9fb5cb" text-anchor="middle">100 mL</text>
      <line x1="-18" y1="${eyeY.toFixed(1)}" x2="13" y2="${ly.toFixed(1)}" stroke="#7fd4ff" stroke-width="1.1"
        stroke-dasharray="4 3" opacity="${rd.eye === 'level' ? '.55' : '.95'}"/>
      <circle cx="-21" cy="${eyeY.toFixed(1)}" r="3.2" fill="#dff2ff" stroke="#7fd4ff" stroke-width="1"/>
      <text x="36" y="${(ly + 3).toFixed(1)}" font-size="7.4" fill="#8fe0ff" font-weight="700">${rd.read}</text>`;
  }
  if (v.kind === 'distflask') {
    /* 侧支管：从颈部斜向右上，接冷凝管 */
    deco = `<path d="M64,34 h12 l14,-9" stroke="#cfe0ef" stroke-width="6" stroke-linecap="round" fill="none" opacity=".95"/>
      <path d="M64,34 h12 l14,-9" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".5"/>`;
  }
  if (v.kind === 'fsep') {
    /* 分液漏斗：上口塞 + 梨形瓶体 + 下端旋塞；两层液体从下往上叠，按各自颜色填充 */
    const cx = 33;
    deco = `<circle cx="${cx}" cy="118" r="7" fill="#e6f1fb" opacity=".85" stroke="#9fb5cb" stroke-width="1.2"/>`;
    deco += v.cockOpen
      ? `<path d="M${cx},111 V125" stroke="#9fb5cb" stroke-width="3" stroke-linecap="round"/><path d="M${cx - 9},118 H${cx + 9}" stroke="#9fb5cb" stroke-width="1.4"/>`
      : `<path d="M${cx - 8},118 H${cx + 8}" stroke="#9fb5cb" stroke-width="3" stroke-linecap="round"/>`;
    if (v.stoppered) deco += `<rect x="23" y="-3" width="20" height="10" rx="2.5" fill="#c9a97e" opacity=".95" stroke="#a8875c" stroke-width="1"/>`;
    if (v.shaken && v.shakenT > 0) deco += `<text x="${cx}" y="-14" font-size="7" fill="#8fb4d2" text-anchor="middle">振荡中…</text>`;
  }
  if (v.kind === 'burette') {
    /* 滴定管：0 刻度在最上，往下每 5 mL 一条刻度、10 mL 带数字；右侧浮出当前读数 */
    const ticks = [];
    for (let m = 0; m <= 50; m += 5) {
      const yy = 40 + m * 3;
      const big = m % 10 === 0;
      ticks.push(`<line x1="19" y1="${yy}" x2="${big ? 27 : 23}" y2="${yy}" stroke="#a9c1d6" stroke-width="${big ? 1 : 0.7}" opacity=".9"/>`);
      if (big) ticks.push(`<text x="28.6" y="${yy + 2.6}" font-size="5.6" fill="#a9c1d6">${m}</text>`);
    }
    deco = ticks.join('') + `
      <text x="15" y="4" font-size="6" fill="#9fb5cb" text-anchor="middle">0 在上</text>
      <circle cx="15" cy="192" r="5.4" fill="#e6f1fb" opacity=".92" stroke="#9fb5cb" stroke-width="1.1"/>
      ${v.cocked
        ? `<path d="M15,187 V197" stroke="#9fb5cb" stroke-width="2.6" stroke-linecap="round"/>`
        : `<path d="M9,192 H21" stroke="#9fb5cb" stroke-width="2.6" stroke-linecap="round"/>`}
      ${v.vol > 0.05
        ? `<rect x="3" y="${(40 + (50 - v.vol) * 3 - 10).toFixed(1)}" width="24" height="8.4" rx="2" fill="#0b2231" opacity=".82"/>
      <text x="15" y="${(40 + (50 - v.vol) * 3 - 3.6).toFixed(1)}" font-size="6.8" fill="#8fe0ff" font-weight="700" text-anchor="middle">${(50 - v.vol).toFixed(2)}</text>`
        : ''}`;
  }
  if (v.kind === 'cflask') {
    /* 容量瓶：瓶颈上唯一一条 100 mL 刻度线 + 液面读数 + 定容视线（仰视/俯视） */
    const conc = flaskConc(v);
    const ly = clamp(G.baseY - G.levelH * (v.vol / G.cap), 12, 150);
    const eyeY = v.eye === 'up' ? ly + 16 : (v.eye === 'down' ? ly - 16 : ly);
    deco = `<line x1="26" y1="32" x2="56" y2="32" stroke="#ff8a8a" stroke-width="1.5" opacity=".95"/>
      <text x="59" y="34" font-size="6.2" fill="#e58c8c">100 mL</text>
      <text x="${(G.w / 2).toFixed(1)}" y="5" font-size="6" fill="#9fb5cb" text-anchor="middle">容量瓶</text>
      <line x1="-16" y1="${eyeY.toFixed(1)}" x2="10" y2="${ly.toFixed(1)}" stroke="#7fd4ff" stroke-width="1"
        stroke-dasharray="4 3" opacity="${v.eye && v.eye !== 'level' ? '.95' : '.5'}"/>
      <circle cx="-19" cy="${eyeY.toFixed(1)}" r="3" fill="#dff2ff" stroke="#7fd4ff" stroke-width="1"/>
      ${v.over ? `<text x="${(G.w / 2).toFixed(1)}" y="-6" font-size="6.4" fill="#ff9d9d" text-anchor="middle">液面高于刻度</text>` : ''}
      ${v.mixed ? `<text x="${(G.w / 2).toFixed(1)}" y="-6" font-size="6.4" fill="#8fe0ff" text-anchor="middle">已摇匀 c = ${conc.c.toFixed(3)} mol/L</text>` : ''}`;
  }
  if (v.kind === 'funnel') {
    const cx = G.w / 2;
    deco = `<path d="M${cx},53 V${G.baseY}" stroke="#9fb5cb" stroke-width="6" stroke-linecap="round" fill="none" opacity=".9"/>
      <path d="M${cx},53 V${G.baseY}" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>`;
  }

  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}"
   transform="translate(${v.x},${v.y}) rotate(${v.rot || 0},${G.w / 2},${G.baseY})${v.inverted ? ` rotate(180,${G.w / 2},${G.h / 2})` : ''}">
  <rect class="sel-ring" x="-6" y="-6" width="${G.w + 12}" height="${G.h + 12}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <path d="${G.inner}" fill="url(#gGlass)"/>
  ${v.kind === 'funnel' && v.paper ? `<g>
    <path d="M14,16 L39,50 L64,16 Z" fill="#fbfdff" opacity=".96" stroke="#dbe6f0" stroke-width=".9"/>
    <path d="M39,19 V48" stroke="#cddbe8" stroke-width=".7" opacity=".9"/>
    ${Object.keys(v.residue || {}).length ? `<g>${[[-7, 0], [0, -2], [7, 1], [3, 3], [-3, 3]].map((p, i) => {
      const keys = Object.keys(v.residue);
      const col = i === 0 ? '#cbb894' : (i === 1 ? '#d9c8a6' : '#c3ae8b');
      return `<circle cx="${39 + p[0]}" cy="${42 + p[1]}" r="2.6" fill="${col}" stroke="#a89373" stroke-width=".5"/>`;
    }).join('')}</g>` : ''}
  </g>` : ''}
  ${v.kind === 'fsep' ? fsepLiquidSVG(v, G) : v.kind === 'cflask' ? cflaskLiquidSVG(v, G) : v.kind === 'uwater' ? uwatSVG(v, G) : `
    ${lg ? `
    <path class="liq" data-fill="${st.note || ''}" d="${lg.d}" fill="${st.fill}" opacity="${st.alpha}"/>
    <path d="${lg.d}" fill="url(#gLiqBot)" opacity=".85"/>
    <path d="${lg.d}" fill="url(#gLiqShade)" opacity=".7"/>
    <path d="M${(lg.x1 + 1).toFixed(1)},${topY.toFixed(1)} Q${(G.w / 2).toFixed(1)},${(topY + 1.9).toFixed(1)} ${(lg.x2 - 1).toFixed(1)},${topY.toFixed(1)}"
      fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".8" stroke-linecap="round"/>
    <rect x="${(lg.x1 + 1.4).toFixed(1)}" y="${(topY + 2).toFixed(1)}" width="1.5"
      height="${Math.max(0, G.baseY - topY - 8).toFixed(1)}" rx=".75" fill="#ffffff" opacity=".32"/>
    ` : ''}
    ${depositSVG(v, G, lg)}
  `}
  <g class="bubs" style="display:${boily ? 'block' : 'none'}">${bubbles}</g>
  ${hoseIn ? `<g>
    <path d="M${(G.w / 2).toFixed(1)},2 V${(G.baseY - 6).toFixed(1)}" stroke="#cfe0ef" stroke-width="5" stroke-linecap="round" opacity=".95"/>
    <path d="M${(G.w / 2).toFixed(1)},2 V${(G.baseY - 6).toFixed(1)}" stroke="#ffffff" stroke-width="1.2" opacity=".55"/>
  </g>` : ''}
  ${v.covered ? `<g>
    <rect x="${(G.w / 2 - 30).toFixed(1)}" y="-5" width="60" height="7" rx="2.5" fill="#dff0ff" opacity=".82"
      stroke="#bcd9f0" stroke-width="1"/>
    <rect x="${(G.w / 2 - 24).toFixed(1)}" y="-3.6" width="30" height="2" rx="1" fill="#ffffff" opacity=".6"/>
  </g>` : ''}
  ${v.burning ? `<g class="burn" transform="translate(0,-30)">
    <ellipse cx="${(G.w / 2).toFixed(1)}" cy="${(G.baseY - 10).toFixed(1)}" rx="${(G.w * 0.46).toFixed(1)}" ry="17" fill="url(#${burnTint})"/>
    <path class="bf bf1" d="M${(G.w / 2).toFixed(1)},${(G.baseY - 30).toFixed(1)} c5,8 7,13 0,19 c-7,-6 -5,-11 0,-19 z" fill="url(#${burnTint})"/>
    <path class="bf bf2" d="M${(G.w / 2 - 8).toFixed(1)},${(G.baseY - 23).toFixed(1)} c3.6,6 5,10 0,15 c-5,-4 -3.6,-9 0,-15 z" fill="url(#${burnTint})"/>
    <path class="bf bf3" d="M${(G.w / 2 + 8).toFixed(1)},${(G.baseY - 23).toFixed(1)} c3.6,6 5,10 0,15 c-5,-4 -3.6,-9 0,-15 z" fill="url(#${burnTint})"/>
  </g>` : ''}
  ${v.glowT > 0 ? `<g class="smglow">
    <ellipse cx="${(G.w / 2).toFixed(1)}" cy="${(G.baseY - 34).toFixed(1)}" rx="26" ry="20" fill="url(#gBurn)"/>
    <path class="bf bf1" d="M${(G.w / 2).toFixed(1)},${(G.baseY - 58).toFixed(1)} c6,9 8,15 0,21 c-8,-6 -6,-12 0,-21 z" fill="url(#gFlame)"/>
  </g>` : ''}
  <path class="glass-line" d="${G.outer}" fill="none" stroke="#9fb5cb" stroke-width="1.7"
    stroke-linejoin="round" stroke-linecap="round"/>
  ${v.kind === 'distflask'
    ? `<rect x="29" y="72" width="3" height="36" rx="1.5" fill="#ffffff" opacity=".38"/>`
    : `<rect x="${(G.w * 0.2).toFixed(1)}" y="8" width="3" height="${(G.baseY - 18).toFixed(0)}" rx="1.5" fill="#ffffff" opacity=".4"/>`}
  ${deco}
</g>`;
}

function lampSVG(v) {
  return `
<g class="item-g" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-6" y="-6" width="${LAMP.w + 12}" height="${LAMP.h + 12}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <ellipse cx="33" cy="16" rx="27" ry="27" fill="url(#gGlow)"/>
  <path class="flame" d="M33,1 C41,13 45,21 33,30 C21,21 25,13 33,1 Z" fill="url(#gFlame)"/>
  <path class="flame" d="M33,10 C37,16 39,21 33,27 C27,21 29,16 33,10 Z" fill="#fff4c8" opacity=".92" style="animation-delay:-.2s"/>
  <rect x="26" y="29" width="14" height="7" rx="2" fill="#b7c6d6" stroke="#93a7ba" stroke-width=".8"/>
  <path d="M16,36 h34 a4,4 0 0 1 4,4 v14 a6,6 0 0 1 -6,6 h-30 a6,6 0 0 1 -6,-6 v-14 a4,4 0 0 1 4,-4 z"
    fill="url(#gMetal)" stroke="#9db0c2" stroke-width="1.2"/>
  <path d="M13,46 h40" stroke="#ffffff" stroke-width="1.6" opacity=".5"/>
</g>`;
}

/* ---- 拼装件渲染：铁架台 / 导管 / 橡皮塞 ---- */
/* 石墨电极：深灰棒体 + 顶部接线柱；电解时下端附着一层红色铜 */
function electrodeSVG(v) {
  const G = RIG.electrode;
  const dep = Math.min(1, (v.cuDep || 0) / 12);
  return `<g class="item-g" data-id="${v.id}" transform="translate(${v.x},${v.y}) rotate(${v.rot || 0},${G.w / 2},${G.h / 2})">
    <rect x="6" y="0" width="6" height="14" rx="2" fill="#c9a227" stroke="#8a6f18" stroke-width=".8"/>
    <rect x="4" y="10" width="10" height="${G.h - 18}" rx="3" fill="#3b4149" stroke="#22262b" stroke-width="1.2"/>
    <rect x="5.5" y="18" width="3" height="${G.h - 30}" rx="1.5" fill="#4d545d" opacity=".8"/>
    ${dep > .02 ? `<rect x="4" y="${G.h - 46}" width="10" height="38" rx="3" fill="#c0562a" opacity="${(0.25 + 0.7 * dep).toFixed(2)}"/>` : ''}
    ${v.pole ? `<text x="9" y="32" text-anchor="middle" font-size="10" font-weight="700" fill="${v.pole === '-' ? '#8fd0ff' : '#ff9a8a'}">${v.pole}</text>` : `<text x="9" y="${G.h - 52}" text-anchor="middle" font-size="8" fill="#8f99a4">电极</text>`}
  </g>`;
}
/* 直流电源：面板 + ＋/− 接线柱 + 通断指示 */
function batterySVG(v) {
  const G = RIG.battery;
  const on = powerOn();
  return `<g class="item-g" data-id="${v.id}" transform="translate(${v.x},${v.y}) rotate(${v.rot || 0},${G.w / 2},${G.h / 2})">
    <rect x="4" y="6" width="${G.w - 8}" height="${G.h - 12}" rx="8" fill="#2c3a46" stroke="#5c6b7a" stroke-width="1.6"/>
    <rect x="12" y="14" width="${G.w - 24}" height="18" rx="4" fill="#16222c" stroke="#3d4f5e" stroke-width="1"/>
    <text x="${G.w / 2}" y="27" text-anchor="middle" font-size="10" fill="${on ? '#7ff0c0' : '#5b7684'}" font-family="monospace">${on ? 'DC 6.0 V' : 'DC ----'}</text>
    <circle cx="26" cy="${G.h - 16}" r="6.5" fill="#c0392b" stroke="#7d2016" stroke-width="1.2"/>
    <text x="26" y="${G.h - 12}" text-anchor="middle" font-size="9" fill="#fff">＋</text>
    <circle cx="${G.w - 26}" cy="${G.h - 16}" r="6.5" fill="#2b3b48" stroke="#16222c" stroke-width="1.2"/>
    <text x="${G.w - 26}" y="${G.h - 12}" text-anchor="middle" font-size="9" fill="#cfe0ec">−</text>
    <text x="${G.w / 2}" y="${G.h - 3}" text-anchor="middle" font-size="7.5" fill="#7c8b99">直流电源</text>
  </g>`;
}

/* 锌片：银灰色金属片，放电时不断溶解变薄（按 dissolved 收窄并出现锯齿蚀边） */
function znplateSVG(v) {
  const G = RIG.znplate;
  const eat = Math.min(1, (v.dissolved || 0) / 16);          /* 0→1 溶解程度 */
  const inset = 1 + 4.5 * eat;                                /* 两侧各蚀去一点 */
  const notch = eat > .35 ? `<path d="M${2 + inset},${G.h - 46} l3,-4 l-3,-4 l3,-4 l-3,-4 l3,-4" stroke="#8d98a4" stroke-width="1" fill="none" opacity=".9"/>` : '';
  return `<g class="item-g" data-id="${v.id}" transform="translate(${v.x},${v.y}) rotate(${v.rot || 0},${G.w / 2},${G.h / 2})">
    <rect x="5" y="0" width="4" height="10" rx="1.6" fill="#b9c4cf" stroke="#8d98a4" stroke-width=".7"/>
    <path d="M${inset},10 H${G.w - inset} V${G.h - 8} Q${G.w - inset},${G.h - 2} ${G.w / 2},${G.h - 2} Q${inset},${G.h - 2} ${inset},${G.h - 8} Z"
      fill="url(#gZinc)" stroke="#7f8b97" stroke-width="1"/>
    <path d="M${inset + 2},16 V${G.h - 16}" stroke="#eef3f8" stroke-width="1.4" opacity=".7"/>
    ${notch}
    <text x="${G.w / 2}" y="${G.h + 11}" text-anchor="middle" font-size="8" fill="#8f99a4">Zn</text>
  </g>`;
}
/* 铜片：紫红色金属片，正极上析出的铜让它表面越来越厚、颜色更深 */
function cuplateSVG(v) {
  const G = RIG.cuplate;
  const g = Math.min(1, (v.grown || 0) / 16);
  return `<g class="item-g" data-id="${v.id}" transform="translate(${v.x},${v.y}) rotate(${v.rot || 0},${G.w / 2},${G.h / 2})">
    <rect x="5" y="0" width="4" height="10" rx="1.6" fill="#b9c4cf" stroke="#8d98a4" stroke-width=".7"/>
    <rect x="1" y="10" width="${G.w - 2}" height="${G.h - 12}" rx="2" fill="url(#gCopper)" stroke="#8a4a26" stroke-width="1"/>
    <path d="M3,16 V${G.h - 8}" stroke="#e8a071" stroke-width="1.4" opacity=".75"/>
    ${g > .05 ? `<rect x="1" y="10" width="${G.w - 2}" height="${G.h - 12}" rx="2" fill="#a8422a" opacity="${(0.15 + 0.6 * g).toFixed(2)}"/>` : ''}
    <text x="${G.w / 2}" y="${G.h + 11}" text-anchor="middle" font-size="8" fill="#8f99a4">Cu</text>
  </g>`;
}
/* 盐桥：倒 U 形玻璃管，管内淡黄 KCl 溶液 + 两侧离子迁移箭头 */
function saltbridgeSVG(v) {
  const G = RIG.saltbridge;
  const on = !!v.live;
  return `<g class="item-g" data-id="${v.id}" transform="translate(${v.x},${v.y}) rotate(${v.rot || 0},${G.w / 2},${G.h / 2})">
    <path d="M8,${G.baseY} V20 A14,14 0 0 1 36,20 H${G.w - 36} A14,14 0 0 1 ${G.w - 8},20 V${G.baseY}"
      fill="none" stroke="#cfe0ef" stroke-width="11" stroke-linecap="round" opacity=".55"/>
    <path d="M8,${G.baseY} V20 A14,14 0 0 1 36,20 H${G.w - 36} A14,14 0 0 1 ${G.w - 8},20 V${G.baseY}"
      fill="none" stroke="#e8dfae" stroke-width="6.5" stroke-linecap="round"/>
    <path d="M8,${G.baseY} V20 A14,14 0 0 1 36,20 H${G.w - 36} A14,14 0 0 1 ${G.w - 8},20 V${G.baseY}"
      fill="none" stroke="#ffffff" stroke-width="1.4" opacity=".55"/>
    ${on ? `<text x="24" y="14" text-anchor="middle" font-size="7.5" fill="#c07f2a">Cl⁻←</text>
    <text x="${G.w - 24}" y="14" text-anchor="middle" font-size="7.5" fill="#c07f2a">→K⁺</text>` : ''}
    <text x="${G.w / 2}" y="${G.baseY + 12}" text-anchor="middle" font-size="8" fill="#8f99a4">盐桥（KCl）</text>
  </g>`;
}
/* 电流表：表盘 + 指针，指针偏向哪边就表示电流往哪边走 */
function galvSVG(v) {
  const G = RIG.galv;
  const on = !!v.live;
  const ang = on ? -26 : 0;      /* 指针偏转角度 */
  return `<g class="item-g" data-id="${v.id}" transform="translate(${v.x},${v.y}) rotate(${v.rot || 0},${G.w / 2},${G.h / 2})">
    <rect x="3" y="6" width="${G.w - 6}" height="${G.h - 12}" rx="7" fill="#f2f5f8" stroke="#8d98a4" stroke-width="1.6"/>
    <path d="M14,${G.h - 18} A${G.w / 2 - 14},${G.h - 26} 0 0 1 ${G.w - 14},${G.h - 18}" fill="none" stroke="#c3ccd6" stroke-width="1.2"/>
    <text x="16" y="${G.h - 20}" font-size="7" fill="#8f99a4">−</text>
    <text x="${G.w - 20}" y="${G.h - 20}" font-size="7" fill="#8f99a4">＋</text>
    <line x1="${G.w / 2}" y1="${G.h - 18}" x2="${G.w / 2 + Math.sin(ang * Math.PI / 180) * 26}" y2="${G.h - 18 - Math.cos(ang * Math.PI / 180) * 26}"
      stroke="${on ? '#c0392b' : '#6d7885'}" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="${G.w / 2}" cy="${G.h - 18}" r="2.4" fill="#6d7885"/>
    <text x="${G.w / 2}" y="20" text-anchor="middle" font-size="9" fill="#5c6b7a" font-family="monospace">${on ? 'G' : 'G'}</text>
    <text x="${G.w / 2}" y="${G.h - 3}" text-anchor="middle" font-size="7.5" fill="#7c8b99">电流表</text>
  </g>`;
}

function standSVG(v) {
  const W = RIG.stand.w, H = RIG.stand.h;
  const ringY = H - 40;
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-6" y="-6" width="${W + 12}" height="${H + 12}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <path d="M6,${H - 12} h${W - 12} a4,4 0 0 1 4,4 v3 a4,4 0 0 1 -4,4 h-${W - 12} a4,4 0 0 1 -4,-4 v-3 a4,4 0 0 1 4,-4 z"
    fill="#8e9aa7" stroke="#6d7885" stroke-width="1.1"/>
  <rect x="${W - 34}" y="8" width="8" height="${H - 20}" rx="3.5" fill="#c6d2de" stroke="#93a2b1" stroke-width="1"/>
  <rect x="30" y="${ringY - 2}" width="${W - 34 - 30}" height="5" rx="2.4" fill="#c6d2de" stroke="#93a2b1" stroke-width=".8"/>
  <ellipse cx="30" cy="${ringY}" rx="30" ry="7.5" fill="none" stroke="#d3dde8" stroke-width="3.6"/>
  <ellipse cx="30" cy="${ringY}" rx="30" ry="7.5" fill="none" stroke="#ffffff" stroke-width="1" opacity=".35"/>
  <rect x="1" y="${ringY - 4.5}" width="58" height="4" rx="1" fill="#b6c1cc" stroke="#8b98a6" stroke-width=".7"/>
  <path d="M6,${ringY - 3.2} h48 M6,${ringY - 1.6} h48" stroke="#9dabb9" stroke-width=".5" opacity=".8"/>
</g>`;
}

function portOf(v) {
  if (!v || !VESSELS[v.kind]) return null;
  const G = VESSELS[v.kind];
  /* 倒扣在水里的集气瓶，瓶口朝下，导管要接到瓶口 */
  if (v.inverted) return { x: v.x + G.w / 2, y: v.y + G.h - 6 };
  return { x: v.x + G.w / 2, y: v.y + (v.kind === 'gasjar' ? 4 : 2) };
}

function hoseSVG(v) {
  const A = v.a ? C.items.find(x => x.id === v.a) : null;
  const B = v.b ? C.items.find(x => x.id === v.b) : null;
  const pa = portOf(A), pb = portOf(B);
  const sel = C.sel === v.id;
  if (!pa && !pb) {
    return `
<g class="item-g ${sel ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-5" y="-5" width="${RIG.hose.w + 10}" height="${RIG.hose.h + 10}" rx="8" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <path d="M6,32 C6,14 20,6 40,8 C60,10 68,22 70,32" fill="none"
    stroke="${sel ? '#6aa6ff' : '#cfe0ef'}" stroke-width="5" stroke-linecap="round" opacity=".92"/>
  <path d="M6,32 C6,14 20,6 40,8 C60,10 68,22 70,32" fill="none" stroke="#ffffff" stroke-width="1.3" opacity=".45"/>
  <rect x="2" y="28" width="8" height="7" rx="2" fill="#c9b08a" stroke="#a8875c" stroke-width=".8"/>
  <rect x="66" y="28" width="8" height="7" rx="2" fill="#c9b08a" stroke="#a8875c" stroke-width=".8"/>
  <text x="38" y="44" font-size="7" fill="#8d99a7" text-anchor="middle">未连接</text>
</g>`;
  }
  const sx = pa || { x: v.x + 6, y: v.y + 32 };
  const sy = pb || { x: v.x + 70, y: v.y + 32 };
  const sy0 = pa && pb ? Math.min(pa.y, pb.y) - 52 : sy.y - 46;
  const d = `M${sx.x.toFixed(1)},${sx.y.toFixed(1)} Q${((sx.x + sy.x) / 2).toFixed(1)},${sy0.toFixed(1)} ${sy.x.toFixed(1)},${sy.y.toFixed(1)}`;
  return `
<g class="item-g ${sel ? 'sel' : ''}" data-id="${v.id}">
  <path d="${d}" fill="none" stroke="transparent" stroke-width="16" pointer-events="stroke"/>
  <path d="${d}" fill="none" stroke="${sel ? '#6aa6ff' : '#cfe0ef'}" stroke-width="5.2" stroke-linecap="round" opacity=".94"/>
  <path d="${d}" fill="none" stroke="#ffffff" stroke-width="1.4" opacity=".5"/>
  <circle cx="${sx.x.toFixed(1)}" cy="${sx.y.toFixed(1)}" r="4.6" fill="#c9b08a" stroke="#a8875c" stroke-width=".9"/>
  <circle cx="${sy.x.toFixed(1)}" cy="${sy.y.toFixed(1)}" r="4.6" fill="#c9b08a" stroke="#a8875c" stroke-width=".9"/>
  ${v.flow > 0 ? `<circle cx="${((sx.x + sy.x) / 2).toFixed(1)}" cy="${(sy0 + 26).toFixed(1)}" r="2.4" fill="#9fe6c0" opacity=".8"/>` : ''}
</g>`;
}

function stopperSVG(v) {
  const host = v.host ? C.items.find(x => x.id === v.host) : null;
  let x = v.x, y = v.y;
  if (host && VESSELS[host.kind]) {
    const G = VESSELS[host.kind];
    x = host.x + G.w / 2 - RIG.stopper.w / 2;
    y = host.y - 11;
  }
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${x},${y})">
  <rect class="sel-ring" x="-5" y="-5" width="${RIG.stopper.w + 10}" height="${RIG.stopper.h + 10}" rx="7" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <path d="M5,4 h20 l-3.4,11 h-13.2 z" fill="#c9a97e" stroke="#a8875c" stroke-width="1.1"/>
  <rect x="3" y="0" width="24" height="5" rx="2.2" fill="#d8bb92" stroke="#a8875c" stroke-width="1"/>
</g>`;
}

/* ---- 燃烧匙：细柄 + 小勺，勺口朝上，可放少量固体直接在空气中燃烧 ---- */
function spoonSVG(v) {
  const G = VESSELS.spoon;
  const solidKeys = Object.keys(v.solids || {}).filter(k => v.solids[k] > 0.02);
  const fake = { w: 40, baseY: 58 };            /* 让 solidIcon 落在勺口正中 */
  const tint = v.burnTint === 'violet' ? 'gBurnViolet'
    : v.burnTint === 'blue' ? 'gBurnBlue'
    : v.burnTint === 'spark' ? 'gBurnSpark' : 'gBurn';
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-6" y="-6" width="${G.w + 12}" height="${G.h + 12}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <path d="M30,56 L70,8" stroke="#b8c7d6" stroke-width="4.6" stroke-linecap="round"/>
  <path d="M30,56 L70,8" stroke="#eef4fa" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
  <rect x="64" y="3" width="12" height="9" rx="4" fill="#8b96a3" stroke="#6d7885" stroke-width="1"/>
  <ellipse cx="20" cy="52" rx="14" ry="4.6" fill="url(#gGlass)"/>
  <path d="M6,52 A14,11 0 0 0 34,52 Z" fill="url(#gGlass)"/>
  ${v.redT > 0 ? `<g class="redhot">
    <ellipse cx="20" cy="53" rx="20" ry="15" fill="url(#gBurnSpark)"/>
    <path d="M6,52 A14,11 0 0 0 34,52 Z" fill="#ff6a1a" opacity=".55"/>
  </g>` : ''}
  <path d="M6,52 A14,11 0 0 0 34,52" fill="none" stroke="#9fb5cb" stroke-width="1.7"
    stroke-linejoin="round" stroke-linecap="round"/>
  ${solidKeys.length ? solidKeys.map((k, i) => solidIcon(k, fake, i)).join('') : ''}
  ${v.burning ? `<g class="burn">
    <ellipse cx="20" cy="50" rx="30" ry="24" fill="url(#${tint})"/>
    <path class="bf bf1" d="M20,18 c6,11 9,18 0,27 c-9,-9 -6,-16 0,-27 z" fill="url(#${tint})"/>
    <path class="bf bf2" d="M8,30 c4,8 6,13 0,20 c-6,-6 -4,-12 0,-20 z" fill="url(#${tint})"/>
    <path class="bf bf3" d="M32,30 c4,8 6,13 0,20 c-6,-6 -4,-12 0,-20 z" fill="url(#${tint})"/>
  </g>` : ''}
</g>`;
}

/* ---- 玻璃棒：搅拌 / 引流，插进容器时棒尖落在液体里，搅拌时轻轻摆动 ---- */
function rodSVG(v) {
  const host = v.host ? C.items.find(x => x.id === v.host) : null;
  const G = RIG.rod;
  let x = v.x, y = v.y, W = G.w, H = G.h;
  if (host && VESSELS[host.kind]) {
    const HG = VESSELS[host.kind];
    x = host.x + HG.w / 2 - 12;
    y = host.y - 28;
    W = 24;
    H = HG.baseY + 28;
  }
  const stirring = (v.stirT || 0) > 0;
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''} ${stirring ? 'stir-on' : ''}" data-id="${v.id}" transform="translate(${x},${y})">
  <rect class="sel-ring" x="-9" y="-9" width="${W + 18}" height="${H + 18}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <g class="stir-rod">
    <path d="M${W - 3},5 L4,${H - 5}" stroke="#cfe0ef" stroke-width="5" stroke-linecap="round" opacity=".95"/>
    <path d="M${W - 3},5 L4,${H - 5}" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity=".6"/>
    <circle cx="${W - 3}" cy="5" r="3.4" fill="#eaf4fd" stroke="#b9cfe2" stroke-width=".9"/>
    <circle cx="4" cy="${H - 5}" r="2.8" fill="#e3f1fb" opacity=".92"/>
  </g>
</g>`;
}

/* ---- 胶头滴管：胶头 + 玻璃细管，管内液柱随吸取量升降 ---- */
function pipetteSVG(v) {
  const G = RIG.pipette;
  const pip = v.pip || null;
  const liq = pip
    ? `<path d="M7.5,40 H12.5 V66 Q17,74 17,84 Q17,96 10,100 Q3,96 3,84 Q3,74 7.5,66 Z M7.5,100 H12.5 V140 H7.5 Z"
        fill="#cbe6f7" opacity=".85"/>`
    : '';
  const inDrop = pip ? `<text x="10" y="24" font-size="6.2" fill="#8fe0ff" text-anchor="middle">${num(pip.vol, 2)}</text>` : '';
  return `<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y}) rotate(${v.rot || 0},10,${G.baseY})">
  <rect class="sel-ring" x="-5" y="-5" width="${G.w + 10}" height="${G.h + 10}" rx="8" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <path d="M6,8 H14 V64 Q18,74 18,84 Q18,97 10,101 Q2,97 2,84 Q2,74 6,64 Z M6,101 H14 V146 L10,150 L6,146 Z"
    fill="url(#gGlass)" stroke="#cfe0ef" stroke-width="1.1" opacity=".95"/>
  ${liq}
  <line x1="14" y1="40" x2="19" y2="40" stroke="#ff8a8a" stroke-width="1.2"/>
  <text x="19.6" y="42" font-size="5.6" fill="#e58c8c">25</text>
  ${inDrop}
  ${v.delivered ? `<text x="10" y="-8" font-size="6" fill="#7fd4ff" text-anchor="middle">已放出 ${num(v.delivered, 2)} mL</text>` : ''}
</g>`;
}

function dropperSVG(v) {
  const G = RIG.dropper;
  const held = v.held ? v.held.vol : 0;
  const mk = v.held ? Object.keys(v.held.mix || {})[0] : null;
  const col = (mk && SP[mk] && SP[mk].c) || '#8fd8ff';
  const h = Math.min(1, held / 2) * 60;
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-8" y="-8" width="${G.w + 16}" height="${G.h + 16}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <ellipse cx="13" cy="14" rx="8.5" ry="11" fill="#5c6b7d" stroke="#48566a" stroke-width="1"/>
  <ellipse cx="10" cy="10" rx="3" ry="4" fill="#94a2b4" opacity=".5"/>
  <rect x="11.2" y="24" width="3.6" height="62" rx="1.4" fill="url(#gGlass)" stroke="#9fb5cb" stroke-width=".8"/>
  ${held > 0.005 ? `<rect x="11.7" y="${(86 - h).toFixed(1)}" width="2.6" height="${h.toFixed(1)}" rx="1" fill="${col}" opacity=".95"/>` : ''}
  <path d="M11.2,86 L14.8,86 L14,96 L12,96 Z" fill="#cfe0ef" stroke="#9fb5cb" stroke-width=".7"/>
</g>`;
}

/* ---- 试管夹：夹住试管中上部（距管口约 1/3），加热试管时必须用它 ---- */
function clampSVG(v) {
  const G = RIG.clamp;
  const host = v.hold ? C.items.find(x => x.id === v.hold) : null;
  if (host && VESSELS[host.kind]) {
    const HG = VESSELS[host.kind];
    const cx = host.x + HG.w / 2, cy = host.y + Math.min(40, HG.baseY * 0.3);
    return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${cx},${cy})">
  <rect class="sel-ring" x="-24" y="-16" width="76" height="34" rx="8" fill="none"
    stroke="#3f8cff" stroke-width="1.2" stroke-dasharray="5 4" opacity=".8"/>
  <path d="M-19,-7 H-1" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M-19,7 H-1" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <rect x="-4" y="-5" width="9" height="10" rx="2.6" fill="#8d939c" stroke="#6f7883" stroke-width=".8"/>
  <g transform="rotate(-26)">
    <rect x="3" y="-3.6" width="48" height="7.2" rx="3.6" fill="#a97b4e" stroke="#7d5a36" stroke-width=".9"/>
    <rect x="3" y="-3.6" width="24" height="7.2" rx="3.6" fill="#b98a5c" opacity=".65"/>
  </g>
</g>`;
  }
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-4" y="-4" width="${G.w + 8}" height="${G.h + 8}" rx="7" fill="none"
    stroke="#3f8cff" stroke-width="1.2" stroke-dasharray="5 4" opacity=".8"/>
  <path d="M5,13 H60" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M5,20 H60" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <rect x="50" y="11" width="13" height="11" rx="3" fill="#8d939c" stroke="#6f7883" stroke-width=".8"/>
  <rect x="8" y="12.4" width="40" height="8.2" rx="4" fill="#a97b4e" stroke="#7d5a36" stroke-width=".9"/>
</g>`;
}

/* ---- 坩埚钳：夹取灼热的蒸发皿 / 燃烧匙 ---- */
function tongsSVG(v) {
  const G = RIG.tongs;
  const host = v.hold ? C.items.find(x => x.id === v.hold) : null;
  if (host && VESSELS[host.kind]) {
    const HG = VESSELS[host.kind];
    const cx = host.x + HG.w / 2, cy = host.y + HG.baseY * 0.45;
    return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${cx},${cy})">
  <rect class="sel-ring" x="-22" y="-18" width="86" height="38" rx="8" fill="none"
    stroke="#3f8cff" stroke-width="1.2" stroke-dasharray="5 4" opacity=".8"/>
  <path d="M-18,-11 Q-8,-11 -3,-4" stroke="#9aa3ad" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M-18,11 Q-8,11 -3,4" stroke="#9aa3ad" stroke-width="3" fill="none" stroke-linecap="round"/>
  <circle cx="-1" cy="0" r="4.6" fill="#7d858f" stroke="#5f6a77" stroke-width=".8"/>
  <g transform="rotate(-30)">
    <path d="M2,0 H60" stroke="#aab2bc" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M2,0 H22" stroke="#c8ced6" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>
  </g>
</g>`;
  }
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-4" y="-4" width="${G.w + 8}" height="${G.h + 8}" rx="7" fill="none"
    stroke="#3f8cff" stroke-width="1.2" stroke-dasharray="5 4" opacity=".8"/>
  <path d="M8,6 L60,12" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M8,18 L60,12" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <circle cx="62" cy="12" r="4.6" fill="#7d858f" stroke="#5f6a77" stroke-width=".8"/>
</g>`;
}

/* ---- 冷凝管：内管走蒸气、外管通冷水，馏出液从下端滴进接收瓶 ---- */
function condenserSVG(v) {
  const G = RIG.condenser;
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-6" y="-8" width="${G.w + 12}" height="${G.h + 16}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <rect x="10" y="8" width="136" height="18" rx="9" fill="#cfe6f7" opacity=".45" stroke="#9fb5cb" stroke-width="1.2"/>
  <rect x="2" y="14" width="152" height="6" rx="3" fill="url(#gGlass)" stroke="#9fb5cb" stroke-width="1"/>
  <path d="M26,8 V1" stroke="#9fb5cb" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M130,26 V33" stroke="#9fb5cb" stroke-width="2.2" stroke-linecap="round"/>
  <text x="26" y="-1" font-size="6" fill="#8fb4d2" text-anchor="middle">出</text>
  <text x="130" y="40" font-size="6" fill="#8fb4d2" text-anchor="middle">进</text>
  ${(v.recv || 0) > 0.1 ? `<circle class="drop" cx="150" cy="27" r="2.3" fill="#bfe6ff"
    style="animation:dropFall 1.1s linear infinite"/>` : ''}
</g>`;
}

/* 温度计：细玻璃管 + 红色水银柱，插入容器后按容器当前温度显示液柱高度（0–120 ℃） */
function thermoSVG(v) {
  const G = RIG.thermo;
  const host = v.host ? C.items.find(x => x.id === v.host) : null;
  const isVapor = v.pos === 'vapor';
  const t = !host ? 22 : (isVapor ? (host.vaporT != null ? host.vaporT : (host.temp || 22)) : (host.temp || 22));
  const mh = Math.max(2, clamp((t - 0) / 120, 0, 1) * 104);
  const ticks = [20, 40, 60, 80, 100].map(d =>
    `<path d="M11.4,${(140 - d / 120 * 104).toFixed(1)} h2.6" stroke="#8fb4d2" stroke-width=".7"/>`).join('');
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-5" y="-6" width="${G.w + 10}" height="${G.h + 12}" rx="8" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <rect x="2.4" y="3" width="11.2" height="137" rx="5.6" fill="#e6f1fb" opacity=".5" stroke="#9fb5cb" stroke-width="1.1"/>
  <circle cx="8" cy="143" r="5.8" fill="#c9413a" opacity=".9" stroke="#9fb5cb" stroke-width=".9"/>
  <rect x="6.7" y="${(140 - mh).toFixed(1)}" width="2.6" height="${mh.toFixed(1)}" rx="1.3" fill="#d1453b"/>
  ${ticks}
  ${host ? `<text x="8" y="-2" font-size="7.5" fill="#ffb43c" text-anchor="middle" font-weight="600">${num(t, 0)}℃</text>` : ''}
</g>`;
}

/* 石棉网：铁网中间夹一层石棉，垫在容器和火焰之间让受热均匀 */
function gauzeSVG(v) {
  const G = RIG.gauze;
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-5" y="-6" width="${G.w + 10}" height="${G.h + 12}" rx="5" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <rect x="0" y="1" width="104" height="12" rx="3" fill="#c3ccd6" opacity=".94" stroke="#8e9aa8" stroke-width="1.1"/>
  <path d="M3,4.2 H101 M3,7 H101 M3,9.8 H101" stroke="#8e9aa8" stroke-width=".7" opacity=".85"/>
  <path d="M18,1 V13 M52,1 V13 M86,1 V13" stroke="#8e9aa8" stroke-width=".7" opacity=".5"/>
  <text x="52" y="-3" font-size="6.5" fill="#8fb4d2" text-anchor="middle">石棉网</text>
</g>`;
}

/* 托盘天平：底座 + 立柱 + 托盘 + 指针 + 示数窗（示数 = 台面上装置合计质量） */
function balanceSVG(v) {
  const m = benchMass().toFixed(1);
  const tilt = Math.max(-6, Math.min(6, (benchMass() - 150) / 40));
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-6" y="-8" width="188" height="112" rx="6" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <rect x="2" y="76" width="172" height="22" rx="5" fill="#dfe7ef" stroke="#9aa8b6" stroke-width="1.2"/>
  <rect x="12" y="82" width="70" height="11" rx="2.5" fill="#1d2a36" stroke="#0f1720" stroke-width=".8"/>
  <text x="47" y="90.6" font-size="8.4" fill="#63e6a8" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">${m} g</text>
  <circle cx="122" cy="86" r="5.4" fill="#e7eef6" stroke="#9aa8b6" stroke-width="1"/>
  <path d="M122,86 L${122 + tilt},81" stroke="#e0685f" stroke-width="1.4" stroke-linecap="round"/>
  <rect x="84" y="30" width="8" height="48" rx="2" fill="#cfd8e2" stroke="#9aa8b6" stroke-width="1"/>
  <path d="M88,32 L26,24 M88,32 L150,24" stroke="#b7c3cf" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M26,24 V16 M150,24 V16" stroke="#9aa8b6" stroke-width=".9"/>
  <path d="M210,16 H90" stroke="#9aa8b6" stroke-width=".9" opacity="0"/>
  <path d="M6,16 H46 M130,16 H170" stroke="#9aa8b6" stroke-width="1"/>
  <path d="M3,16 Q3,23 26,23 Q49,23 49,16" fill="#eef4fa" stroke="#9aa8b6" stroke-width="1.2"/>
  <path d="M127,16 Q127,23 150,23 Q173,23 173,16" fill="#eef4fa" stroke="#9aa8b6" stroke-width="1.2"/>
  <text x="88" y="18" font-size="6.6" fill="#8fb4d2" text-anchor="middle">托盘天平</text>
</g>`;
}
/* 距离某个器材最近的容器（可选过滤条件），用于「插进最近的容器」「吸取 / 滴加」这类就近操作 */
function nearestVessel(v, pred, maxD) {
  const lim = maxD || 260;
  let best = null, bd = lim * lim;
  C.items.forEach(w => {
    if (w === v || !VESSELS[w.kind]) return;
    if (pred && !pred(w)) return;
    const WG = VESSELS[w.kind];
    const dx = (w.x + WG.w / 2) - (v.x + 13), dy = (w.y + WG.baseY / 2) - (v.y + 48);
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = w; }
  });
  return best;
}

const BENCH = `
  <rect x="12" y="468" width="596" height="52" rx="6" fill="#3d444e" opacity=".72"/>
  <line x1="12" y1="468" x2="608" y2="468" stroke="#5b646f" stroke-width="2.6" stroke-linecap="round"/>`;

function renderChem() {
  const svg = $('#chem-svg');
  /* 原电池是否处于放电状态：盐桥与电流表据此点亮 */
  const gv = galvanicSetup();
  C.items.forEach(o => {
    if (o.kind === 'saltbridge') o.live = !!gv.ok;
    if (o.kind === 'galv') o.live = !!gv.ok && !!(gv.cuV && gv.cuV.cellOn);
  });
  const zOrder = v => (v.kind === 'lamp' ? 3 : v.kind === 'stand' || v.kind === 'trough' || v.kind === 'gauze' || v.kind === 'battery' || v.kind === 'galv' || v.kind === 'balance' ? 0 : v.kind === 'hose' || v.kind === 'rod' || v.kind === 'dropper' || v.kind === 'pipette' || v.kind === 'clamp' || v.kind === 'tongs' || v.kind === 'condenser' || v.kind === 'thermo' || v.kind === 'electrode' || v.kind === 'znplate' || v.kind === 'cuplate' || v.kind === 'saltbridge' ? 2 : v.kind === 'stopper' ? 2 : 1);
  const ordered = C.items.slice().sort((a, b) => zOrder(a) - zOrder(b));
  const body = C.items.length
    ? ordered.map(v => {
        if (v.kind === 'lamp') return lampSVG(v);
        if (v.kind === 'stand') return standSVG(v);
        if (v.kind === 'hose') return hoseSVG(v);
        if (v.kind === 'stopper') return stopperSVG(v);
        if (v.kind === 'rod') return rodSVG(v);
        if (v.kind === 'dropper') return dropperSVG(v);
        if (v.kind === 'clamp') return clampSVG(v);
        if (v.kind === 'tongs') return tongsSVG(v);
        if (v.kind === 'condenser') return condenserSVG(v);
        if (v.kind === 'thermo') return thermoSVG(v);
        if (v.kind === 'gauze') return gauzeSVG(v);
        if (v.kind === 'pipette') return pipetteSVG(v);
        if (v.kind === 'electrode') return electrodeSVG(v);
        if (v.kind === 'battery') return batterySVG(v);
        if (v.kind === 'znplate') return znplateSVG(v);
        if (v.kind === 'cuplate') return cuplateSVG(v);
        if (v.kind === 'saltbridge') return saltbridgeSVG(v);
        if (v.kind === 'galv') return galvSVG(v);
        if (v.kind === 'balance') return balanceSVG(v);
        if (v.kind === 'spoon') return spoonSVG(v);
        return vesselSVG(v);
      }).join('')
    : `<g>
        <text x="310" y="188" text-anchor="middle" font-size="17" fill="#818d9b" font-weight="600">从器材库里取用器材，开始搭建实验</text>
        <text x="310" y="216" text-anchor="middle" font-size="12" fill="#6c7683">试管 / 烧杯 / 锥形瓶 / 集气瓶 / 蒸发皿 · 酒精灯 / 铁架台 / 导管 / 橡皮塞</text>
        <path d="M250,300 l120,0" stroke="#454e59" stroke-width="2.5" stroke-dasharray="5 7" stroke-linecap="round"/>
        <text x="310" y="326" text-anchor="middle" font-size="12" fill="#6c7683" letter-spacing="2">实 验 台</text>
      </g>`;
  svg.innerHTML = GLASS_DEFS + BENCH + body;
  applyChemView();
  $$('#chem-svg .item-g').forEach(g => {
    g.addEventListener('pointerenter', () => { const v = C.items.find(x => x.id === +g.dataset.id); if (v) showTip(v); });
    g.addEventListener('pointerleave', hideTip);
  });
}

function showTip(v) {
  const el = $('#chem-tip');
  const name = nameOf(v.kind);
  el.textContent = name + ' #' + v.id;
  el.style.left = '50%';
  el.style.top = '8px';
  el.classList.add('on');
}
function hideTip() { $('#chem-tip').classList.remove('on'); }

function renderInspector() {
  const box = $('#chem-inspector');
  const v = C.sel === null ? null : C.items.find(x => x.id === C.sel);
  if (!v) { box.classList.remove('on'); box.innerHTML = ''; return; }
  if (v.kind === 'balance') {
    box.classList.add('on');
    const now = +benchMass().toFixed(1);
    box.innerHTML = `
      <div class="insp-title"><span class="k">托盘天平</span><span class="b">#${v.id}</span>
        <button class="x" data-act="close">✕</button></div>
      <div class="kv"><span class="k">当前示数</span><span class="v">${num(now, 1)} g</span></div>
      <div class="kv"><span class="k">已称量</span><span class="v">${v.weighNo || 0} 次${v.read !== undefined ? '，上次 ' + num(v.read, 1) + ' g' : ''}</span></div>
      <div class="kv"><span class="k">量程</span><span class="v">0 ~ 500 g，精确到 0.1 g</span></div>
      <div class="hint-box">示数是台面上<b>所有器皿 + 药品</b>的合计质量（含瓶塞、铁钉）。反应前后各称一次，读数不变就说明<b>质量守恒</b>；敞口产气时气体会跑掉，读数会变小。</div>
      <div class="insp-actions"><button class="btn sm" data-act="weigh">称量并记录</button>
        <button class="btn sm danger" data-act="remove">移出台面</button></div>`;
    bindInsp(box, v);
    return;
  }
  if (v.kind === 'lamp') {
    box.classList.add('on');
    box.innerHTML = `
      <div class="insp-title"><span class="k">酒精灯</span><span class="b">#${v.id}</span>
        <button class="x" data-act="close">✕</button></div>
      <div class="kv"><span class="k">外焰温度</span><span class="v">约 500 ℃</span></div>
      <div class="kv"><span class="k">用途</span><span class="v">加热</span></div>
      <div class="hint-box">把酒精灯拖到容器<b>正下方</b>，容器就会被加热；移开即停止加热。</div>
      <div class="insp-actions"><button class="btn sm danger" data-act="remove">移出台面</button></div>`;
    bindInsp(box, v);
    return;
  }
  if (RIG[v.kind]) {
    box.classList.add('on');
    const rk = v.kind;
    if (rk === 'stand') {
      box.innerHTML = `
        <div class="insp-title"><span class="k">铁架台</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">部件</span><span class="v">铁圈 · 铁夹 · 立杆</span></div>
        <div class="kv"><span class="k">用途</span><span class="v">固定加热容器</span></div>
        <div class="hint-box">把烧杯拖到铁圈高度，酒精灯放在它下方即可加热。</div>
        <div class="insp-actions">
          <button class="btn sm" data-act="rotate">旋转 15°</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'stopper') {
      const host = v.host ? C.items.find(x => x.id === v.host) : null;
      box.innerHTML = `
        <div class="insp-title"><span class="k">橡皮塞</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">当前</span><span class="v">${host ? '塞在' + nameOf(host.kind) + ' #' + host.id + ' 口上' : '未使用'}</span></div>
        <div class="hint-box">把橡皮塞<b>拖到容器口</b>松手会自动塞上，拖动拉开即取下。用于集气或防止气体逸散。</div>
        <div class="insp-actions">
          ${host ? `<button class="btn sm" data-act="unstop">取下</button>` : `<button class="btn sm primary" data-act="autostop">自动塞到最近的容器口</button>`}
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'rod') {
      const host = v.host ? C.items.find(x => x.id === v.host) : null;
      box.innerHTML = `
        <div class="insp-title"><span class="k">玻璃棒</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">当前</span><span class="v">${host ? '插在' + nameOf(host.kind) + ' #' + host.id + ' 里' : '放在台面上'}</span></div>
        <div class="kv"><span class="k">用途</span><span class="v">搅拌 · 引流 · 防暴沸</span></div>
        <div class="hint-box">玻璃棒插进容器后点「🥄 搅拌」：<b>加快溶解</b>、让受热均匀<b>防止暴沸飞溅</b>，反应也会更快一些。</div>
        <div class="insp-actions">
          ${host ? `<button class="btn sm primary" data-act="stir">🥄 搅拌</button>` : `<button class="btn sm primary" data-act="insert">插进最近的容器</button>`}
          ${host ? `<button class="btn sm" data-act="lift">拔出</button>` : ''}
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'hose') {
      const A = v.a ? C.items.find(x => x.id === v.a) : null;
      const B = v.b ? C.items.find(x => x.id === v.b) : null;
      box.innerHTML = `
        <div class="insp-title"><span class="k">导管</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">左端</span><span class="v">${A ? nameOf(A.kind) + ' #' + A.id : '未连接'}</span></div>
        <div class="kv"><span class="k">右端</span><span class="v">${B ? nameOf(B.kind) + ' #' + B.id : '未连接'}</span></div>
        <div class="kv"><span class="k">已导气</span><span class="v">${v.flow || 0} 次</span></div>
        <div class="hint-box">点下面的按钮选择一端，再点<b>容器</b>即可接通。两端都接好时，一端产生的气体会沿导管进入另一端。</div>
        <div class="insp-actions">
          <button class="btn sm ${v.a ? '' : 'primary'}" data-act="linkA">${v.a ? '改接左端' : '连接左端'}</button>
          <button class="btn sm ${v.b ? '' : 'primary'}" data-act="linkB">${v.b ? '改接右端' : '连接右端'}</button>
          <button class="btn sm" data-act="unlink">断开两端</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'dropper') {
      const src = v.held ? C.items.find(x => x.id === v.held.src) : null;
      const held = v.held ? v.held.vol : 0;
      const tgt = nearestVessel(v);
      box.innerHTML = `
        <div class="insp-title"><span class="k">胶头滴管</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">管内液体</span><span class="v">${held > 0.005 ? num(held, 2) + ' mL' : '空'}</span></div>
        <div class="kv"><span class="k">吸自</span><span class="v">${src ? nameOf(src.kind) + ' #' + src.id : '—'}</span></div>
        <div class="kv"><span class="k">已滴</span><span class="v">${v.drops || 0} 滴（1 mL ≈ 20 滴）</span></div>
        <div class="kv"><span class="k">目标</span><span class="v">${tgt ? nameOf(tgt.kind) + ' #' + tgt.id : '附近没有容器'}</span></div>
        <div class="hint-box">先把滴管拖到<b>盛液容器旁</b>点「💉 吸取」，再拖到<b>目标容器旁</b>点「💧 滴 1 滴 / 连滴」。滴加时滴管要<b>悬空垂直</b>，不能伸进容器、不能碰壁，更不能倒置平放。</div>
        <div class="insp-actions">
          <button class="btn sm ${held > 0.005 ? '' : 'primary'}" data-act="suck" ${tgt ? '' : 'disabled'}>💉 吸取（2 mL）</button>
          <button class="btn sm primary" data-act="drip" data-n="1" ${held > 0.005 && tgt ? '' : 'disabled'}>💧 滴 1 滴</button>
          <button class="btn sm" data-act="drip" data-n="5" ${held > 0.005 && tgt ? '' : 'disabled'}>💧 连滴 5 滴</button>
          <button class="btn sm" data-act="dripAll" ${held > 0.005 && tgt ? '' : 'disabled'}>🫗 全部滴入</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'clamp' || rk === 'tongs') {
      const isClamp = rk === 'clamp';
      const host = v.hold ? C.items.find(x => x.id === v.hold) : null;
      const cand = nearestVessel(v, o => isClamp ? o.kind === 'tube' : (o.kind === 'dish' || o.kind === 'spoon'));
      box.innerHTML = `
        <div class="insp-title"><span class="k">${isClamp ? '试管夹' : '坩埚钳'}</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">当前</span><span class="v">${host ? '夹住' + nameOf(host.kind) + ' #' + host.id : '未夹持'}</span></div>
        <div class="kv"><span class="k">用途</span><span class="v">${isClamp ? '夹持试管加热' : '夹取灼热的蒸发皿 / 燃烧匙'}</span></div>
        <div class="kv"><span class="k">附近可夹</span><span class="v">${cand ? nameOf(cand.kind) + ' #' + cand.id : '—'}</span></div>
        <div class="hint-box">${isClamp
          ? '加热试管必须用<b>试管夹</b>夹住试管<b>中上部</b>（距管口约 1/3 处）；手要握在木柄上，不能接触金属夹口，管口不要对着人。'
          : '蒸发皿、燃烧匙灼热时不能直接用手拿，要用<b>坩埚钳</b>夹取；取下的热器材放在石棉网上冷却，不能直接放桌面。'}</div>
        <div class="insp-actions">
          ${host ? `<button class="btn sm" data-act="ungrip">松开</button>`
                 : `<button class="btn sm primary" data-act="grip" ${cand ? '' : 'disabled'}>${isClamp ? '夹住最近的试管' : '夹住最近的蒸发皿'}</button>`}
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'thermo') {
      const host = v.host ? C.items.find(x => x.id === v.host) : null;
      const cand = nearestVessel(v, null, 320);
      box.innerHTML = `
        <div class="insp-title"><span class="k">温度计</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">读数</span><span class="v">${host ? num(host ? (v.pos === 'vapor' ? (host.vaporT != null ? host.vaporT : (host.temp || 22)) : (host.temp || 22)) : 22, 0) + ' ℃' : '—'}</span></div>
        <div class="kv"><span class="k">插入</span><span class="v">${host ? nameOf(host.kind) + ' #' + host.id + (v.pos === 'vapor' ? '（支管口 · 测蒸气）' : '（液体中 · 测液体）') : '未插入'}</span></div>
        <div class="kv"><span class="k">量程</span><span class="v">0 – 120 ℃</span></div>
        <div class="kv"><span class="k">附近容器</span><span class="v">${cand ? nameOf(cand.kind) + ' #' + cand.id : '—'}</span></div>
        <div class="hint-box">温度计的<b>水银球</b>要插到液体里才准；<b>蒸馏</b>时水银球应与<b>支管口齐平</b>，测的是<b>蒸气</b>温度而不是液体温度。读数时视线与液柱上表面相平，温度计不能当搅拌棒用。</div>
        <div class="insp-actions">
          <button class="btn sm ${host && v.pos === 'vapor' ? '' : 'primary'}" data-act="therm" data-pos="vapor" ${cand ? '' : 'disabled'}>插入支管口（测蒸气）</button>
          <button class="btn sm ${host && v.pos !== 'vapor' ? '' : (host ? '' : 'primary')}" data-act="therm" data-pos="liquid" ${cand ? '' : 'disabled'}>插入液体中（测液体）</button>
          ${host ? `<button class="btn sm" data-act="thermOut">拔出</button>` : ''}
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'pipette') {
      const pip = v.pip || null;
      const src = pip ? C.items.find(x => x.id === pip.src) : null;
      const cand = nearestVessel(v, o => o.kind !== 'cflask' && (o.vol || 0) >= 26, 360);
      const flask = nearestVessel(v, o => o.kind === 'cflask', 360);
      box.innerHTML = `
        <div class="insp-title"><span class="k">移液管</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">规格</span><span class="v">25.00 mL 单刻度</span></div>
        <div class="kv"><span class="k">管内</span><span class="v">${pip ? num(pip.vol, 2) + ' mL（来自' + nameOf(src ? src.kind : 'beaker') + '）' : '空'}</span></div>
        <div class="kv"><span class="k">已移出</span><span class="v">${num(v.delivered || 0, 2)} mL</span></div>
        <div class="kv"><span class="k">润洗</span><span class="v">${v.rinsed ? '已用待测液润洗 2～3 次' : '未润洗'}</span></div>
        <div class="hint-box">移液管只有<b>一条刻度线</b>，只能准确量取它标定的体积（这里是 25.00 mL）。用前先用待测液<b>润洗 2～3 次</b>，吸液时<b>用洗耳球</b>、管尖插入液面下 1～2 cm，液面升到刻度线以上后提起、垂直放液到<b>凹液面最低处与刻度线相切</b>；残留在管尖的液体<b>不能吹出</b>。</div>
        <div class="insp-actions">
          <button class="btn sm ${v.rinsed ? '' : 'primary'}" data-act="pipRinse">用待测液润洗</button>
          <button class="btn sm primary" data-act="pipFill" ${cand ? '' : 'disabled'}>吸取 25.00 mL</button>
          <button class="btn sm" data-act="pipOut" ${flask ? '' : 'disabled'}>放入容量瓶</button>
          <button class="btn sm" data-act="pipDrop" ${pip ? '' : 'disabled'}>管内排空</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'gauze') {
      const under = v.under ? C.items.find(x => x.id === v.under) : null;
      const cand = nearestVessel(v, o => o.kind === 'distflask' || o.kind === 'flask' || o.kind === 'beaker' || o.kind === 'dish', 320);
      box.innerHTML = `
        <div class="insp-title"><span class="k">石棉网</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">位置</span><span class="v">${under ? '垫在' + nameOf(under.kind) + ' #' + under.id + ' 下面' : '放在台面上'}</span></div>
        <div class="kv"><span class="k">作用</span><span class="v">分散火焰热量 · 受热均匀</span></div>
        <div class="kv"><span class="k">附近容器</span><span class="v">${cand ? nameOf(cand.kind) + ' #' + cand.id : '—'}</span></div>
        <div class="hint-box">烧杯、锥形瓶、蒸馏烧瓶这类玻璃容器<b>不能直接架在火焰上</b>加热，中间要垫一层<b>石棉网</b>：它把火焰集中在一点的热量摊开，容器不会因受热不匀而炸裂。</div>
        <div class="insp-actions">
          ${under ? `<button class="btn sm" data-act="gauzeOff">取走</button>`
                  : `<button class="btn sm primary" data-act="gauzeOn" ${cand ? '' : 'disabled'}>垫到最近容器下面</button>`}
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'condenser') {
      const a = v.a ? C.items.find(x => x.id === v.a) : null;
      const b = v.b ? C.items.find(x => x.id === v.b) : null;
      box.innerHTML = `
        <div class="insp-title"><span class="k">冷凝管</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">左端（蒸气）</span><span class="v">${a ? nameOf(a.kind) + ' #' + a.id : '未连接'}</span></div>
        <div class="kv"><span class="k">右端（馏出）</span><span class="v">${b ? nameOf(b.kind) + ' #' + b.id : '未连接'}</span></div>
        <div class="kv"><span class="k">已馏出</span><span class="v">${num(v.recv || 0, 1)} mL</span></div>
        <div class="kv"><span class="k">冷凝水</span><span class="v">下口进 · 上口出（与蒸气逆流）</span></div>
        <div class="hint-box">蒸馏时<b>内管</b>走蒸气、<b>外管</b>夹层通冷水：水从<b>下口进、上口出</b>，与蒸气方向相反（逆流）冷却效果最好。蒸气在内管里冷凝成液滴，沿管的下端滴进接收瓶。左端接蒸馏烧瓶的<b>支管</b>，右端接接收容器。</div>
        <div class="insp-actions">
          <button class="btn sm ${v.a ? '' : 'primary'}" data-act="condA">${v.a ? '改接' : '连接'}蒸馏烧瓶</button>
          <button class="btn sm ${v.b ? '' : 'primary'}" data-act="condB">${v.b ? '改接' : '连接'}接收容器</button>
          <button class="btn sm" data-act="condClear">断开</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'znplate' || rk === 'cuplate') {
      const isZn = rk === 'znplate';
      const host = C.items.find(o => VESSELS[o.kind] && platesOf(o).some(p => p.id === v.id));
      const g = galvanicSetup();
      const inCell = g.ok && (isZn ? g.znPlate === v : g.cuPlate === v);
      box.innerHTML = `
        <div class="insp-title"><span class="k">${isZn ? '锌片' : '铜片'}</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">位置</span><span class="v">${host ? '插在' + nameOf(host.kind) + ' #' + host.id + ' 的溶液里' : '放在台面上'}</span></div>
        <div class="kv"><span class="k">角色</span><span class="v">${isZn ? '负极（较活泼，失电子被氧化）' : '正极（较不活泼，Cu²⁺ 在此得电子）'}</span></div>
        ${isZn ? `<div class="kv"><span class="k">已溶解</span><span class="v">${num(v.dissolved || 0, 1)} 份（片子变薄）</span></div>`
               : `<div class="kv"><span class="k">已析出铜</span><span class="v">${num(v.grown || 0, 1)} 份（表面变厚）</span></div>`}
        <div class="kv"><span class="k">构成原电池</span><span class="v">${inCell ? '是（两杯 + 盐桥已连通）' : '否'}</span></div>
        <div class="hint-box"><b>${isZn ? '锌' : '铜'}片要插进对应的电解质溶液里</b>：锌片插进 ZnSO₄ 溶液（负极）、铜片插进 CuSO₄ 溶液（正极），两个烧杯之间架一支<b>盐桥</b>，再用导线把两片金属连起来（本实验用电流表代表外电路）。</div>
        <div class="insp-actions">
          <button class="btn sm" data-act="rotate">旋转 15°</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'saltbridge') {
      const g = galvanicSetup();
      const linked = g.ok;
      box.innerHTML = `
        <div class="insp-title"><span class="k">盐桥</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">管内</span><span class="v">饱和 KCl 溶液（琼脂凝固）</span></div>
        <div class="kv"><span class="k">连接状态</span><span class="v">${linked ? '两端已分别插进两个半电池' : '未连通'}</span></div>
        <div class="kv"><span class="k">离子迁移</span><span class="v">${linked ? 'K⁺ → 铜半电池，Cl⁻ → 锌半电池' : '—'}</span></div>
        <div class="hint-box">盐桥把两个半电池<b>连通</b>而不让两种溶液直接混合：负极区积累的 Zn²⁺ 正电荷由 Cl⁻ 中和，正极区消耗 Cu²⁺ 留下的负电荷由 K⁺ 中和。<b>没有盐桥，电流会立刻停止</b>。拖到两个烧杯之间，让两头都插进液面以下。</div>
        <div class="insp-actions">
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'galv') {
      const g = galvanicSetup();
      const c = g.ok ? g.cuV.cell : null;
      box.innerHTML = `
        <div class="insp-title"><span class="k">电流表</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">装置</span><span class="v">${g.ok ? '已接入原电池外电路' : '未构成回路'}</span></div>
        <div class="kv"><span class="k">读数</span><span class="v">${c && g.cuV.cellOn ? num(c.i, 0) + ' mA' : '0 mA（指针居中）'}</span></div>
        <div class="kv"><span class="k">指针偏转</span><span class="v">${c && g.cuV.cellOn ? '偏向正极一侧，说明电子由 Zn 流向 Cu' : '未偏转'}</span></div>
        <div class="hint-box">电流表<b>串联</b>在外电路里，指针偏转方向表示电流方向。<b>电子</b>从锌片（负极）经导线流向铜片（正极），而规定的<b>电流方向</b>与电子流向相反，所以电流表读的是"正极 → 负极"的方向。</div>
        <div class="insp-actions">
          <button class="btn sm" data-act="rotate">旋转 15°</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    }
    bindInsp(box, v);
    return;
  }
  const G = VESSELS[v.kind];
  const st = liquidStyle(v);
  const isGas = k => SP[k] && SP[k].gas;
  const sol = Object.keys(v.solutes).filter(k => v.solutes[k] > 0.05 && !isGas(k));
  const gases = Object.keys(v.solutes).filter(k => v.solutes[k] > 0.05 && isGas(k));
  const soli = Object.keys(v.solids).filter(k => v.solids[k] > 0.05);
  const pre = Object.keys(v.precip).filter(k => v.precip[k] > 0.02);
  const stateTxt = v.burning ? '🔥 燃烧中' : (v.boiling ? '沸腾' : (v.heating ? '加热中' : (v.temp > 40 ? '温热' : '常温')));
  /* 该容器是否是原电池的一个半电池：是的话属性卡只保留电化学相关按钮 */
  const gCell = galvanicSetup();
  const inCell = gCell.ok && (gCell.znV === v || gCell.cuV === v);

  box.classList.add('on');
  box.innerHTML = `
    <div class="insp-title"><span class="k">${G.name}</span><span class="b">#${v.id}</span>
      <button class="x" data-act="close">✕</button></div>
    <div class="kv"><span class="k">液体体积</span><span class="v">${num(v.vol)} / ${G.cap} mL</span></div>
    <div class="kv"><span class="k">温度</span><span class="v">${num(v.temp, 0)} ℃</span></div>
    <div class="kv"><span class="k">状态</span><span class="v">${stateTxt}</span></div>
    ${v.kmeta && v.kmeta.K ? `<div class="kv"><span class="k">平衡常数 K</span><span class="v">${v.kmeta.K}（${v.temp >= 40 ? '放热：升温 K 减小' : (v.temp < 15 ? '低温 K 增大' : '随温度变化')}）</span></div>` : ''}
    ${v.kmeta && v.kmeta.eqCp != null ? `<div class="kv"><span class="k">初次平衡 Fe(SCN)₃</span><span class="v">${v.kmeta.eqCp.toFixed(2)}</span></div>` : ''}
    ${v.kind === 'cylinder' ? (() => {
      const rd = cylRead(v);
      return `<div class="kv"><span class="k">读数（${rd.eyeName}）</span><span class="v">${rd.read} mL</span></div>
      <div class="kv"><span class="k">视线</span><span class="v">${rd.eye === 'level' ? '凹液面最低处与视线相平（正确）'
        : (rd.eye === 'up' ? '仰视：读数偏小 ' + Math.abs(rd.err) + ' mL' : '俯视：读数偏大 ' + rd.err + ' mL')}</span></div>`;
    })() : ''}
    ${v.vol > 0.5 && v.kind !== 'fsep' && v.kind !== 'uwater' ? `<div class="kv"><span class="k">溶液浓度</span><span class="v">${(v.conc || 1).toFixed(1)} mol/L</span></div>` : ''}
    ${v.vol > 0.5 && v.kind !== 'fsep' && v.kind !== 'uwater' && omegaOf(v) > 0 ? `<div class="kv"><span class="k">ω</span><span class="v">${omegaOf(v)}%（溶质/溶液）</span></div>` : ''}
    ${v.kind === 'cflask' ? (() => {
      const c = flaskConc(v);
      return `<div class="kv"><span class="k">刻度线</span><span class="v">100 mL（瓶颈上唯一一条）</span></div>
      <div class="kv"><span class="k">溶质</span><span class="v">${num(c.n, 2)} mmol</span></div>
      <div class="kv"><span class="k">浓度 c = n/V</span><span class="v">${c.c.toFixed(4)} mol/L</span></div>
      <div class="kv"><span class="k">定容</span><span class="v">${v.over ? '⚠ 液面高于刻度线（水加多了，浓度偏低）' : (Math.abs(v.vol - G.cap) < 0.2 ? '已到刻度线（正确）' : (v.vol > G.cap - 12 ? '接近刻度线，改用胶头滴管' : '未到刻度线'))}</span></div>
      <div class="kv"><span class="k">摇匀</span><span class="v">${v.mixed ? '已摇匀' : '未摇匀'}</span></div>
      ${v.eye && v.eye !== 'level' ? `<div class="kv"><span class="k">视线</span><span class="v">${v.eye === 'up' ? '仰视刻度线：实际液面偏高，浓度偏低' : '俯视刻度线：实际液面偏低，浓度偏高'}</span></div>` : ''}`;
    })() : ''}
    ${v.kind === 'burette' ? `<div class="kv"><span class="k">读数</span><span class="v">${buretteRead(v).toFixed(2)} mL（0 在上）</span></div>
    <div class="kv"><span class="k">已放出</span><span class="v">${num(v.used || 0, 2)} mL</span></div>
    <div class="kv"><span class="k">旋塞</span><span class="v">${v.cocked ? '打开（正在放液）' : '关闭'}</span></div>` : ''}
    ${v.kind === 'fsep' ? (() => {
      const ls = layerSummary(v);
      return `<div class="kv"><span class="k">分层</span><span class="v">${ls.length > 1 ? (v.settled ? '已静置分层（' + ls.length + ' 层）' : '两层混在一起，需要振荡后静置') : '只有一层液体'}</span></div>
      <div class="kv"><span class="k">上口塞</span><span class="v">${v.stoppered ? '已塞紧' : '未塞（振荡前必须检查）'}</span></div>
      ${ls.length ? `<div class="chips">${ls.map((l, i) => `<span class="chip">${i === 0 ? '下层' : i === ls.length - 1 ? '上层' : '中层'}：${l.name} ${num(l.vol, 1)} mL${(l.tint === '#8e4bb5' || l.tint === '#7c3fa8') ? '（紫红）' : ''}</span>`).join('')}</div>` : ''}`;
    })() : ''}
    ${v.satFor && (v.solids[v.satFor] || 0) > 0.02 && !satInfo(v) ? `<div class="kv"><span class="k">溶解状态</span><span class="v">底部有未溶解的固体</span></div>` : ''}
    ${(() => {
      const si = satInfo(v);
      if (!si) return '';
      const nm = (SP[si.k] && SP[si.k].n) || si.k;
      const sd = +(v.solids && v.solids[si.k] || 0).toFixed(1);
      const txt = si.left > 0.05
        ? `未饱和 · 还能再溶 <b>${si.left}</b> g（上限 ${si.max} g）`
        : `已饱和 · 上限 ${si.max} g${sd > 0.02 ? `（剩 ${sd} g）` : ''}`;
      return `<div class="kv"><span class="k">饱和度</span><span class="v" title="${nm}：${si.cur} g / 最多 ${si.max} g">${txt}</span></div>`;
    })()}
    ${v.kind === 'funnel' ? `<div class="kv"><span class="k">滤纸</span><span class="v">${v.paper ? '已垫好（用水润湿贴壁）' : '未垫'}</span></div>` : ''}
    ${v.kind === 'funnel' && Object.keys(v.residue || {}).length ? `<div class="kv"><span class="k">滤渣</span><span class="v">${Object.keys(v.residue).map(k => (SP[k] && SP[k].n) || (PROD[k] && PROD[k].n) || k).join('、')}</span></div>` : ''}
    ${v.phTest ? `<div class="kv"><span class="k">pH 试纸</span><span class="v"><i style="display:inline-block;width:14px;height:9px;border-radius:2px;vertical-align:-1px;margin-right:5px;background:${v.phTest.fill}"></i>≈ ${v.phTest.ph}（${v.phTest.name}）</span></div>` : ''}
    ${(() => {
      const els = electrodesOf(v);
      if (!els.length || v.kind === 'uwater') return '';
      const e = v.ely || { t: 0, cl2: 0, cu: 0 };
      return `<div class="kv"><span class="k">插入电极</span><span class="v">${els.length} 支（左 − 阴极 / 右 ＋ 阳极）</span></div>
      <div class="kv"><span class="k">直流电源</span><span class="v">${powerOn() ? '已就位' : '未放置'}</span></div>
      <div class="kv"><span class="k">电源状态</span><span class="v">${v.elyOn ? '⚡ 正在电解' : '未通电'}</span></div>
      ${v.ely ? `<div class="kv"><span class="k">电解时间</span><span class="v">${num(e.t, 0)} s</span></div>
      <div class="kv"><span class="k">阳极 Cl₂</span><span class="v">${num(e.cl2, 1)}（黄绿色气泡）</span></div>
      <div class="kv"><span class="k">阴极 Cu</span><span class="v">${num(e.cu, 1)}（红色固体）</span></div>` : ''}`;
    })()}
    ${v.kind === 'uwater' ? (() => {
      const w = v.wely || { t: 0, h2: 0, o2: 0 };
      const els = electrodesOf(v);
      return `<div class="kv"><span class="k">插入电极</span><span class="v">${els.length} 支（左 − / 右 ＋）</span></div>
      <div class="kv"><span class="k">直流电源</span><span class="v">${powerOn() ? '已就位' : '未放置'}</span></div>
      <div class="kv"><span class="k">电源状态</span><span class="v">${v.wElyOn ? '⚡ 正在通电电解' : '未通电'}</span></div>
      <div class="kv"><span class="k">通电时间</span><span class="v">${num(w.t, 0)} s</span></div>
      <div class="kv"><span class="k">阴极 H₂</span><span class="v">${num(w.h2, 1)} 份${v.gasTested && v.gasTested.h2 ? '（已检验：氢气）' : ''}</span></div>
      <div class="kv"><span class="k">阳极 O₂</span><span class="v">${num(w.o2, 1)} 份${v.gasTested && v.gasTested.o2 ? '（已检验：氧气）' : ''}</span></div>
      <div class="kv"><span class="k">体积比</span><span class="v">${w.o2 > 0.2 ? (w.h2 / w.o2).toFixed(2) + ' : 1' + (Math.abs(w.h2 / w.o2 - 2) < 0.15 ? '（≈ 2 : 1）' : '') : '尚无氧气'}</span></div>
      ${v.welyFull ? '<div class="kv warn"><span class="k">⚠ 提示</span><span class="v">两腿气体已收满，先开旋塞放出气体或检验后再继续</span></div>' : ''}`;
    })() : ''}
    ${(() => {
      const g = galvanicSetup();
      if (!g.ok || (g.znV !== v && g.cuV !== v)) return '';
      const isZn = g.znV === v;
      const c = g.cuV.cell;
      const on = !!g.cuV.cellOn;
      return `<div class="kv"><span class="k">装置</span><span class="v">原电池 · ${isZn ? '<b>锌半电池（负极）</b>' : '<b>铜半电池（正极）</b>'}</span></div>
      <div class="kv"><span class="k">盐桥</span><span class="v">已连通（KCl 饱和溶液）</span></div>
      <div class="kv"><span class="k">电动势</span><span class="v">${g.emf} V</span></div>
      <div class="kv"><span class="k">工作状态</span><span class="v">${on ? '🔵 正在放电（有电流）' : '开路，无电流'}</span></div>
      ${c ? `<div class="kv"><span class="k">放电时间</span><span class="v">${num(c.t, 0)} s</span></div>
      <div class="kv"><span class="k">电流</span><span class="v">${num(c.i, 0)} mA</span></div>
      <div class="kv"><span class="k">负极 Zn</span><span class="v">溶解 ${num(c.zn, 1)} 份（锌片变薄）</span></div>
      <div class="kv"><span class="k">正极 Cu</span><span class="v">析出 ${num(c.cu, 1)} 份（铜片变厚）</span></div>` : ''}`;
    })()}
    <div class="kv"><span class="k">外观</span><span class="v">${v.kind === 'fsep'
      ? ((v.layers || []).length > 1 ? '两层液体：' + (() => { const ls = layerSummary(v); const hasOrg = ls.some(l => l.tint === '#8e4bb5' || l.tint === '#7c3fa8'); return hasOrg ? '下层紫红色（含碘）、上层褪色' : (v.settled ? '已分层' : '混浊，两层未分开'); })() : '一层液体')
      : (v.vol > 0.5 ? st.note : (gases.length ? '瓶中气体：' + gases.map(k => SP[k].n).join('、') : (soli.length ? '固体' : '空')))}</span></div>
    ${sol.length ? `<div class="chips">${sol.map(k => `<span class="chip">${SP[k] ? SP[k].n : (PROD[k] ? PROD[k].n : k)}</span>`).join('')}</div>` : ''}
    ${gases.length ? `<div class="chips">${gases.map(k => `<span class="chip">通入 ${SP[k].n}</span>`).join('')}</div>` : ''}
    ${soli.length ? `<div class="chips">${soli.map(k => `<span class="chip solid">${SP[k].n} ${num(v.solids[k], 1)} g</span>`).join('')}</div>` : ''}
    ${pre.length ? `<div class="chips">${pre.map(k => `<span class="chip preci">${PROD[k].n} 沉淀</span>`).join('')}</div>` : ''}
    ${(() => {
      const rp = ionReport(v);
      if (!rp.any && !rp.fake.length) return '';
      return `<div class="kv"><span class="k">离子检验</span><span class="v">${rp.any
        ? '已检出 ' + rp.ions.map(x => '<b>' + x.ion + '</b>').join('、')
        : '有白色沉淀，但还不能定性'}</span></div>
      ${rp.ions.map(x => `<div class="kv"><span class="k">${x.ion}</span><span class="v">${x.ev}</span></div>`).join('')}
      ${rp.fake.length ? `<div class="kv warn"><span class="k">⚠ 假象</span><span class="v">${rp.fake.join('；')}</span></div>` : ''}`;
    })()}
    <div class="insp-actions">
      ${inCell || v.kind === 'uwater' ? '' : (v.kind === 'funnel' || v.kind === 'cylinder' || v.kind === 'fsep' || v.kind === 'burette' ? '' : `<button class="btn sm ${v.heating ? '' : 'primary'}" data-act="lamp">${v.heating ? '🔥 正在加热' : '🔥 放酒精灯加热'}</button>`)}
      ${v.kind === 'spoon' ? `<button class="btn sm primary" data-act="igniteAir">🔥 在空气中点燃</button>` : ''}
      ${v.kind === 'gasjar' && !v.inverted ? `<button class="btn sm primary" data-act="topple">🔄 倒扣进水里（排水法）</button>` : ''}
      ${v.kind === 'gasjar' && !v.inverted ? `<button class="btn sm" data-act="cover">${v.covered ? '🪟 移开玻璃片' : '🪟 盖玻璃片'}</button>` : ''}
      ${v.kind === 'gasjar' && v.inverted ? `<button class="btn sm" data-act="untopple">⬆ 取出正放</button>` : ''}
      ${v.kind === 'trough' ? `<button class="btn sm primary" data-act="fillwater">💧 注满水</button>` : ''}
      ${v.kind === 'funnel' ? `<button class="btn sm ${v.paper ? '' : 'primary'}" data-act="paper">${v.paper ? '🧻 取下滤纸' : '🧻 垫滤纸'}</button>` : ''}
      ${v.kind === 'funnel' && v.paper ? `<button class="btn sm primary" data-act="filter">🚰 过滤</button>` : ''}
      ${v.gas || v.gasType ? `<button class="btn sm" data-act="smstick">🕯 插入带火星木条</button>` : ''}
      ${v.vol > 0.5 ? `<button class="btn sm" data-act="ph">🧪 pH 试纸</button>` : ''}
      ${inCell || v.kind === 'uwater' ? '' : (v.kind !== 'funnel' && v.kind !== 'burette' && v.kind !== 'cflask' && v.kind !== 'cylinder' && v.kind !== 'fsep' ? `<button class="btn sm" data-act="qadd" data-id="hno3">＋稀硝酸</button>
      <button class="btn sm" data-act="qadd" data-id="agno3">＋AgNO₃</button>
      <button class="btn sm" data-act="qadd" data-id="bacl2">＋BaCl₂</button>` : '')}
      ${v.kind === 'burette' ? `<button class="btn sm primary" data-act="bfill" data-id="naoh">装 NaOH 标准液</button>
      <button class="btn sm" data-act="bfill" data-id="hcl">装盐酸标准液</button>
      <button class="btn sm" data-act="cock">${v.cocked ? '🔒 关闭旋塞' : '🔓 打开旋塞'}</button>
      <button class="btn sm" data-act="tit" data-ml="5">快放 5 mL</button>
      <button class="btn sm" data-act="tit" data-ml="1">慢放 1 mL</button>
      <button class="btn sm" data-act="tit" data-n="5">滴 5 滴</button>
      <button class="btn sm" data-act="tit" data-n="1">滴 1 滴</button>
      <button class="btn sm" data-act="tit" data-n="0.5">加半滴</button>` : ''}
      ${v.kind !== 'uwater' && electrodesOf(v).length >= 2 ? `<button class="btn sm primary" data-act="ely" data-sec="10">⚡ 电解 10 s</button>
      <button class="btn sm" data-act="ely" data-sec="30">⚡ 电解 30 s</button>
      <button class="btn sm" data-act="elyStop">⏹ 断开电源</button>` : ''}
      ${v.kind === 'uwater' ? `<button class="btn sm primary" data-act="wely" data-sec="10">⚡ 通电 10 s</button>
      <button class="btn sm" data-act="wely" data-sec="30">⚡ 通电 30 s</button>
      <button class="btn sm" data-act="welyStop">⏹ 断开电源</button>
      <button class="btn sm" data-act="wtest" data-gas="h2">🕯 点燃检验 H₂</button>
      <button class="btn sm" data-act="wtest" data-gas="o2">🪵 带火星木条检验 O₂</button>` : ''}
      ${(() => {
        const g = galvanicSetup();
        if (!g.ok || g.znV !== v) return '';
        return `<button class="btn sm primary" data-act="gv" data-sec="10">🔵 放电 10 s</button>
      <button class="btn sm" data-act="gv" data-sec="30">🔵 放电 30 s</button>
      <button class="btn sm" data-act="gvStop">⏹ 断开电路</button>`;
      })()}
      ${v.kind === 'fsep' ? `<button class="btn sm primary" data-act="shake">🌀 振荡萃取</button>
      <button class="btn sm" data-act="settle">⏳ 静置分层</button>
      <button class="btn sm" data-act="lower">⬇ 放出下层液体</button>
      <button class="btn sm" data-act="upper">⬆ 倒出上层液体</button>
      <button class="btn sm" data-act="fstop">${v.stoppered ? '取下上口塞' : '塞上上口塞'}</button>` : ''}
      <button class="btn sm primary" data-act="pour" ${v.vol > 0.5 ? '' : 'disabled'}>倒入其他容器</button>
      ${v.kind === 'cylinder' ? `<button class="btn sm ${(v.eye || 'level') === 'level' ? 'primary' : ''}" data-act="eye" data-eye="level">👁 平视读数</button>
      <button class="btn sm ${v.eye === 'up' ? 'primary' : ''}" data-act="eye" data-eye="up">👁 仰视读数</button>
      <button class="btn sm ${v.eye === 'down' ? 'primary' : ''}" data-act="eye" data-eye="down">👁 俯视读数</button>` : ''}
      ${v.kind === 'cflask' ? `<button class="btn sm primary" data-act="cfApprox">加蒸馏水到接近刻度</button>
      <button class="btn sm" data-act="cfDrip">胶头滴管定容（1 滴）</button>
      <button class="btn sm" data-act="cfExact">正好到刻度线</button>
      <button class="btn sm" data-act="cfEye" data-eye="up">👁 仰视定容</button>
      <button class="btn sm" data-act="cfEye" data-eye="down">👁 俯视定容</button>
      <button class="btn sm primary" data-act="cfShake">🔄 摇匀</button>` : ''}
      <button class="btn sm" data-act="rotate">旋转 15°</button>
      ${v.kind === 'funnel' || v.kind === 'cylinder' || v.kind === 'burette' || v.kind === 'cflask' ? '' : `<button class="btn sm" data-act="dilute">加水稀释</button>
      <button class="btn sm" data-act="conc" data-c="0.5">0.5 mol/L</button>
      <button class="btn sm" data-act="conc" data-c="1">1 mol/L</button>
      <button class="btn sm" data-act="conc" data-c="2">2 mol/L</button>`}
      <button class="btn sm" data-act="empty">倒空洗净</button>
      <button class="btn sm danger" data-act="remove">移出台面</button>
    </div>
    <div class="hint-box">${inCell
      ? '这是<b>原电池</b>的一个半电池：' + (gCell.znV === v
        ? '<b>负极</b>（锌片插在 ZnSO₄ 里）。锌比铜活泼，<b>Zn − 2e⁻ → Zn²⁺</b>，锌片不断溶解变薄，把电子交给外电路。'
        : '<b>正极</b>（铜片插在 CuSO₄ 里）。溶液中的 <b>Cu²⁺ + 2e⁻ → Cu</b>，在铜片表面析出红色铜，蓝色逐渐变浅。')
        + '两杯之间必须有<b>盐桥</b>（两头都插进液面以下）才能持续放电：K⁺ 移向铜半电池、Cl⁻ 移向锌半电池，中和两侧积累的电荷。'
      : v.kind === 'uwater'
      ? '电解器（U 形管）用来<b>电解水</b>：两腿各插一支石墨电极、接上直流电源后通电。阴极（接 −）收 <b>H₂</b>、阳极（接 ＋）收 <b>O₂</b>，气体把两腿液面往下压，读数看腿上的刻度。收满后开尖嘴旋塞检验：<b>点燃有淡蓝色火焰（或爆鸣声）</b>的是氢气；<b>带火星木条复燃</b>的是氧气。两条腿气柱高度比应当稳定在 <b>2 : 1</b>。'
      : v.kind === 'cflask'
      ? '容量瓶<b>只用来配制确定浓度的溶液</b>，不能加热、不能长期存放、更不能直接溶解固体。加水到<b>接近</b>刻度线后改用<b>胶头滴管</b>逐滴加到<b>凹液面最低处与刻度线相切</b>，然后盖塞<b>倒转摇匀</b>。定容时<b>仰视</b>刻度线会加水偏多，浓度<b>偏低</b>；<b>俯视</b>则加少，浓度<b>偏高</b>。'
      : v.kind === 'spoon'
      ? '燃烧匙只能放<b>少量固体</b>。先先在药品库点药品加到勺里，再点「🔥 在空气中点燃」，观察火焰颜色与生成物。'
      : v.kind === 'trough'
      ? '水槽用于<b>排水法集气</b>：先点「💧 注满水」，再用集气瓶的「🔄 倒扣进水里」，最后把导管口对准瓶口。'
      : v.kind === 'gasjar'
      ? '集气瓶可以<b>倒扣进水槽</b>用排水法收集气体，也可以正放用向上排空气法；插入带火星的木条可检验氧气。'
      : v.kind === 'burette'
      ? '滴定管的刻度 <b>0 在最上面</b>，往下数字变大：读数越大，说明放出的液体越多。装液前先关旋塞，把标准液灌到 0 刻度；滴定时先快放，接近终点再改成<b>逐滴 / 半滴</b>，锥形瓶里的酚酞出现<b>浅红色且半分钟不褪色</b>就是终点，立即关闭旋塞读数。'
      : v.kind === 'fsep'
      ? '分液漏斗用来<b>萃取和分液</b>：先倒入碘水，再加<b>四氯化碳</b>（密度比水大，在下层）；塞紧上口塞后「🌀 振荡萃取」，碘被四氯化碳"抢"过去，水层褪色、下层变紫红；「⏳ 静置分层」后旋开旋塞从<b>下口</b>放出下层，上层从<b>上口</b>倒出。'
      : '把<b>酒精灯</b>拖到容器正下方即可加热，沸腾时会持续产生气泡。'}</div>`;
  bindInsp(box, v);
}

/* 一键把酒精灯摆到某个容器正下方（和手拖酒精灯等价，lampUnder 会照常判定） */
function lampPlace(vid) {
  const v = C.items.find(x => x.id === vid);
  if (!v || !VESSELS[v.kind]) return null;
  let lamp = C.items.find(x => x.kind === 'lamp');
  if (!lamp) lamp = addItem('lamp');
  const G = VESSELS[v.kind];
  if (v.kind === 'dish') {
    /* 蒸发皿太矮，直接压在灯上会整只被火焰吃掉：先把皿架到灯上方，灯落在台面 */
    v.y = Math.max(20, 468 - LAMP.h - G.h - 8);
    v.x = clamp(v.x, 8, 640 - G.w);
    lamp.x = clamp(v.x + G.w / 2 - 33, 8, 630);
    lamp.y = 468 - LAMP.h;
  } else if (v.kind === 'tube' || v.kind === 'distflask' || v.kind === 'flask' || v.kind === 'beaker') {
    /* 试管 / 烧瓶 / 烧杯都不能立在台面上直接烧：架高后让底部悬在火焰上方（底下垫石棉网的位置同步跟随） */
    v.y = Math.max(20, 468 - LAMP.h - G.h + 40);
    v.x = clamp(v.x, 8, 640 - G.w);
    C.items.forEach(g => {
      if (g.kind !== 'gauze') return;
      if (g.under !== v.id) return;
      g.x = clamp(v.x + G.w / 2 - 52, 4, 636);
      g.y = v.y + G.baseY + 2;
    });
    lamp.x = clamp(v.x + G.w / 2 - 33, 8, 630);
    lamp.y = 468 - LAMP.h;
  } else {
    lamp.x = clamp(v.x + G.w / 2 - 33, 8, 630);
    lamp.y = clamp(v.y + G.baseY - 22, 6, 468 - LAMP.h);
  }
  v.heating = true;
  logIt('hot', '把<b>酒精灯</b>移到<b>' + G.name + '</b>正下方开始加热');
  toast('酒精灯已就位，正在加热…');
  return { x: lamp.x, y: lamp.y };
}

function bindInsp(box, v) {
  box.querySelectorAll('button').forEach(b => {
    b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'close') { C.sel = null; renderChem(); renderInspector(); }
      if (act === 'ph') {
        const r = phPaper(v);
        if (!r) { toast('容器里还没有可以测的溶液'); return; }
        v.phTest = r;
        const judge = r.kind === 'acid' ? '酸性' : r.kind === 'base' ? '碱性' : '中性';
        logIt('color', `用 pH 试纸测<b>${VESSELS[v.kind].name}</b>里的溶液，试纸显<b>${r.name}</b>，pH ≈ <b>${r.ph}</b>，溶液显<b>${judge}</b>`, r.why);
        toast(`pH ≈ ${r.ph}（${r.name}），${judge}`);
        renderChem(); renderInspector();
      }
      if (act === 'smstick') {
        const g = v.gasType || 'o2';
        v.smTest = g;
        const gn = SP[g] ? SP[g].n : g.toUpperCase();
        if (g === 'o2') {
          v.glowT = 6;
          logIt('gas', `把带火星的木条伸入<b>${VESSELS[v.kind].name}</b>，木条<b>复燃</b>，说明收集到的气体是<b>氧气</b>`, 'O₂ 支持燃烧：带火星木条复燃');
          toast('木条复燃 —— 这是氧气');
        } else {
          v.glowT = 0;
          logIt('', `把带火星的木条伸入<b>${VESSELS[v.kind].name}</b>，木条<b>熄灭</b>，说明不是氧气（是${gn}）`, `${gn} 不支持燃烧`);
          toast('木条熄灭 —— 不是氧气');
        }
        renderChem(); renderInspector();
      }
      if (act === 'lamp') {
        if (v.heating) { logIt('hot', `<b>${VESSELS[v.kind].name}</b>还在酒精灯上加热`); toast('已经在加热了，把酒精灯拖走就会停止'); return; }
        lampPlace(v.id);
        renderChem(); renderInspector();
      }
      if (act === 'igniteAir') {
        igniteAir(v);
        renderChem(); renderInspector();
      }
      if (act === 'weigh') {
        const r = balanceReading(v);
        v.read = r;
        v.weighNo = (v.weighNo || 0) + 1;
        if (!v.reads) v.reads = [];
        v.reads.push(r);
        logIt('', `天平示数：<b>${num(r, 1)} g</b>（第 ${v.weighNo} 次称量，含所有器皿与药品）`, '');
        toast(`天平示数 ${num(r, 1)} g`);
        renderChem(); renderInspector();
      }
      if (act === 'topple') {
        /* 排水法：把集气瓶灌满水倒扣进水槽（瓶口朝下） */
        const GG = VESSELS[v.kind];
        const tr = C.items.filter(x => x.kind === 'trough').sort((a, b) =>
          Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0];
        if (!tr) { toast('先取一个水槽放到台面上'); return; }
        if (tr.vol < 30) { toast('水槽里水太少，先给水槽注满水'); return; }
        v.inverted = true;
        v.vol = GG.cap; v.solutes = {}; v.solids = {}; v.precip = {}; v.gas = false; v.gasType = null;
        v.fullLogged = false; v.gasLogged = false;
        v.x = clamp(tr.x + (168 - GG.w) / 2, tr.x + 6, tr.x + 150 - GG.w);
        v.y = tr.y - 10;
        logIt('', `把<b>集气瓶</b>灌满水后<b>倒扣</b>进水槽里，瓶口朝下准备收集气体`);
        renderChem(); renderInspector();
      }
      if (act === 'untopple') {
        v.inverted = false;
        v.vol = 0; v.solutes = {}; v.precip = {};
        const had = v.gasType;
        logIt('gas', `把<b>集气瓶</b>从水槽里取出正放，瓶内收集到的气体是<b>${had && SP[had] ? SP[had].n : '空气'}</b>`);
        renderChem(); renderInspector();
      }
      if (act === 'fillwater') {
        const GG = VESSELS[v.kind];
        v.vol = GG.cap;
        v.solutes = { h2o: GG.cap };
        logIt('', '向<b>水槽</b>中注满水');
        renderChem(); renderInspector();
      }
      if (act === 'cover') {
        v.covered = !v.covered;
        logIt(v.covered ? 'gas' : '', v.covered
          ? '用<b>玻璃片</b>盖住集气瓶口，防止收集到的气体逸散'
          : '把<b>玻璃片</b>从集气瓶口移开');
        renderChem(); renderInspector();
      }
      if (act === 'eye') {
        const e = b.dataset.eye || 'level';
        v.eye = e;
        const rd = cylRead(v);
        logIt('', e === 'level'
          ? `视线与量筒内<b>凹液面最低处</b>保持水平，读到 <b>${rd.read} mL</b>（这是正确读数）`
          : (e === 'up'
            ? `眼睛在液面<b>下方仰视</b>刻度线，读到的体积<b>偏小</b>（偏小约 ${Math.abs(rd.err)} mL），实际液体比读数多`
            : `眼睛在液面<b>上方俯视</b>刻度线，读到的体积<b>偏大</b>（偏大约 ${rd.err} mL），实际液体比读数少`));
        toast(e === 'level' ? '平视：读数 ' + rd.read + ' mL' : (e === 'up' ? '仰视：读数偏小' : '俯视：读数偏大'));
        renderChem(); renderInspector();
      }
      if (act === 'paper') {
        v.paper = !v.paper;
        if (!v.paper) { v.residue = {}; }
        logIt('', v.paper
          ? '把圆形滤纸对折两次成扇形，放入<b>漏斗</b>并用蒸馏水润湿，使它紧贴漏斗内壁（不留气泡）'
          : '把<b>滤纸</b>从漏斗上取下来');
        renderChem(); renderInspector();
      }
      if (act === 'filter') {
        const r = doFilter(v);
        if (r.err === 'no_paper') { toast('先在漏斗里垫一张滤纸'); return; }
        if (r.err === 'no_dst') { toast('漏斗下面要放一个承接滤液的容器（烧杯/锥形瓶）'); return; }
        if (r.err === 'no_src') { toast('没有找到可以过滤的浑浊液体（先做一个有沉淀的容器）'); return; }
        if (r.err === 'dst_full') { toast('下面的容器快满了，换个容器'); return; }
        const stirred = C.items.some(x => x.kind === 'rod' && x.host === v.id);
        logIt('', `把<b>${VESSELS[r.src.kind].name}</b>里的浑浊液${stirred ? '用<b>玻璃棒</b>引流，' : ''}沿漏斗内壁慢慢倒入<b>漏斗</b>，滤纸上留下<b>${r.residue.join('、')}</b>，${num(r.move, 0)} mL 清澈的滤液顺着漏斗颈流进<b>${VESSELS[r.dst.kind].name}</b>`,
          '过滤：分离不溶性固体和液体');
        if (!stirred) logIt('hot', '倒液体时没有用<b>玻璃棒引流</b>，液体容易溅出、冲破滤纸——过滤时应当用玻璃棒引流');
        toast('过滤完成，滤液已流进下方容器');
        C.sel = v.id;
        renderChem(); renderInspector();
      }
      if (act === 'pour') { C.pour = v.id; C.pick = null; refreshPickUI(); setStatus('请点击要倒入的目标容器（Esc 取消）'); }
      if (act === 'rotate') { v.rot = ((v.rot || 0) + 15) % 360; renderChem(); }
      if (act === 'conc') {
        const c = parseFloat(b.dataset.c) || 1;
        v.conc = c;
        logIt('', `调节<b>${VESSELS[v.kind].name}</b>中溶液浓度为 ${c.toFixed(1)} mol/L`);
        renderChem(); renderInspector();
        toast('溶液浓度已调节为 ' + c.toFixed(1) + ' mol/L');
      }
      if (act === 'dilute') {
        const G = VESSELS[v.kind];
        if (v.vol >= G.cap - 0.5) { toast('容器已满，无法加水'); return; }
        const old = Math.max(0.5, v.vol);
        v.vol = Math.min(G.cap, v.vol + 10);
        v.conc = Math.max(0.05, (v.conc || 1) * old / v.vol);   /* 加水稀释：浓度按体积比下降 */
        v.phTest = null;                                        /* 稀释后要重新测 pH */
        logIt('', `向<b>${G.name}</b>中加入蒸馏水稀释，浓度变为 ${v.conc.toFixed(2)} mol/L`);
        react(v); renderInspector();
      }
      if (act === 'empty') {
        v.vol = 0; v.solutes = {}; v.solids = {}; v.precip = {}; v.boiling = false; v.gas = false; v.fired = {};
        logIt('', `<b>${v.kind === 'lamp' ? '酒精灯' : VESSELS[v.kind].name}</b>被倒空、洗净`);
        renderChem(); renderInspector();
      }
      if (act === 'linkA' || act === 'linkB') {
        C.linkEnd = act === 'linkA' ? 'a' : 'b';
        C.linkHose = v.id;
        setStatus('请点击要连接这一端的<b>容器</b>（Esc 取消）');
        toast('点击一个容器，把导管这一端接上去');
      }
      if (act === 'unlink') {
        v.a = null; v.b = null; v.flow = 0;
        logIt('', '<b>导管</b>两端已断开');
        renderChem(); renderInspector();
      }
      if (act === 'unstop') { v.host = null; renderChem(); renderInspector(); }
      if (act === 'autostop') {
        let best = null, bd = 1e9;
        C.items.forEach(o => {
          if (!VESSELS[o.kind]) return;
          const p = portOf(o);
          const d = Math.hypot(p.x - (v.x + RIG.stopper.w / 2), p.y - (v.y + 6));
          if (d < bd) { bd = d; best = o; }
        });
        if (!best) { toast('台面上还没有可以塞的容器'); return; }
        v.host = best.id;
        logIt('', `把<b>橡皮塞</b>塞在<b>${nameOf(best.kind)}</b>口上`);
        renderChem(); renderInspector();
      }
      if (act === 'insert') {
        let best = null, bd = 1e9;
        C.items.forEach(o => {
          if (!VESSELS[o.kind]) return;
          const d = Math.hypot(o.x + VESSELS[o.kind].w / 2 - (v.x + RIG.rod.w / 2), o.y + VESSELS[o.kind].baseY / 2 - (v.y + RIG.rod.baseY / 2));
          if (d < bd) { bd = d; best = o; }
        });
        if (!best) { toast('台面上还没有可以搅拌的容器'); return; }
        v.host = best.id;
        logIt('', `把<b>玻璃棒</b>插进<b>${nameOf(best.kind)}</b>里`);
        renderChem(); renderInspector();
      }
      if (act === 'lift') {
        v.host = null; v.stirT = 0;
        logIt('', '把<b>玻璃棒</b>从容器里取出来');
        renderChem(); renderInspector();
      }
      if (act === 'stir') {
        const host = v.host ? C.items.find(x => x.id === v.host) : null;
        if (!host) { toast('先把玻璃棒插进容器里'); return; }
        const r = stir(host, v);
        const nm = VESSELS[host.kind].name;
        if (r && r.dissolved.length) {
          logIt('', `用<b>玻璃棒</b>不断搅拌<b>${nm}</b>里的液体，<b>${r.dissolved.join('、')}</b>很快溶解，固体消失`);
        } else if (host.vol > 0.5) {
          logIt('', `用<b>玻璃棒</b>搅拌<b>${nm}</b>里的液体，受热与浓度更均匀${host.heating ? '，能防止局部过热暴沸' : ''}`);
        } else {
          logIt('', `用<b>玻璃棒</b>在空容器里搅了搅，什么也没发生（先在容器里加液体和药品）`);
        }
        renderChem(); if (C.sel !== null) renderInspector();
      }
      if (act === 'suck') {
        const src = nearestVessel(v, o => (o.vol || 0) >= 0.1);
        if (!src) { toast('附近没有盛着液体的容器，把滴管拖到它旁边再吸取'); return; }
        const r = suck(v, src);
        if (r && r.err) { toast(r.err === 'no_liq' ? '容器里液体太少，吸不上来' : '吸不了，换个容器试试'); return; }
        renderChem(); renderInspector();
      }
      if (act === 'drip') {
        const dst = nearestVessel(v, o => (o.vol || 0) < VESSELS[o.kind].cap - 0.01);
        if (!dst) { toast('附近没有可以接液体的容器'); return; }
        const n = +(b.dataset.n || 1);
        const r = drip(v, dst, n);
        if (r && r.err) {
          toast(r.err === 'empty' ? '滴管里没有液体，先吸取' : r.err === 'dst_full' ? '目标容器已经装满了' : '滴不进去');
          return;
        }
        if (r) toast(`滴入 ${r.drops} 滴 · ${nameOf(dst.kind)}里现有 ${num(r.dstVol, 2)} mL`);
        renderChem(); renderInspector();
      }
      if (act === 'dripAll') {
        const dst = nearestVessel(v, o => (o.vol || 0) < VESSELS[o.kind].cap - 0.01);
        if (!dst) { toast('附近没有可以接液体的容器'); return; }
        const r = dropAll(v, dst);
        if (r && r.err) { toast('滴管里没有液体，先吸取'); return; }
        if (r) toast(`全部滴入 ${r.drops} 滴 · ${nameOf(dst.kind)}里现有 ${num(r.dstVol, 2)} mL`);
        renderChem(); renderInspector();
      }
      if (act === 'grip') {
        const isClamp = v.kind === 'clamp';
        const host = nearestVessel(v, o => isClamp ? o.kind === 'tube' : (o.kind === 'dish' || o.kind === 'spoon'));
        if (!host) { toast(isClamp ? '附近没有试管，把试管夹拖到试管旁' : '附近没有蒸发皿或燃烧匙'); return; }
        if (host.clampId) { toast('这件容器已经被夹住了'); return; }
        v.hold = host.id; host.clampId = v.id;
        if (isClamp) logIt('', `用<b>试管夹</b>夹住<b>试管</b>的<b>中上部</b>（距管口约 1/3 处），手握住木柄，手指不要接触金属夹口`);
        else logIt('hot', `用<b>坩埚钳</b>夹住灼热的<b>${nameOf(host.kind)}</b>，夹稳后再移动`);
        renderChem(); renderInspector();
      }
      if (act === 'ungrip') {
        const host = v.hold ? C.items.find(x => x.id === v.hold) : null;
        if (host) host.clampId = null;
        v.hold = null;
        logIt('', `松开<b>${v.kind === 'clamp' ? '试管夹' : '坩埚钳'}</b>`);
        renderChem(); renderInspector();
      }
      if (act === 'therm') {
        const pos = b.dataset.pos === 'vapor' ? 'vapor' : 'liquid';
        const host = nearestVessel(v, null, 320);
        if (!host) { toast('附近没有可以插温度计的容器'); return; }
        const HG = VESSELS[host.kind];
        const tgt = pos === 'vapor' ? (host.kind === 'distflask' ? 34 : 22) : HG.baseY * 0.45;
        v.host = host.id; v.pos = pos;
        v.x = clamp(host.x + HG.w / 2 - 8, 4, 640);
        v.y = clamp(host.y + tgt - 140, 4, 464 - RIG.thermo.h);
        if (pos === 'vapor') {
          logIt('', host.kind === 'distflask'
            ? '把<b>温度计</b>的水银球放到<b>支管口</b>位置：蒸馏时它测的是<b>蒸气</b>温度，读数稳定在酒精的沸点 78 ℃ 左右'
            : `把<b>温度计</b>的水银球悬在<b>${nameOf(host.kind)}</b>液面上方，测的是液面上方的蒸气（气体）温度`);
        } else {
          logIt('', `把<b>温度计</b>的水银球浸没在<b>${nameOf(host.kind)}</b>里的液体中，测的是<b>液体</b>温度`);
        }
        renderChem(); renderInspector();
      }
      if (act === 'thermOut') {
        v.host = null;
        logIt('', '把<b>温度计</b>从容器里取出来');
        renderChem(); renderInspector();
      }
      if (act === 'gauzeOn') {
        const host = nearestVessel(v, o => o.kind === 'distflask' || o.kind === 'flask' || o.kind === 'beaker' || o.kind === 'dish', 320);
        if (!host) { toast('附近没有需要垫石棉网的容器'); return; }
        const HG = VESSELS[host.kind];
        v.under = host.id;
        v.x = clamp(host.x + HG.w / 2 - 52, 4, 636);
        v.y = clamp(host.y + HG.baseY + 2, 4, 464 - RIG.gauze.h);
        logIt('', `把<b>石棉网</b>垫在<b>${nameOf(host.kind)}</b>和火焰之间：火焰集中在一点的热量被<b>摊开</b>，容器受热更均匀`);
        renderChem(); renderInspector();
      }
      if (act === 'gauzeOff') {
        v.under = null;
        logIt('', '把<b>石棉网</b>从容器下面抽走');
        renderChem(); renderInspector();
      }
      if (act === 'condA') {
        const src = C.items.filter(x => x.kind === 'distflask')
          .sort((p, q) => Math.hypot(p.x - v.x, p.y - v.y) - Math.hypot(q.x - v.x, q.y - v.y))[0];
        if (!src) { toast('台面上还没有蒸馏烧瓶'); return; }
        v.a = src.id;
        logIt('', '把<b>冷凝管</b>的左端接到<b>蒸馏烧瓶</b>的支管上，蒸气沿内管流进冷凝管');
        renderChem(); renderInspector();
      }
      if (act === 'condB') {
        const dst = C.items.filter(x => VESSELS[x.kind] && x.kind !== 'distflask' && x.id !== v.a)
          .sort((p, q) => Math.hypot(p.x - v.x, p.y - v.y) - Math.hypot(q.x - v.x, q.y - v.y))[0];
        if (!dst) { toast('台面上没有可以接馏出液的容器'); return; }
        v.b = dst.id; v.recv = 0;
        logIt('', `冷凝管的下端接到<b>${nameOf(dst.kind)}</b>，馏出液会滴进里面`);
        renderChem(); renderInspector();
      }
      if (act === 'condClear') {
        v.a = null; v.b = null; v.recv = 0;
        logIt('', '<b>冷凝管</b>两端已断开');
        renderChem(); renderInspector();
      }
      if (act === 'bfill') {
        const id = b.dataset.id || 'naoh';
        const r = buretteFill(v, id);
        if (r.err === 'cock_open') { toast('装液前先关闭旋塞，否则液体全漏下去'); logIt('warn', '⚠ 装标准液前要把<b>旋塞关闭</b>，否则溶液会直接从下端流走'); return; }
        if (r.err === 'bad_agent') { toast('这种药品不能装进滴定管'); return; }
        logIt('', `关闭旋塞，把<b>${SP[id].n}</b>灌进<b>滴定管</b>到 <b>0 刻度</b>；先放出少量液体润洗 2～3 次，再正式装液，尖嘴处不能留气泡`,
          '滴定管刻度 0 在上方，读数从上往下增大');
        toast('滴定管已装到 0 刻度，读数 0.00 mL');
        renderChem(); renderInspector();
      }
      if (act === 'cock') {
        v.cocked = !v.cocked;
        logIt('', v.cocked ? '打开<b>滴定管</b>的旋塞，开始放液' : '关闭<b>滴定管</b>旋塞，停止放液');
        renderChem(); renderInspector();
      }
      if (act === 'tit') {
        const ml = parseFloat(b.dataset.ml || '0');
        const n = parseFloat(b.dataset.n || '0');
        const isDrops = !ml;
        const dst = C.items.filter(x => VESSELS[x.kind] && x.id !== v.id && x.y > v.y + 20
          && Math.abs(x.x + VESSELS[x.kind].w / 2 - (v.x + 15)) < 90)
          .sort((a, b2) => a.y - b2.y)[0]
          || nearestVessel(v, o => o.kind !== 'burette', 320);
        const r = buretteDrop(v, dst, isDrops ? n : ml, isDrops);
        if (r.err === 'cock_closed') { toast('先打开旋塞'); return; }
        if (r.err === 'empty') { toast('滴定管里没有液体，先装标准液'); return; }
        if (r.err === 'no_dst') { toast('滴定管下面要放一个锥形瓶盛待测液'); return; }
        if (r.err === 'dst_full') { toast('下面的容器装不下了'); return; }
        const nm = VESSELS[dst.kind].name;
        const ph = phOf(dst);
        const pink = has(dst, 'phenol') && ph && ph.kind === 'base';
        if (isDrops && n <= 0.5) logIt('', `用滴定管滴入<b>半滴</b>（约 0.02 mL）：把管尖靠在瓶壁上，再用洗瓶冲下去`);
        else logIt('', `滴定管放出 ${num(r.added, 2)} mL，读数为 <b>${r.read.toFixed(2)} mL</b>，液滴落入<b>${nm}</b>`,
          ph && ph.kind === 'acid' ? '溶液仍显酸性，酚酞无色' : (pink ? '溶液显碱性，酚酞变红——到达滴定终点' : ''));
        if (pink && !v.endLogged) {
          v.endLogged = true;
          logIt('color', `<b>${nm}</b>里的无色酚酞<b>变成浅红色</b>，且半分钟内不褪色：到达<b>滴定终点</b>，立即关闭旋塞并读数 V = ${r.read.toFixed(2)} mL`,
            'c(待测) = c(标准) × V(标准) / V(待测)');
          toast('到达终点！记录读数 ' + r.read.toFixed(2) + ' mL');
        } else {
          toast(`已放出 ${num(r.added, 2)} mL，读数 ${r.read.toFixed(2)} mL`);
        }
        renderChem(); renderInspector();
      }
      if (act === 'cfApprox' || act === 'cfDrip' || act === 'cfExact') {
        const mode = act === 'cfApprox' ? 'approx' : act === 'cfDrip' ? 'drip' : 'exact';
        const r = flaskFill(v, mode);
        if (r.err === 'near') { toast('已经接近刻度线了，改用胶头滴管逐滴加'); return; }
        if (r.err === 'over') { toast('液面已经超过刻度线，只能重新配制'); return; }
        if (mode === 'drip') logIt('', `用<b>胶头滴管</b>向<b>容量瓶</b>中逐滴加蒸馏水，液面 ${num(r.vol, 2)} mL`);
        else if (mode === 'exact') logIt('', `加到<b>刻度线</b>：凹液面最低处与瓶颈上的刻度线相切（${num(r.vol, 2)} mL）`);
        else logIt('', `沿玻璃棒向<b>容量瓶</b>中加水到<b>接近刻度线</b>（${num(r.vol, 2)} mL），不要一次加满`);
        if (r.over) logIt('warn', '⚠ 液面已<b>高于刻度线</b>：水加多了，溶液体积偏大，浓度<b>偏低</b>，只能倒掉重配');
        renderChem(); renderInspector();
      }
      if (act === 'cfEye') {
        const eye = b.dataset.eye;
        const r = flaskEye(v, eye);
        logIt(eye === 'up' ? 'warn' : 'warn', eye === 'up'
          ? `定容时<b>仰视</b>刻度线：眼看液面"正好"，实际液面已<b>高于</b>刻度（${r.vol} mL），浓度偏低`
          : `定容时<b>俯视</b>刻度线：眼看液面"正好"，实际液面还<b>没到</b>刻度（${r.vol} mL），浓度偏高`);
        renderChem(); renderInspector();
      }
      if (act === 'cfShake') {
        const r = flaskShake(v);
        if (r.err === 'not_full') { toast('先定容到刻度线，再摇匀'); return; }
        logIt('', `盖好瓶塞，用食指顶住塞子、另一手托住瓶底，<b>倒转摇匀</b>：溶液浓度 ${num(r.c, 4)} mol/L`);
        renderChem(); renderInspector();
      }
      if (act === 'pipRinse') {
        v.rinsed = true;
        logIt('', `用<b>待测液</b>把<b>移液管</b>润洗 2～3 次（既不润洗会稀释、用蒸馏水润洗又会稀释，都不行）`);
        renderInspector();
      }
      if (act === 'pipFill') {
        const src = nearestVessel(v, o => o.kind !== 'cflask' && (o.vol || 0) >= 26, 360);
        const r = pipFill(v, src, 25);
        if (r.err === 'src_short') { toast('待测液不够 25 mL'); return; }
        if (r.err === 'no_src') { toast('旁边要先放一杯待测液'); return; }
        logIt('', `用洗耳球把待测液吸进<b>移液管</b>，液面升到刻度线以上，再缓缓放出到<b>凹液面最低处与刻度线相切</b>：准确移取 25.00 mL`);
        renderChem(); renderInspector();
      }
      if (act === 'pipOut') {
        const dst = nearestVessel(v, o => o.kind === 'cflask', 360);
        const r = pipDeliver(v, dst);
        if (r.err === 'empty') { toast('移液管里没有液体'); return; }
        if (r.err === 'dst_full') { toast('容量瓶装不下了'); return; }
        logIt('', `移液管<b>垂直悬空</b>伸入容量瓶口，让液体自然流下（管尖残留液<b>不能吹</b>）：${num(r.moved, 2)} mL 全部转入，容量瓶里现为 ${num(r.vol, 2)} mL`);
        renderChem(); renderInspector();
      }
      if (act === 'pipDrop') {
        v.pip = null;
        logIt('', '把<b>移液管</b>里剩下的液体排空');
        renderChem(); renderInspector();
      }
      if (act === 'ely') {
        const r = electrolyze(v, +b.dataset.sec || 10);
        if (r.err === 'need_electrode') { toast('要插入两支石墨电极（分别接电源正负极）'); return; }
        if (r.err === 'no_power') { toast('先从器材库取一个直流电源'); return; }
        if (r.err === 'no_liq') { toast('容器里要有氯化铜溶液'); return; }
        if (r.err === 'spent') { toast('CuCl₂ 已经电解完了，溶液几乎无色'); return; }
        if (r.done) logIt('hot', 'CuCl₂ 全部电解完：<b>蓝色完全褪去</b>，阴极上积了一层红色的铜', 'CuCl₂ —通电→ Cu + Cl₂↑');
        renderChem(); renderInspector();
      }
      if (act === 'elyStop') {
        electrolyzeStop(v);
        logIt('', '断开电源：两极不再冒气泡，析出的铜留在电极上');
        renderChem(); renderInspector();
      }
      if (act === 'wely') {
        const r = waterEly(v, +b.dataset.sec || 10);
        if (r.err === 'need_electrode') { toast('U 形管两腿各要插一支石墨电极'); return; }
        if (r.err === 'no_power') { toast('先从器材库取一个直流电源'); return; }
        if (r.err === 'no_liq') { toast('先往电解器里加水'); return; }
        if (r.err === 'no_water') { toast('电解器里要装蒸馏水'); return; }
        if (r.err === 'full') { toast('两腿气体已收满：先开旋塞放出或检验气体'); return; }
        if (r.full) logIt('hot', '两腿气体都收满了：<b>阴极 H₂ 40 份、阳极 O₂ 20 份</b>，气柱高度正好 2 : 1', 'V(H₂) : V(O₂) = 2 : 1');
        renderChem(); renderInspector();
      }
      if (act === 'welyStop') {
        waterElyStop(v);
        logIt('', '断开电源：两腿不再冒气泡，已收集的 H₂、O₂ 留在尖嘴下方');
        renderChem(); renderInspector();
      }
      if (act === 'wtest') {
        const r = waterGasTest(v, b.dataset.gas === 'o2' ? 'o2' : 'h2');
        if (r.err === 'no_gas') { toast('先通电一段时间收集气体'); return; }
        if (r.err === 'low') { toast(b.dataset.gas === 'o2' ? '氧气还太少，再通电一会儿' : '氢气还太少，再通电一会儿'); return; }
        renderChem(); renderInspector();
      }
      if (act === 'gv') {
        const r = galvanize(+b.dataset.sec || 10);
        if (r.err === 'no_zn') { toast('要有锌片插在硫酸锌溶液里（负极）'); return; }
        if (r.err === 'no_cu') { toast('要有铜片插在硫酸铜溶液里（正极）'); return; }
        if (r.err === 'no_zn_liq') { toast('锌片要插进硫酸锌溶液里'); return; }
        if (r.err === 'no_cu_liq') { toast('铜片要插进硫酸铜溶液里'); return; }
        if (r.err === 'need_two_cells') { toast('要搭两个半电池：Zn｜ZnSO₄ 和 Cu｜CuSO₄'); return; }
        if (r.err === 'no_bridge') { toast('两个烧杯之间要架一支盐桥（两头都插进溶液）'); return; }
        if (r.err === 'spent') { toast('CuSO₄ 已经消耗完，原电池不能再放电了'); return; }
        if (r.done) logIt('hot', 'CuSO₄ 全部消耗完：<b>蓝色褪去</b>，铜片表面覆满红色铜，原电池放电结束', 'Zn + Cu²⁺ → Zn²⁺ + Cu');
        renderChem(); renderInspector();
      }
      if (act === 'gvStop') {
        galvanicStop();
        logIt('', '断开外电路：电流表指针回到 0，盐桥里不再有离子迁移，两片金属留在溶液里');
        renderChem(); renderInspector();
      }
      if (act === 'qadd') { addReagent(v, b.dataset.id); renderChem(); renderInspector(); }
      if (act === 'fstop') {
        v.stoppered = !v.stoppered;
        logIt('', v.stoppered
          ? '把<b>上口塞</b>塞紧：振荡萃取前一定要检查上口塞是否严密，否则一倒转液体会漏出来'
          : '把<b>分液漏斗</b>的上口塞取下');
        renderChem(); renderInspector();
      }
      if (act === 'shake') {
        const r = shakeExtract(v);
        if (r.err === 'need_two') { toast('分液漏斗里要同时有碘水和不溶于水的萃取剂'); return; }
        if (r.err === 'no_stopper') { toast('振荡前先把上口塞塞紧'); logIt('warn', '⚠ 振荡萃取前要把<b>上口塞</b>塞紧，否则一倒转液体就会从口里漏出来'); return; }
        if (r.err === 'need_pair') { toast('要加四氯化碳（或苯）作萃取剂'); return; }
        if (r.err === 'no_iodine') { toast('水层里已经没有可萃取的碘了'); return; }
        v.shakenT = 6;
        logIt('color', `塞紧上口塞，把分液漏斗<b>倒转、用力振荡</b>再打开旋塞<b>放气</b>：碘在<b>${SP[r.agent].n}</b>里的溶解度远大于在水里，${r.moved} g 碘被"抢"到有机层——<b>水层褪色</b>，${r.upper ? '上层' : '下层'}的<b>${SP[r.agent].n}</b>层显<b>紫红色</b>`,
          '萃取：溶质在两种互不相溶的溶剂里溶解度不同，就从一种溶剂转到另一种溶剂里');
        toast('振荡完成：碘转移到四氯化碳层，水层褪色');
        const tick = setInterval(() => {
          v.shakenT -= 1; renderChem();
          if (v.shakenT <= 0) clearInterval(tick);
        }, 200);
        renderChem(); renderInspector();
      }
      if (act === 'settle') {
        const r = settleLayers(v);
        if (r.err) { toast('只有一层液体，不需要分层'); return; }
        logIt('', '把分液漏斗放在<b>铁架台</b>上<b>静置</b>片刻，两层液体慢慢分开：密度大的在<b>下层</b>、密度小的在<b>上层</b>，两层之间出现清晰的界面');
        toast('已静置分层');
        renderChem(); renderInspector();
      }
      if (act === 'lower') {
        const dst = nearestVessel(v, o => o.kind !== 'fsep' && (o.vol || 0) < VESSELS[o.kind].cap - 0.5, 340);
        const r = drawLower(v, dst);
        if (r.err === 'not_settled') { toast('先点「⏳ 静置分层」，两层分开后再放液'); return; }
        if (r.err === 'need_two') { toast('只有一层液体，没有下层可放'); return; }
        if (r.err === 'no_dst') { toast('下面要放一个承接液体的容器'); return; }
        if (r.err === 'dst_full') { toast('承接的容器太满了，换一个'); return; }
        v.cockOpen = true;
        logIt('', `打开下端<b>旋塞</b>，把<b>下层</b>的<b>${SP[r.id] ? SP[r.id].n : r.id}</b> ${num(r.moved, 1)} mL 放进<b>${nameOf(dst.kind)}</b>；放完立即关闭旋塞`,
          '分液：下层液体从下口放出，上层液体从上口倒出');
        setTimeout(() => { v.cockOpen = false; renderChem(); }, 900);
        toast(`放出 ${num(r.moved, 1)} mL 下层液体`);
        renderChem(); renderInspector();
      }
      if (act === 'upper') {
        const dst = nearestVessel(v, o => o.kind !== 'fsep' && (o.vol || 0) < VESSELS[o.kind].cap - 0.5, 340);
        const r = pourUpper(v, dst);
        if (r.err === 'not_settled') { toast('先点「⏳ 静置分层」'); return; }
        if (r.err === 'need_two') { toast('只有一层液体，没有上层可倒'); return; }
        if (r.err === 'no_dst') { toast('旁边要放一个承接液体的容器'); return; }
        if (r.err === 'dst_full') { toast('承接的容器太满了，换一个'); return; }
        logIt('', `把剩下的<b>上层</b>液体（${SP[r.id] ? SP[r.id].n : r.id} ${num(r.moved, 1)} mL）从<b>上口</b>倒进<b>${nameOf(dst.kind)}</b>——上层液体必须从上口倒出，否则会混上下层的液体`,
          '分液时先放下层，再从上口倒出上层');
        toast(`倒出 ${num(r.moved, 1)} mL 上层液体`);
        renderChem(); renderInspector();
      }
      if (act === 'remove') {
        C.items = C.items.filter(x => x.id !== v.id);
        C.items.forEach(o => { if (o.kind === 'hose') { if (o.a === v.id) o.a = null; if (o.b === v.id) o.b = null; } if (o.host === v.id) o.host = null; if (o.hold === v.id) o.hold = null; if (o.clampId === v.id) o.clampId = null; if (o.under === v.id) o.under = null; });
        C.sel = null; renderChem(); renderInspector();
      }
    });
  });
}

function logIt(cls, txt, eq) {
  C.log.push({ cls, txt, eq, t: Date.now() });
  if (C.log.length > 40) C.log.shift();
  renderLog();
}
function renderLog() {
  const box = $('#chem-log');
  renderChemChart();
  if (!C.log.length) {
    box.innerHTML = '<div class="log-empty">实验开始后，这里会实时记录观察到的现象与反应方程式。</div>';
    return;
  }
  box.innerHTML = `<div class="log">${C.log.slice().reverse().map(x => {
    const s = Math.max(0, Math.round((x.t - C.t0) / 1000));
    return `<div class="log-item ${x.cls}"><span class="t">${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}</span>${x.txt}${x.eq ? `<span class="eq">${x.eq}</span>` : ''}</div>`;
  }).join('')}</div>`;
}

function setStatus(t) { $('#chem-status').innerHTML = t; }

/* 加热过程实时温度曲线（对标 NB 的实时数据） */
function renderChemChart() {
  const box = $('#chem-chart');
  if (!box) return;
  const s = C.series || [];
  if (s.length < 2) { box.classList.remove('on'); box.innerHTML = ''; return; }
  const W = 236, H = 62;
  const tMin = s[0].t, tMax = Math.max(s[s.length - 1].t, tMin + 1);
  const span = Math.max(1, tMax - tMin);
  const yMin = 18, yMax = 108;
  const px = t => 10 + (t - tMin) / span * (W - 20);
  const py = T => H - 9 - (T - yMin) / (yMax - yMin) * (H - 20);
  const d = s.map((p, i) => (i ? 'L' : 'M') + px(p.t).toFixed(1) + ' ' + py(p.temp).toFixed(1)).join(' ');
  const last = s[s.length - 1];
  box.classList.add('on');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none">
    <line x1="8" y1="${py(100).toFixed(1)}" x2="${W - 6}" y2="${py(100).toFixed(1)}"
      stroke="rgba(255,120,120,.35)" stroke-width=".8" stroke-dasharray="3 3"/>
    <line x1="8" y1="${py(22).toFixed(1)}" x2="${W - 6}" y2="${py(22).toFixed(1)}"
      stroke="rgba(255,255,255,.12)" stroke-width=".8"/>
    <path d="${d}" fill="none" stroke="#ff9f43" stroke-width="1.7" stroke-linejoin="round"/>
    <circle cx="${px(last.t).toFixed(1)}" cy="${py(last.temp).toFixed(1)}" r="2.2" fill="#ffcf8a"/>
    <text x="9" y="11" fill="#8d99a7" font-size="8">温度/℃ · ${last.temp.toFixed(0)}℃</text>
    <text x="${W - 8}" y="${H - 3}" fill="#6f7a87" font-size="8" text-anchor="end">${span.toFixed(0)} s</text>
  </svg>`;
}
let chemZoom = 1;
function chemFitBox() {
  if (!C.items.length) return { x: 0, y: 0, w: 620, h: 520 };
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  C.items.forEach(v => {
    const G = geomOf(v);
    x1 = Math.min(x1, v.x); y1 = Math.min(y1, v.y);
    x2 = Math.max(x2, v.x + G.w); y2 = Math.max(y2, v.y + G.h);
  });
  x1 -= 34; y1 -= 24; x2 += 34; y2 += 36;
  let w = x2 - x1, h = y2 - y1;
  if (w < 430) { const cx = (x1 + x2) / 2; x1 = cx - 215; w = 430; }
  if (h < 390) { y1 = y2 - 390; h = 390; }
  return { x: x1, y: y1, w: w, h: h };
}
function applyChemView() {
  const stage = document.getElementById('chem-stage');
  const wide = stage && stage.clientWidth >= 720;
  const f = chemFitBox();
  let b;
  if (wide) {
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    const n = C.items.length;
    const k = !n ? 1 : (n <= 2 ? 0.6 : (n <= 4 ? 0.78 : 1));
    /* 器材摆得散时按内容框放大取景，避免固定视窗把器材顶出屏幕 */
    const w = Math.max(620 * k, f.w * 1.16);
    const h = Math.max(520 * k, f.h * 1.16);
    b = { x: cx - w / 2, y: cy - h / 2, w, h };
  } else b = f;
  const z = chemZoom;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  $('#chem-svg').setAttribute('viewBox',
    `${(cx - b.w / 2 / z).toFixed(1)} ${(cy - b.h / 2 / z).toFixed(1)} ${(b.w / z).toFixed(1)} ${(b.h / z).toFixed(1)}`);
}
function setChemZoom(z) {
  chemZoom = z;
  applyChemView();
  $('#chem-zoom').textContent = Math.round(z * 100) + '%';
}


/* 把界面实现注册进端口表（core/ports.js）：engine 与 library 通过端口回调到这里，
   于是它们都不用反过来 import view。打字顺序无关紧要——端口只在运行期被调用。 */
bindPorts({ logIt, renderChem, renderInspector, setStatus, refreshPickUI });

export { cylRead, lampPlace, logIt, portOf, renderChem, renderChemChart, renderInspector, renderLog, setChemZoom, setStatus };
