/* phy3d/geom3d.js — 3D 视图的几何与着色层（v5.120 从 phy3d/scene3d.js 拆出）
   自写极简软件渲染器的内核：透视投影、方盒/圆柱/球体/椭球/管状图元、材质与平面光照，
   以及把 2D 器材「立起来」成三维实物的建模函数（p3modelOf 等）与三维导线。 */

import { S3 } from './state3d.js';
import { P, PARTS, termPos, partRot, partScale, solveCircuit, wireChain, wireAB, wirePtsAbs, wireMovePoint } from '../phy/core.js';
import { clamp } from '../core/util.js';

const P3U = 40;                    /* 1 个世界单位 = 40 画布像素 */


/* ---------------- 相机与投影 ---------------- */
const P3DEG = Math.PI / 180;


/* ---------------- 几何基元 ---------------- */
function p3proj(p) {
  const cy = Math.cos(S3.cam.yaw), sy = Math.sin(S3.cam.yaw);
  const cp = Math.cos(S3.cam.pitch), sp = Math.sin(S3.cam.pitch);
  const x = p.x - S3.cam.tx, y = p.y - S3.cam.ty, z = p.z - S3.cam.tz;
  const x1 = cy * x + sy * z;
  const z1 = -sy * x + cy * z;
  const y1 = cp * y - sp * z1;
  const z2 = sp * y + cp * z1;
  const zc = z2 + S3.cam.dist;
  const k = (S3.cam.f * Math.min(S3.w, S3.h)) / Math.max(0.4, zc);
  return { x: S3.w / 2 + x1 * k, y: S3.h / 2 - y1 * k, z: zc };
}

const V = (x, y, z) => ({ x: x || 0, y: y || 0, z: z || 0 });

const COL = (r, g, b) => [r, g, b];

const p3mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/* 长方体（带 45° 倒角）：中心 (cx,cy,cz)，尺寸 (sx,sy,sz)
   倒角量按最小半边的 16% 取，够小的件（接线柱、细条）自动退回直角 6 面，
   免得面数白涨。opt.cham 可强制 true / false。 */

/* 圆柱：axis='y' 竖着、'z' 沿 z、'x' 沿 x */
function p3box(cx, cy, cz, sx, sy, sz, col, opt) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const hmin = Math.min(hx, hy, hz);
  const o = opt || null;
  let c = 0;
  if (o && o.cham === true) c = hmin * 0.16;
  else if (o && o.cham === false) c = 0;
  else c = hmin * 2 >= 0.22 ? hmin * 0.16 : 0;
  if (c < 0.012) c = 0;

  const x1 = cx - hx, x2 = cx + hx, y1 = cy - hy, y2 = cy + hy, z1 = cz - hz, z2 = cz + hz;
  if (!c) {
    return [
      [[x1, y2, z1], [x2, y2, z1], [x2, y2, z2], [x1, y2, z2]],   /* 顶 */
      [[x1, y1, z2], [x2, y1, z2], [x2, y2, z2], [x1, y2, z2]],   /* 前 */
      [[x2, y1, z1], [x1, y1, z1], [x1, y2, z1], [x2, y2, z1]],   /* 后 */
      [[x2, y1, z2], [x2, y1, z1], [x2, y2, z1], [x2, y2, z2]],   /* 右 */
      [[x1, y1, z1], [x1, y1, z2], [x1, y2, z2], [x1, y2, z1]]    /* 左 */
    ].map(q => ({ p: q.map(a => V(a[0], a[1], a[2])), col, opt: o }));
  }

  const C = [cx, cy, cz], h = [hx, hy, hz];
  const out = [];
  /* 顶点顺序不手写保证朝向：算完法线一律朝盒心外，指向内就反序 */
  const push = pts => {
    const P = pts.map(a => V(a[0], a[1], a[2]));
    const ux = P[1].x - P[0].x, uy = P[1].y - P[0].y, uz = P[1].z - P[0].z;
    const vx = P[2].x - P[0].x, vy = P[2].y - P[0].y, vz = P[2].z - P[0].z;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    let pcx = 0, pcy = 0, pcz = 0;
    P.forEach(q => { pcx += q.x; pcy += q.y; pcz += q.z; });
    pcx = pcx / P.length - C[0]; pcy = pcy / P.length - C[1]; pcz = pcz / P.length - C[2];
    if (nx * pcx + ny * pcy + nz * pcz < 0) P.reverse();
    out.push({ p: P, col, opt: o });
  };
  const pt = (a0, a1, a2) => [
    C[0] + a0 * h[0], C[1] + a1 * h[1], C[2] + a2 * h[2]
  ];
  const t0 = (h[0] - c) / h[0], t1 = (h[1] - c) / h[1], t2 = (h[2] - c) / h[2];

  /* 6 个主面：一个轴到边，另两轴各缩进 c */
  const AX = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
  for (const [a, b, d] of AX) {
    for (const s of [-1, 1]) {
      const ka = [(h[a] - c) / h[a], (h[b] - c) / h[b], (h[d] - c) / h[d]];
      const q = (sb, sd) => {
        const v = [0, 0, 0];
        v[a] = s * 1; v[b] = sb * ka[1]; v[d] = sd * ka[2];
        return pt(v[0], v[1], v[2]);
      };
      push([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)]);
    }
  }

  /* 12 条棱面：观感上是 45° 小斜面 */
  const PAIRS = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
  for (const [a, b, e] of PAIRS) {
    for (const sa of [-1, 1]) {
      for (const sb of [-1, 1]) {
        const cap = [h[e] - c, -(h[e] - c)];
        const A = cap.map(t => {
          const v = [0, 0, 0];
          v[a] = sa; v[b] = sb * ((h[b] - c) / h[b]); v[e] = t / h[e];
          return pt(v[0], v[1], v[2]);
        });
        const B = cap.map(t => {
          const v = [0, 0, 0];
          v[a] = sa * ((h[a] - c) / h[a]); v[b] = sb; v[e] = t / h[e];
          return pt(v[0], v[1], v[2]);
        });
        push([A[0], A[1], B[1], B[0]]);
      }
    }
  }

  /* 8 个角三角面 */
  for (const s0 of [-1, 1]) {
    for (const s1 of [-1, 1]) {
      for (const s2 of [-1, 1]) {
        push([
          pt(s0, s1 * t1, s2 * t2),
          pt(s0 * t0, s1, s2 * t2),
          pt(s0 * t0, s1 * t1, s2)
        ]);
      }
    }
  }
  return out;
}

/* 球（球心 + 半径） */
function p3cyl(cx, cy, cz, r, len, axis, seg, col, opt) {
  seg = seg || 14;
  const faces = [];
  const half = len / 2;
  const pt = (a, t) => {
    const c = Math.cos(a) * r, s = Math.sin(a) * r;
    if (axis === 'y') return V(cx + c, cy + t, cz + s);
    if (axis === 'x') return V(cx + t, cy + c, cz + s);
    return V(cx + c, cy + s, cz + t);
  };
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    faces.push({ p: [pt(a0, -half), pt(a1, -half), pt(a1, half), pt(a0, half)], col, opt: opt || null });
    faces.push({ p: [pt(a0, half), pt(a1, half), pt((a0 + a1) / 2, half)], col, opt: opt || null });
  }
  return faces;
}


/* ---------------- 系统提示：面法线光照 ---------------- */
function p3sphere(cx, cy, cz, r, segU, segV, col, opt) {
  segU = segU || 12; segV = segV || 8;
  const faces = [];
  const pt = (u, v) => {
    const th = (u / segU) * Math.PI * 2, ph = (v / segV) * Math.PI;
    return V(cx + r * Math.sin(ph) * Math.cos(th), cy + r * Math.cos(ph), cz + r * Math.sin(ph) * Math.sin(th));
  };
  for (let u = 0; u < segU; u++) {
    for (let v = 0; v < segV; v++) {
      faces.push({ p: [pt(u, v), pt(u + 1, v), pt(u + 1, v + 1), pt(u, v + 1)], col, opt: opt || null });
    }
  }
  return faces;
}

const P3LIGHT = (() => { const v = { x: -0.42, y: 0.86, z: 0.55 }; const l = Math.hypot(v.x, v.y, v.z); return { x: v.x / l, y: v.y / l, z: v.z / l }; })();
/* 材质表：以调色板颜色引用为键（面里存的就是同一个数组，零侵入）；
   gloss 越高高光越紧，tex=1 金属拉丝、2 木纹、0 无 */

const P3MAT_DEF = { m: 'plastic', gloss: 0.20, tex: 0 };

let P3MAT = null, P3MAT_K = null;
/* 懒建表：P3PAL 在下面才定义，首帧着色时它已经就绪；
   先按颜色引用查，再按 r,g,b 值查（p3mix 造出来的颜色也能认） */

/* 半程向量：主光 + 屏幕视线（相机空间 -z 反变换到世界），每帧更新一次 */
const p3matOf = col => {
  if (!P3MAT) {
    P3MAT = new Map([
      [P3PAL.body,   { m: 'plastic', gloss: 0.24, tex: 0 }],
      [P3PAL.dark,   { m: 'plastic', gloss: 0.12, tex: 0 }],
      [P3PAL.red,    { m: 'plastic', gloss: 0.34, tex: 0 }],
      [P3PAL.black,  { m: 'rubber',  gloss: 0.06, tex: 0 }],
      [P3PAL.brass,  { m: 'metal',   gloss: 0.78, tex: 1 }],
      [P3PAL.copper, { m: 'metal',   gloss: 0.70, tex: 1 }],
      [P3PAL.steel,  { m: 'metal',   gloss: 0.66, tex: 1 }],
      [P3PAL.glass,  { m: 'glass',   gloss: 0.92, tex: 0 }],
      [P3PAL.white,  { m: 'ceramic', gloss: 0.30, tex: 0 }],
      [P3PAL.grey,   { m: 'plastic', gloss: 0.26, tex: 0 }],
      [P3PAL.dial,   { m: 'ceramic', gloss: 0.52, tex: 0 }],
      [P3PAL.amber,  { m: 'glass',   gloss: 0.88, tex: 0 }],
      [P3PAL.green,  { m: 'plastic', gloss: 0.32, tex: 0 }],
      [P3PAL.blue,   { m: 'plastic', gloss: 0.32, tex: 0 }]
    ]);
    P3MAT_K = new Map();
    P3MAT.forEach((v, k) => P3MAT_K.set(k[0] + ',' + k[1] + ',' + k[2], v));
  }
  if (!col) return P3MAT_DEF;
  return P3MAT.get(col) || P3MAT_K.get(col[0] + ',' + col[1] + ',' + col[2]) || P3MAT_DEF;
};

let P3HALF = { x: 0, y: 0.7, z: 0.7 };

let P3VIEW = { x: 0, y: 0, z: -1 };

function p3halfUpdate() {
  const cy = Math.cos(S3.cam.yaw), sy = Math.sin(S3.cam.yaw);
  const cp = Math.cos(S3.cam.pitch), sp = Math.sin(S3.cam.pitch);
  const vx = sy * cp, vy = -sp, vz = -cy * cp;
  P3VIEW = { x: vx, y: vy, z: vz };
  const hx = P3LIGHT.x + vx, hy = P3LIGHT.y + vy, hz = P3LIGHT.z + vz;
  const l = Math.hypot(hx, hy, hz) || 1;
  P3HALF = { x: hx / l, y: hy / l, z: hz / l };
}


/* ---------------- 二维布局 → 三维世界 ---------------- */
function p3shade(a, b, c, col, opt) {
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
  const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const nl = Math.hypot(nx, ny, nz) || 1;
  nx /= nl; ny /= nl; nz /= nl;
  const mat = p3matOf(col);
  const d = Math.abs(nx * P3LIGHT.x + ny * P3LIGHT.y + nz * P3LIGHT.z);
  let k = 0.46 + 0.74 * d;
  /* 环境遮蔽近似：朝下的面暗一档，贴台面的面再压一档 */
  k *= 0.90 + 0.10 * (ny * 0.5 + 0.5);
  const cy0 = (a.y + b.y + c.y) / 3;
  if (cy0 < 0.06) k *= 0.84;
  if (cy0 < 0.015) k *= 0.93;
  /* 程序化纹理：拉丝有方向性、木纹宽窄相间、塑料细微颗粒 */
  if (mat.tex === 1) {
    const s = 0.5 + 0.5 * Math.sin(a.y * 132 + a.x * 7 + a.z * 5);
    k *= 0.95 + 0.10 * s;
  } else if (mat.tex === 2) {
    const s = 0.5 + 0.5 * Math.sin(a.x * 9 + a.z * 23 + Math.sin(a.z * 3.1) * 2.2);
    k *= 0.88 + 0.22 * s;
  } else if (mat.m === 'plastic' || mat.m === 'ceramic' || mat.m === 'rubber') {
    const q = ((a.x * 131 + a.y * 977 + a.z * 31) | 0) * 2654435761 >>> 0;
    k *= 0.98 + 0.04 * (q % 997) / 997;
  }
  /* Blinn-Phong 高光：金属更紧更亮，玻璃最亮 */
  let spec = 0;
  if (mat.gloss > 0) {
    const hd = Math.abs(nx * P3HALF.x + ny * P3HALF.y + nz * P3HALF.z);
    if (hd > 0.52) spec = Math.pow(hd, mat.m === 'metal' ? 24 : (mat.m === 'glass' ? 60 : 44)) * mat.gloss;
  }
  /* 轮廓光：面越"侧对"镜头越亮一点，器材边缘才立得住 */
  const vd = Math.abs(nx * P3VIEW.x + ny * P3VIEW.y + nz * P3VIEW.z);
  const rim = Math.pow(1 - vd, 3.4) * 30;
  const em = (opt && opt.emissive) || 0;
  let r = col[0] * k + em * 255 + spec * 236 + rim * 0.86;
  let g = col[1] * k + em * 245 + spec * 244 + rim * 0.95;
  let bl = col[2] * k + (opt && opt.cool ? em * 200 : em * 120) + spec * 255 + rim * 1.16;
  if (mat.m === 'glass') { r = r * 0.92 + 30; g = g * 0.94 + 34; bl = bl * 0.96 + 40; }
  return `rgb(${Math.min(255, r) | 0},${Math.min(255, g) | 0},${Math.min(255, bl) | 0})`;
}

/* 局部（以器材中心为原点、单位=世界单位）→ 世界 */
function p3pose(p) {
  const d = PARTS[p.type];
  const s = partScale(p);
  return {
    cx: (p.x + d.w / 2 - 350) / P3U,
    cz: (p.y + d.h / 2 - 280) / P3U,
    rot: partRot(p) * P3DEG,
    s,
    mir: p.mirror ? -1 : 1,
    w: (d.w * s) / P3U,
    h: (d.h * s) / P3U
  };
}

function p3mk(pose) {
  const co = Math.cos(pose.rot), si = Math.sin(pose.rot);
  return (lx, ly, lz) => {
    const mx = lx * pose.mir;
    return {
      x: pose.cx + (mx * co - lz * si),
      y: ly,
      z: pose.cz + (mx * si + lz * co)
    };
  };
}


/* ---------------- 各器材的三维模型 ---------------- */
const p3br = id => (P.res && P.res.branch && P.res.branch[id]) || { U: 0, I: 0, P: 0 };

const P3PAL = {
  body: COL(226, 232, 240), dark: COL(52, 62, 78), red: COL(214, 74, 74), black: COL(38, 42, 52),
  brass: COL(214, 176, 96), copper: COL(196, 122, 66), glass: COL(196, 226, 240),
  white: COL(238, 242, 248), green: COL(86, 196, 140), blue: COL(96, 156, 232), grey: COL(140, 150, 165),
  dial: COL(246, 248, 252), amber: COL(240, 186, 74), steel: COL(176, 186, 200)
};

function p3termPosts(T, pose, n, col) {
  const d = PARTS[pose.type || ''];
  const out = [];
  const cnt = n || 2;
  for (let i = 0; i < cnt; i++) {
    const tx = (i === 0 ? -0.06 : 0.06) * pose.w;
    out.push(...p3cylAt(T, tx, 0, 0, 0.055, 0.16, 'y', 10, col || P3PAL.brass));
  }
  return out;
}

function p3cylAt(T, lx, ly, lz, r, len, axis, seg, col, opt) {
  const base = p3cyl(lx, ly + (axis === 'y' ? len / 2 : 0), lz, r, len, axis, seg, col, opt);
  return base.map(f => ({ p: f.p.map(q => T(q.x, q.y, q.z)), col: f.col, opt: f.opt }));
}


/* 器材面板上印什么：型号与额定值，跟 2D 属性卡里的数值一致 */
function p3boxAt(T, cxl, cyl, czl, sx, sy, sz, col, opt) {
  return p3box(cxl, cyl + (opt && opt.onGround ? sy / 2 : 0), czl, sx, sy, sz, col, opt)
    .map(f => ({ p: f.p.map(q => T(q.x, q.y, q.z)), col: f.col, opt: f.opt }));
}

function p3labelOf(p) {
  const pr = p.props || {};
  switch (p.type) {
    case 'battery': return (+(pr.voltage || 3)).toFixed(1).replace(/\.0$/, '') + 'V';
    case 'battery2': return (+(pr.voltage || 4.5)).toFixed(1) + 'V';
    case 'acsource': return (+(pr.rms || 6)).toFixed(1).replace(/\.0$/, '') + 'V〜';
    case 'resistor': return (+(pr.r || 10)).toFixed(0) + 'Ω';
    case 'rheostat': return (+(pr.rmax || 20)).toFixed(0) + 'Ω';
    case 'ammeter': return (+(pr.range || 0.6)).toFixed(1) + 'A';
    case 'voltmeter': return (+(pr.range || 3)).toFixed(1) + 'V';
    case 'ohmmeter': return 'VΩA';
    case 'switch': return 'SW';
    case 'spdt': return 'S-P';
    case 'electromagnet': return (+(pr.turns || 150)).toFixed(0) + 'T';
    case 'motor': return 'M';
    default: return '';
  }
}


/* ---------------- 三维导线 ---------------- */
/* 某根导线的所有折点（绝对画布坐标） */
function p3modelOf(p, t) {
  const pose = p3pose(p);
  pose.type = p.type;
  const T = p3mk(pose);
  const W = pose.w, H = pose.h;
  const out = [];
  const I = Math.abs(p3br(p.id).I);
  const U = Math.abs(p3br(p.id).U);
  const sec = (t / 1000) % 100;

  const postPair = (y, dx) => {
    [[-1, 0], [1, 0]].forEach((s, i) => {
      out.push(...p3cylAt(T, s[0] * (W * 0.36), 0, 0, 0.052, 0.14, 'y', 10, P3PAL.brass));
    });
  };

  switch (p.type) {
    case 'battery': {
      const L = W * 0.9, Hh = Math.min(0.62, H * 0.9);
      out.push(...p3boxAt(T, 0, 0, 0, L, Hh, 0.5, COL(70, 92, 132), { onGround: true }));
      out.push(...p3boxAt(T, -L * 0.5 - 0.03, Hh * 0.45, 0, 0.07, 0.2, 0.24, P3PAL.black));   /* − 极 */
      out.push(...p3cylAt(T, L * 0.5 + 0.02, Hh * 0.42, 0, 0.075, 0.22, 'y', 12, P3PAL.red)); /* + 极 */
      out.push(...p3boxAt(T, 0, Hh * 0.55, 0.26, L * 0.62, Hh * 0.34, 0.02, COL(238, 244, 252), {}));
      break;
    }
    case 'battery2': {
      const n = clamp(p.props.cells || 3, 1, 6);
      const cellW = (W * 0.9) / n;
      for (let i = 0; i < n; i++) {
        const lx = -W * 0.45 + cellW * (i + 0.5);
        out.push(...p3boxAt(T, lx, 0, 0, cellW * 0.92, 0.52, 0.44, i % 2 ? COL(64, 84, 120) : COL(78, 102, 146), { onGround: true }));
        out.push(...p3cylAt(T, lx + cellW * 0.46, 0.5, 0, 0.035, 0.09, 'y', 8, P3PAL.brass));
      }
      break;
    }
    case 'acsource': {
      out.push(...p3boxAt(T, 0, 0, 0, W * 0.9, 0.5, 0.42, COL(58, 68, 86), { onGround: true }));
      for (let i = 0; i < 5; i++) {
        out.push(...p3cylAt(T, -W * 0.3 + i * (W * 0.15), 0.5, 0, 0.11, 0.06, 'y', 12, COL(200, 150, 80)));
      }
      out.push(...p3cylAt(T, W * 0.3, 0.5, 0.16, 0.07, 0.1, 'y', 12, P3PAL.red));
      break;
    }
    case 'switch': {
      out.push(...p3boxAt(T, 0, 0, 0, W * 0.9, 0.18, 0.44, COL(46, 54, 68), { onGround: true }));
      out.push(...p3cylAt(T, -W * 0.3, 0.2, 0, 0.06, 0.12, 'y', 10, P3PAL.brass));
      out.push(...p3cylAt(T, W * 0.3, 0.2, 0, 0.06, 0.12, 'y', 10, P3PAL.brass));
      /* 闸刀：闭合时水平压在两柱上，断开时抬起 38° */
      const a = p.props.closed ? 0 : -38 * P3DEG;
      const len = W * 0.64;
      const segs = 4;
      for (let i = 0; i < segs; i++) {
        const f0 = i / segs, f1 = (i + 1) / segs;
        const pt = f => V(-W * 0.3 + Math.cos(a) * len * f, 0.26 + Math.sin(a) * len * f, 0);
        out.push({
          p: [T(pt(f0).x, pt(f0).y - 0.035, -0.05), T(pt(f1).x, pt(f1).y - 0.035, -0.05), T(pt(f1).x, pt(f1).y + 0.035, 0.05), T(pt(f0).x, pt(f0).y + 0.035, 0.05)],
          col: P3PAL.steel, opt: null
        });
      }
      break;
    }
    case 'spdt': {
      out.push(...p3boxAt(T, 0, 0, 0, W * 0.92, 0.16, 0.5, COL(46, 54, 68), { onGround: true }));
      out.push(...p3cylAt(T, -W * 0.32, 0.18, 0, 0.055, 0.11, 'y', 10, P3PAL.brass));
      out.push(...p3cylAt(T, W * 0.32, 0.18, -0.14, 0.05, 0.11, 'y', 10, P3PAL.brass));
      out.push(...p3cylAt(T, W * 0.32, 0.18, 0.14, 0.05, 0.11, 'y', 10, P3PAL.brass));
      const a = (p.props.pos ? -30 : 30) * P3DEG;
      out.push({
        p: [T(-W * 0.32, 0.24, -0.045), T(-W * 0.32 + Math.cos(a) * W * 0.64, 0.24 + Math.sin(a) * W * 0.1, -0.045),
          T(-W * 0.32 + Math.cos(a) * W * 0.64, 0.24 + Math.sin(a) * W * 0.1, 0.045), T(-W * 0.32, 0.24, 0.045)],
        col: P3PAL.steel, opt: null
      });
      break;
    }
    case 'bulb':
    case 'bulbt': {
      const bright = clamp(I / 0.25, 0, 1);
      const hot = p.type === 'bulbt' ? clamp((p.props.heatT || 0) / 300, 0, 1) : bright;
      out.push(...p3cylAt(T, 0, 0, 0, 0.17, 0.26, 'y', 16, COL(150, 158, 172)));
      for (let i = 0; i < 3; i++) out.push(...p3cylAt(T, 0, 0.02 + i * 0.08, 0, 0.175, 0.035, 'y', 16, COL(120, 128, 142)));
      const cy = 0.26 + 0.34;
      out.push(...p3sphere(0, cy, 0, 0.34, 14, 10, P3PAL.glass, { emissive: hot * 0.95, cool: 0 }).map(f => ({ p: f.p.map(q => T(q.x, q.y, q.z)), col: f.col, opt: f.opt })));
      out.push(...p3cylAt(T, 0, 0.26 + 0.05, 0, 0.055, 0.38, 'y', 8, COL(hot > 0.2 ? 255 : 210, hot > 0.2 ? 220 : 200, 150), { emissive: hot }));
      break;
    }
    case 'resistor': {
      out.push(...p3cylAt(T, 0, 0.13, 0, 0.14, W * 0.5, 'x', 16, COL(226, 208, 172)));
      [0.28, 0.42, 0.62, 0.74].forEach((f, i) => {
        out.push(...p3cylAt(T, -W * 0.25 + W * 0.5 * f, 0.13, 0, 0.145, 0.045, 'x', 14, i % 2 ? P3PAL.copper : COL(60, 60, 66)));
      });
      out.push(...p3cylAt(T, -W * 0.34, 0.13, 0, 0.022, W * 0.18, 'x', 8, P3PAL.steel));
      out.push(...p3cylAt(T, W * 0.34, 0.13, 0, 0.022, W * 0.18, 'x', 8, P3PAL.steel));
      break;
    }
    case 'rheostat': {
      const ratio = clamp(p.props.ratio == null ? 0.5 : p.props.ratio, 0, 1);
      out.push(...p3boxAt(T, 0, 0, 0, W * 0.94, 0.14, 0.42, COL(70, 78, 94), { onGround: true }));
      out.push(...p3cylAt(T, 0, 0.36, 0, 0.19, W * 0.78, 'x', 18, COL(212, 176, 128), {}));
      for (let i = 0; i < 10; i++) out.push(...p3cylAt(T, -W * 0.38 + i * W * 0.084, 0.36, 0, 0.196, 0.02, 'x', 14, COL(176, 142, 100)));
      const sx = -W * 0.4 + ratio * W * 0.8;
      out.push(...p3boxAt(T, sx, 0.16, 0, 0.12, 0.3, 0.34, COL(210, 218, 230), {}));
      out.push(...p3cylAt(T, -W * 0.44, 0.14, 0, 0.05, 0.12, 'y', 10, P3PAL.brass));
      out.push(...p3cylAt(T, W * 0.44, 0.14, 0, 0.05, 0.12, 'y', 10, P3PAL.brass));
      break;
    }
    case 'ammeter':
    case 'voltmeter':
    case 'ohmmeter': {
      const big = p.type === 'ohmmeter';
      const dW = big ? W * 0.96 : W * 0.94, dH = Math.min(big ? 0.9 : 0.78, H * 0.92);
      out.push(...p3boxAt(T, 0, 0, 0, dW, dH, big ? 0.5 : 0.42, big ? COL(58, 62, 74) : COL(232, 236, 244), { onGround: true }));
      /* 表盘 */
      const faceY = dH * 0.55;
      out.push(...p3boxAt(T, 0, faceY, -(big ? 0.25 : 0.21) - 0.005, dW * 0.76, dH * 0.52, 0.02, P3PAL.dial, {}));
      /* 指针 */
      const full = p.type === 'ammeter' ? (p.props.range || 0.6) : p.type === 'voltmeter' ? (p.props.range || 3) : (p.props.mult || 1);
      const raw = p.type === 'ammeter' ? I : U;
      const frac = clamp(raw / (full || 1), 0, 1.15);
      const a0 = -160 * P3DEG, a1 = -20 * P3DEG;
      const na = a0 + (a1 - a0) * (frac / 1.15);
      const nr = dW * 0.3;
      out.push({
        p: [T(0, faceY - dH * 0.2, -0.24), T(Math.cos(na) * nr, faceY - dH * 0.2 + Math.sin(na) * nr * 0.75, -0.24),
          T(Math.cos(na) * nr + 0.02, faceY - dH * 0.2 + Math.sin(na) * nr * 0.75, -0.24), T(0.02, faceY - dH * 0.2, -0.24)],
        col: COL(210, 70, 70), opt: null
      });
      out.push(...p3cylAt(T, -dW * 0.34, 0.02, 0, 0.05, 0.16, 'y', 10, p.type === 'ammeter' ? P3PAL.red : P3PAL.black));
      out.push(...p3cylAt(T, dW * 0.34, 0.02, 0, 0.05, 0.16, 'y', 10, P3PAL.black));
      if (big) out.push(...p3cylAt(T, 0, faceY - dH * 0.28, -0.26, 0.11, 0.03, 'y', 16, COL(90, 96, 112)));
      break;
    }
    case 'electromagnet': {
      out.push(...p3cylAt(T, 0, 0.9, 0, 0.16, 1.5, 'y', 14, COL(120, 128, 140), {}));
      const turns = clamp(Math.round((p.props.turns || 150) / 12), 6, 22);
      for (let i = 0; i < turns; i++) {
        out.push(...p3cylAt(T, 0, 0.28 + i * 0.062, 0, 0.215, 0.03, 'y', 14, COL(196, 122, 66), { emissive: clamp(I / 0.3, 0, 1) * 0.1 }));
      }
      out.push(...p3boxAt(T, 0, 0, 0, 0.5, 0.16, 0.5, COL(70, 78, 94), { onGround: true }));
      break;
    }
    case 'motor': {
      out.push(...p3boxAt(T, 0, 0, 0, W * 0.86, 0.22, 0.5, COL(58, 66, 82), { onGround: true }));
      out.push(...p3cylAt(T, 0, 0.5, 0, 0.34, W * 0.66, 'x', 18, COL(96, 108, 128), {}));
      out.push(...p3cylAt(T, W * 0.34, 0.5, 0, 0.1, 0.16, 'x', 12, P3PAL.steel));
      /* 转子：通电时转向与转速随电流 */
      const spd = clamp(I / 0.3, 0, 1);
      const dir = p.props.rev ? -1 : 1;
      const ang = dir * sec * 0.12 * spd * Math.PI;
      for (let k = 0; k < 3; k++) {
        const aa = ang + (k / 3) * Math.PI * 2;
        out.push({
          p: [T(W * 0.36, 0.5 + Math.cos(aa) * 0.02, Math.sin(aa) * 0.02), T(W * 0.36 + 0.1, 0.5 + Math.cos(aa) * 0.3, Math.sin(aa) * 0.3),
            T(W * 0.36 + 0.1, 0.5 + Math.cos(aa + 0.5) * 0.3, Math.sin(aa + 0.5) * 0.3), T(W * 0.36, 0.5 + Math.cos(aa + 0.5) * 0.02, Math.sin(aa + 0.5) * 0.02)],
          col: COL(232, 190, 84), opt: null
        });
      }
      break;
    }
    case 'transistor': {
      out.push(...p3cylAt(T, 0, 0.16, 0, 0.24, 0.32, 'y', 16, COL(56, 60, 70), { onGround: false }));
      out.push(...p3boxAt(T, 0, 0.3, -0.24, 0.36, 0.03, 0.04, P3PAL.dial, {}));
      [-0.14, 0, 0.14].forEach((dx, i) => {
        out.push(...p3cylAt(T, dx, 0.02, 0.2, 0.022, 0.16, 'y', 8, P3PAL.steel));
        out.push(...p3cylAt(T, dx, 0.02, 0, 0.022, 0.3, 'z', 8, P3PAL.steel).map(f => f));
      });
      break;
    }
    default: {
      out.push(...p3boxAt(T, 0, 0, 0, W * 0.9, 0.42, 0.42, P3PAL.body, { onGround: true }));
      postPair(0);
      break;
    }
  }
  /* 面板丝印：把型号/额定值"印"在器材正面（朝镜头一侧是 -z） */
  const decals = [];
  const lab = p3labelOf(p);
  if (lab) {
    const hw = Math.max(0.12, pose.w * 0.31), hh = Math.max(0.06, pose.h * 0.13);
    const lz = -(0.05 + pose.h * 0.19);
    const L = (lx, ly) => T(lx, ly, lz);
    decals.push({ p: [L(-hw, hh * 1.4), L(hw, hh * 1.4), L(hw, -hh * 0.6), L(-hw, -hh * 0.6)], text: lab });
  }
  return { faces: out, pose, decals };
}

function p3ptsAbs(w, ab) {
  const q = ab || wireAB(w);
  if (!q) return [];
  try { return wirePtsAbs(w, q.a, q.b) || []; } catch (e) { return []; }
}

/* 屏幕上离 (mx,my) 最近的导线折点 */
function p3ptWorld(q) {
  return q ? { x: (q.x - 350) / P3U, y: 0.17, z: (q.y - 280) / P3U } : null;
}

function p3pickPt(mx, my) {
  let best = null;
  P.wires.forEach((w, i) => {
    const ab = wireAB(w);
    if (!ab) return;
    p3ptsAbs(w, ab).forEach((q, k) => {
      const wp = p3ptWorld(q);
      if (!wp) return;
      const pr = p3proj(wp);
      if (pr.z < 0.6) return;
      const d = Math.hypot(pr.x - mx, pr.y - my);
      if (d <= 14 && (!best || d < best.d)) best = { wi: i, k, d, w: wp };
    });
  });
  return best;
}


/* ---------------- 手：前臂 + 掌 + 三节手指 + 拇指（管体/椭球拼装，带关节） ---------------- */
/* 任意朝向的盒体：center + 三根轴向量 + 三个半长 */
function p3wires(t) {
  const items = [];
  const segs = [];
  P.wires.forEach((w, i) => {
    const ab = wireAB(w);
    if (!ab) return;
    const A = P.parts.find(x => x.id === +String(w.a).split(':')[0]);
    let pts;
    try { pts = wireChain(w, ab.a, ab.b); } catch (e) { return; }
    if (!pts || pts.length < 2) return;
    /* 折点标记：3D 里能看见、能拖。选中的那根线给大一圈的亮块 */
    const abs = p3ptsAbs(w, ab);
    abs.forEach((q, k) => {
      const wp = { x: (q.x - 350) / P3U, y: 0.17, z: (q.y - 280) / P3U };
      const pr = p3proj(wp);
      items.push({ kind: 'pdot', d: pr.z - 0.4, p: wp, wi: i, k, hot: P.selWire === i });
    });
    const I = Math.abs((P.res && P.res.branch && P.res.branch[A && A.id] && P.res.branch[A.id].I) || 0);
    const cur = (P.wires[i] && P.wires[i].__I != null) ? P.wires[i].__I : I;
    const wp = pts.map(q => ({ x: (q.x - 350) / P3U, y: 0.16, z: (q.y - 280) / P3U }))
      .filter(q => isFinite(q.x) && isFinite(q.z));
    if (wp.length < 2) return;
    for (let k = 0; k < wp.length - 1; k++) segs.push({ a: wp[k], b: wp[k + 1], cur: I, lock: !!w.lock });
    /* 电流光点：沿折线匀速跑 */
    if (I > 0.0004) {
      let total = 0;
      for (let k = 0; k < wp.length - 1; k++) total += Math.hypot(wp[k + 1].x - wp[k].x, wp[k + 1].z - wp[k].z);
      const n = Math.max(2, Math.min(14, Math.round(total * 3)));
      const speed = clamp(0.5 + I * 6, 0.5, 3.2);
      for (let d = 0; d < n; d++) {
        let f = ((t / 1000) * speed + d / n) % 1;
        let acc = 0, at = wp[wp.length - 1];
        for (let k = 0; k < wp.length - 1; k++) {
          const L = Math.hypot(wp[k + 1].x - wp[k].x, wp[k + 1].z - wp[k].z);
          if (acc + L >= f * total) {
            const r = (f * total - acc) / (L || 1);
            at = { x: wp[k].x + (wp[k + 1].x - wp[k].x) * r, y: 0.16, z: wp[k].z + (wp[k + 1].z - wp[k].z) * r };
            break;
          }
          acc += L;
        }
        items.push({ kind: 'dot', p: at, r: 0.09, cur: I });
      }
    }
  });
  return { segs, dots: items.filter(q => q.kind === 'dot'), pts: items.filter(q => q.kind === 'pdot') };
}

/* 椭球：c 中心，ax/bx/cx2 三根单位轴，ra/rb/rc 三个半径 */
function p3obox(c, ex, ey, ez, hx, hy, hz, col, opt) {
  const q = (sx, sy, sz) => ({
    x: c.x + ex.x * hx * sx + ey.x * hy * sy + ez.x * hz * sz,
    y: c.y + ex.y * hx * sx + ey.y * hy * sy + ez.y * hz * sz,
    z: c.z + ex.z * hx * sx + ey.z * hy * sy + ez.z * hz * sz
  });
  const v = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]
    .map(a => q(a[0], a[1], a[2]));
  const F = (i, j, k, l) => ({ p: [v[i], v[j], v[k], v[l]], col, opt: opt || null });
  return [F(4, 5, 6, 7), F(0, 1, 2, 3), F(0, 3, 7, 4), F(5, 6, 2, 1), F(3, 2, 6, 7), F(0, 4, 5, 1)];
}

/* 圆锥管：从 a 到 b，起点半径 r0、终点半径 r1，带两端封盖 */
function p3ell(c, ax, ay2, az, bx, by2, bz, cx2, cy2, cz2, ra, rb, rc, segU, segV, col, opt) {
  segU = segU || 12; segV = segV || 8;
  const pt = (u, v) => {
    const th = (u / segU) * Math.PI * 2, ph = (v / segV) * Math.PI;
    const sp = Math.sin(ph), cp = Math.cos(ph), ct = Math.cos(th), st = Math.sin(th);
    const k1 = ra * sp * ct, k2 = rb * cp, k3 = rc * sp * st;
    return { x: c.x + ax * k1 + bx * k2 + cx2 * k3, y: c.y + ay2 * k1 + by2 * k2 + cy2 * k3, z: c.z + az * k1 + bz * k2 + cz2 * k3 };
  };
  const faces = [];
  for (let u = 0; u < segU; u++) for (let v = 0; v < segV; v++) {
    faces.push({ p: [pt(u, v), pt(u + 1, v), pt(u + 1, v + 1), pt(u, v + 1)], col, opt: opt || null });
  }
  return faces;
}

/* 建立手的坐标系：local +Y = 指尖方向（腕→目标），local +Z = 手背朝向 */
function p3tube(a, b, r0, r1, seg, col, opt) {
  seg = seg || 10;
  let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  dx /= len; dy /= len; dz /= len;
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(dy) > 0.9) { ux = 1; uy = 0; uz = 0; }
  let nx = uy * dz - uz * dy, ny = uz * dx - ux * dz, nz = ux * dy - uy * dx;
  let nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
  const mx = dy * nz - dz * ny, my = dz * nx - dx * nz, mz = dx * ny - dy * nx;
  const ring = (c, r, t) => {
    const th = t * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th);
    return { x: c.x + (nx * ct + mx * st) * r, y: c.y + (ny * ct + my * st) * r, z: c.z + (nz * ct + mz * st) * r };
  };
  const faces = [];
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg, t1 = (i + 1) / seg;
    faces.push({ p: [ring(a, r0, t0), ring(a, r0, t1), ring(b, r1, t1), ring(b, r1, t0)], col, opt: opt || null });
    faces.push({ p: [b, ring(b, r1, t0), ring(b, r1, t1)], col, opt: opt || null });
  }
  return faces;
}

export { COL, P3U, V, p3ell, p3halfUpdate, p3labelOf, p3matOf, p3mk, p3modelOf, p3pickPt, p3pose, p3proj, p3ptWorld, p3ptsAbs, p3shade, p3tube, p3wires };
