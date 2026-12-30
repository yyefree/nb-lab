/* chem/svgvessel.js — 化学画布的玻璃器具与容器渲染（v5.120 从 chem/view.js 拆出）
   玻璃高光/阴影定义、容器内物料（沉积层、铁钉、锈迹）、液面与读数、各类容器的 SVG 组装。 */
import { C, flaskConc, liquidStyle } from './engine.js';
import { LAMP, RIG, VESSELS, liquidGeom } from './geom.js';
import { PROD, SP } from '../domain/chemdata.js';
import { $, clamp } from '../core/util.js';
import { powerOn } from '../chem/electro.js';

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

export { GLASS_DEFS, batterySVG, cuplateSVG, cylRead, electrodeSVG, galvSVG, lampSVG, saltbridgeSVG, solidIcon, standSVG, vesselSVG, znplateSVG };
