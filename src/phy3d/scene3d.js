/* phy3d/scene3d.js — 物理电学「3D 实物 + 真人操作动画」视图
   实现方式：不引入任何三维库，自己做一个极简软件渲染器（透视投影 + 画家算法 + 平面光照），
   把画布上的器材按 2D 布局"立起来"成三维实物，导线变成三维导线并带电流光点；
   再叠一只可动的手（手掌 + 四指 + 拇指的关节盒体），点开关 / 拖滑片时播放"伸手→按压→收回"的关键帧动画。
   注意：这是示意级三维，几何是程序生成的方盒/圆柱/球拼装，不是 CAD 精模。 */
import { P, PARTS, termPos, partRot, partScale, solveCircuit, wireChain, wireAB, wirePtsAbs, wireMovePoint } from '../phy/core.js';
import { clamp } from '../core/util.js';

const P3U = 40;                    /* 1 个世界单位 = 40 画布像素 */
const P3DEG = Math.PI / 180;

/* ---------------- 相机与投影 ---------------- */
const CAM0 = { yaw: -0.62, pitch: 0.62, dist: 26, f: 1.55, tx: 0, ty: 1.4, tz: 0.6 };
const p3cam = Object.assign({}, CAM0);
let p3W = 700, p3H = 560, p3Dpr = 1;

function p3proj(p) {
  const cy = Math.cos(p3cam.yaw), sy = Math.sin(p3cam.yaw);
  const cp = Math.cos(p3cam.pitch), sp = Math.sin(p3cam.pitch);
  const x = p.x - p3cam.tx, y = p.y - p3cam.ty, z = p.z - p3cam.tz;
  const x1 = cy * x + sy * z;
  const z1 = -sy * x + cy * z;
  const y1 = cp * y - sp * z1;
  const z2 = sp * y + cp * z1;
  const zc = z2 + p3cam.dist;
  const k = (p3cam.f * Math.min(p3W, p3H)) / Math.max(0.4, zc);
  return { x: p3W / 2 + x1 * k, y: p3H / 2 - y1 * k, z: zc };
}

/* ---------------- 几何基元 ---------------- */
const V = (x, y, z) => ({ x: x || 0, y: y || 0, z: z || 0 });
const COL = (r, g, b) => [r, g, b];
const p3mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/* 长方体（带 45° 倒角）：中心 (cx,cy,cz)，尺寸 (sx,sy,sz)
   倒角量按最小半边的 16% 取，够小的件（接线柱、细条）自动退回直角 6 面，
   免得面数白涨。opt.cham 可强制 true / false。 */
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
/* 圆柱：axis='y' 竖着、'z' 沿 z、'x' 沿 x */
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
/* 球（球心 + 半径） */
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

/* ---------------- 系统提示：面法线光照 ---------------- */
const P3LIGHT = (() => { const v = { x: -0.42, y: 0.86, z: 0.55 }; const l = Math.hypot(v.x, v.y, v.z); return { x: v.x / l, y: v.y / l, z: v.z / l }; })();
/* 材质表：以调色板颜色引用为键（面里存的就是同一个数组，零侵入）；
   gloss 越高高光越紧，tex=1 金属拉丝、2 木纹、0 无 */
const P3MAT_DEF = { m: 'plastic', gloss: 0.20, tex: 0 };
let P3MAT = null, P3MAT_K = null;
/* 懒建表：P3PAL 在下面才定义，首帧着色时它已经就绪；
   先按颜色引用查，再按 r,g,b 值查（p3mix 造出来的颜色也能认） */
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
/* 半程向量：主光 + 屏幕视线（相机空间 -z 反变换到世界），每帧更新一次 */
let P3HALF = { x: 0, y: 0.7, z: 0.7 };
let P3VIEW = { x: 0, y: 0, z: -1 };
function p3halfUpdate() {
  const cy = Math.cos(p3cam.yaw), sy = Math.sin(p3cam.yaw);
  const cp = Math.cos(p3cam.pitch), sp = Math.sin(p3cam.pitch);
  const vx = sy * cp, vy = -sp, vz = -cy * cp;
  P3VIEW = { x: vx, y: vy, z: vz };
  const hx = P3LIGHT.x + vx, hy = P3LIGHT.y + vy, hz = P3LIGHT.z + vz;
  const l = Math.hypot(hx, hy, hz) || 1;
  P3HALF = { x: hx / l, y: hy / l, z: hz / l };
}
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

/* ---------------- 二维布局 → 三维世界 ---------------- */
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
/* 局部（以器材中心为原点、单位=世界单位）→ 世界 */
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
const p3br = id => (P.res && P.res.branch && P.res.branch[id]) || { U: 0, I: 0, P: 0 };

/* ---------------- 各器材的三维模型 ---------------- */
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
function p3boxAt(T, cxl, cyl, czl, sx, sy, sz, col, opt) {
  return p3box(cxl, cyl + (opt && opt.onGround ? sy / 2 : 0), czl, sx, sy, sz, col, opt)
    .map(f => ({ p: f.p.map(q => T(q.x, q.y, q.z)), col: f.col, opt: f.opt }));
}

/* 器材面板上印什么：型号与额定值，跟 2D 属性卡里的数值一致 */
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

/* ---------------- 三维导线 ---------------- */
/* 某根导线的所有折点（绝对画布坐标） */
function p3ptsAbs(w, ab) {
  const q = ab || wireAB(w);
  if (!q) return [];
  try { return wirePtsAbs(w, q.a, q.b) || []; } catch (e) { return []; }
}
function p3ptWorld(q) {
  return q ? { x: (q.x - 350) / P3U, y: 0.17, z: (q.y - 280) / P3U } : null;
}
/* 屏幕上离 (mx,my) 最近的导线折点 */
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

/* ---------------- 手：前臂 + 掌 + 三节手指 + 拇指（管体/椭球拼装，带关节） ---------------- */
/* 任意朝向的盒体：center + 三根轴向量 + 三个半长 */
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
/* 椭球：c 中心，ax/bx/cx2 三根单位轴，ra/rb/rc 三个半径 */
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
/* 圆锥管：从 a 到 b，起点半径 r0、终点半径 r1，带两端封盖 */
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
/* 建立手的坐标系：local +Y = 指尖方向（腕→目标），local +Z = 手背朝向 */
function p3handBasis(wrist, aim) {
  let fx = aim.x - wrist.x, fy = aim.y - wrist.y, fz = aim.z - wrist.z;
  let l = Math.hypot(fx, fy, fz) || 1;
  fx /= l; fy /= l; fz /= l;
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(fy) > 0.93) { ux = 0; uy = 0; uz = 1; }
  let rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx;
  l = Math.hypot(rx, ry, rz) || 1;
  rx /= l; ry /= l; rz /= l;
  const ux2 = fy * rz - fz * ry, uy2 = fz * rx - fx * rz, uz2 = fx * ry - fy * rx;
  return { f: { x: fx, y: fy, z: fz }, r: { x: rx, y: ry, z: rz }, u: { x: ux2, y: uy2, z: uz2 } };
}
function p3handFaces(h) {
  const b = p3handBasis(h.pos, h.aim || { x: h.pos.x, y: 0, z: h.pos.z + 3 });
  const T = (lx, ly, lz) => ({
    x: h.pos.x + b.r.x * lx + b.f.x * ly + b.u.x * lz,
    y: h.pos.y + b.r.y * lx + b.f.y * ly + b.u.y * lz,
    z: h.pos.z + b.r.z * lx + b.f.z * ly + b.u.z * lz
  });
  const skin = COL(231, 187, 154), skin2 = COL(238, 199, 168), nail = COL(247, 228, 212);
  const sleeve = COL(44, 60, 90), cuff = COL(74, 98, 138);
  const curl = h.curl || 0;
  const out = [];
  const opt = { skin: 1 };
  const fwd = (ang) => ({ f: { x: b.f.x * Math.cos(ang) - b.u.x * Math.sin(ang), y: b.f.y * Math.cos(ang) - b.u.y * Math.sin(ang), z: b.f.z * Math.cos(ang) - b.u.z * Math.sin(ang) },
    u: { x: b.f.x * Math.sin(ang) + b.u.x * Math.cos(ang), y: b.f.y * Math.sin(ang) + b.u.y * Math.cos(ang), z: b.f.z * Math.sin(ang) + b.u.z * Math.cos(ang) } });

  /* 前臂（锥管，靠腕粗） + 袖口 */
  out.push(...p3tube(T(0, -2.75, 0), T(0, -0.42, 0), 0.82, 0.66, 12, skin, opt));
  out.push(...p3tube(T(0, -2.7, 0), T(0, -2.05, 0), 0.9, 0.86, 12, sleeve, opt));
  out.push(...p3tube(T(0, -2.08, 0), T(0, -1.92, 0), 0.88, 0.84, 12, cuff, opt));
  /* 掌：扁椭球（宽 > 长 > 厚） */
  out.push(...p3ell(T(0, 0.66, 0), b.r.x, b.r.y, b.r.z, b.f.x, b.f.y, b.f.z, b.u.x, b.u.y, b.u.z, 0.92, 0.86, 0.32, 14, 10, skin, opt));
  [-0.6, -0.2, 0.2, 0.58].forEach(kx => out.push(...p3ell(T(kx, 1.12, 0.1), b.r.x, b.r.y, b.r.z, b.f.x, b.f.y, b.f.z, b.u.x, b.u.y, b.u.z, 0.155, 0.14, 0.14, 8, 6, skin2, opt)));
  /* 掌根肉垫 */
  out.push(...p3ell(T(-0.5, 0.28, -0.06), b.r.x, b.r.y, b.r.z, b.f.x, b.f.y, b.f.z, b.u.x, b.u.y, b.u.z, 0.44, 0.5, 0.34, 10, 7, skin2, opt));
  /* 四指：每指三节锥管 + 关节球 */
  const fingers = [
    { x: -0.6, s: 0.98, spread: -0.1, cf: 1.12 },
    { x: -0.2, s: 1.1, spread: -0.03, cf: 0.62 },  /* 食指：按开关主用，伸直一些 */
    { x: 0.2, s: 1.04, spread: 0.03, cf: 0.98 },
    { x: 0.58, s: 0.88, spread: 0.1, cf: 1.06 }
  ];
  const L = [0.66, 0.52, 0.4];
  fingers.forEach(fg => {
    let y = 1.42, z = 0, ang = fg.spread * 0.35;
    const r0 = 0.165 * fg.s;
    for (let j = 0; j < 3; j++) {
      ang += curl * fg.cf * (j === 0 ? 0.5 : 0.95);
      const len = L[j] * fg.s;
      const dy = Math.cos(ang) * len, dz = -Math.sin(ang) * len;
      const r1 = r0 * (j === 0 ? 0.92 : j === 1 ? 0.88 : 0.8);
      const p0 = T(fg.x, y, z), p1 = T(fg.x, y + dy, z + dz);
      out.push(...p3tube(p0, p1, r0 * (j === 0 ? 1 : 0.95), r1, 9, j === 2 ? skin2 : skin, opt));
      /* 关节球，让弯指处不出现硬折 */
      if (j < 2) out.push(...p3ell(p1.x, 1, 0, 0, 0, 1, 0, 0, 0, 1, r1 * 1.02, r1 * 1.02, r1 * 1.02, 8, 6, skin, opt));
      if (j === 2) {
        const nrm = fwd(ang);
        const tip = { x: p1.x + nrm.u.x * 0.08, y: p1.y + nrm.u.y * 0.08, z: p1.z + nrm.u.z * 0.08 };
        out.push(...p3ell(tip.x, 1, 0, 0, 0, 1, 0, 0, 0, 1, r1 * 0.72, r1 * 0.9, r1 * 0.3, 8, 5, nail, opt));
      }
      y += dy; z += dz;
    }
  });
  /* 拇指：两节，从掌侧外张 */
  {
    const a0 = 0.85 + curl * 0.35;
    let y = 0.42, z = 0.08, x = -0.92, ang = a0;
    const radii = [0.26, 0.2];
    const lens = [0.66, 0.56];
    for (let j = 0; j < 2; j++) {
      ang += curl * (j === 0 ? 0.4 : 0.7);
      const len = lens[j];
      const dy = Math.cos(ang) * len * 0.7, dz = -Math.sin(ang) * len * 0.72, dx = -Math.sin(a0) * len * 0.7;
      const p0 = T(x, y, z), p1 = T(x + dx, y + dy, z + dz);
      out.push(...p3tube(p0, p1, radii[j] * (j === 0 ? 1 : 0.92), radii[j] * 0.82, 10, skin, opt));
      if (j === 1) {
        const tip = { x: p1.x - b.u.x * 0.06, y: p1.y - b.u.y * 0.06, z: p1.z - b.u.z * 0.06 };
        out.push(...p3ell(tip.x, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0.15, 0.18, 0.06, 8, 5, nail, opt));
      } else {
        out.push(...p3ell(p1.x, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0.22, 0.22, 0.22, 8, 6, skin, opt));
      }
      y = y + dy; z = z + dz; x = x + dx;
    }
  }
  return out;
}

/* ---------------- 手部动作编排 ---------------- */
const p3hand = {
  on: false, idle: false, t0: 0, dur: 1250, act: null, partId: 0, fired: false,
  pos: { x: -3, y: 4, z: 4 }, aim: { x: 0, y: 0, z: 0 }, curl: 0.1, s: 0
};
const P3_REACH = 2.9;                     /* 腕到指尖的手长（世界单位，1 单位≈4cm） */
const P3_APPROACH = (() => { const v = { x: -0.58, y: -0.62, z: 0.52 }; const l = Math.hypot(v.x, v.y, v.z); return { x: v.x / l, y: v.y / l, z: v.z / l }; })();
/* 拖滑片时从右侧伸手，免得整只手盖住变阻器本体 */
const P3_APPROACH_S = (() => { const v = { x: 0.72, y: -0.50, z: 0.48 }; const l = Math.hypot(v.x, v.y, v.z); return { x: v.x / l, y: v.y / l, z: v.z / l }; })();
function p3handAim(p) {
  const pose = p3pose(p);
  const lift = p.type === 'rheostat' ? 0.2 : p.type === 'switch' || p.type === 'spdt' ? 0.12 : 0.18;
  return { x: pose.cx, y: lift, z: pose.cz };
}
function p3handPlace(p, s, curl) {
  const aim = p3handAim(p);
  const back = P3_REACH + (1 - s) * 5.0;
  return {
    pos: { x: aim.x - P3_APPROACH.x * back, y: aim.y - P3_APPROACH.y * back, z: aim.z - P3_APPROACH.z * back },
    aim, curl, s
  };
}
function p3handPlay(p, act) {
  p3hand.on = true;
  p3hand.mode = 'press';
  p3hand.rel = 0;
  p3hand.t0 = performance.now();
  p3hand.act = act || 'press';
  p3hand.partId = p.id;
  p3hand.fired = false;
  const st = p3handPlace(p, 0, 0.12);
  p3hand.pos = st.pos; p3hand.aim = st.aim; p3hand.curl = 0.1;
}

/* ---- 手按住滑片连续拖动：滑片跟手走，ratio 连续变化，不是点一下跳一格 ---- */
function p3slideLocalX(p, gx, gz) {
  const pose = p3pose(p);
  const dx = gx - pose.cx, dz = gz - pose.cz;
  const co = Math.cos(-pose.rot), si = Math.sin(-pose.rot);
  return { lx: dx * co - dz * si, pose };
}
function p3slideRatioOf(p, lx) {
  const pose = p3pose(p);
  return clamp(lx / (pose.w * 0.8) + 0.5, 0.02, 0.98);
}
function p3handSlideAim(p) {
  const pose = p3pose(p);
  const ratio = clamp(p.props.ratio == null ? 0.5 : p.props.ratio, 0, 1);
  const sx = -pose.w * 0.4 + ratio * pose.w * 0.8;
  const q = p3mk(pose)(sx, 0.40, 0);
  return { x: q.x, y: q.y, z: q.z };
}
function p3handSlideStart(p) {
  p3hand.on = true;
  p3hand.mode = 'slide';
  p3hand.rel = 0;
  p3hand.partId = p.id;
  p3hand.curl = 0.5;
  p3hand.s = 1;
  p3hand.aim = p3handSlideAim(p);
  const back = P3_REACH * 1.34;
  p3hand.pos = {
    x: p3hand.aim.x - P3_APPROACH.x * back,
    y: p3hand.aim.y - P3_APPROACH.y * back,
    z: p3hand.aim.z - P3_APPROACH.z * back
  };
}
function p3handRelease() {
  if (p3hand.mode !== 'slide') return;
  p3hand.relAim = { x: p3hand.aim.x, y: p3hand.aim.y, z: p3hand.aim.z };
  p3hand.mode = null;
  p3hand.rel = performance.now() || 1;
}
/* 每帧更新手的位置/姿态；到按压帧时执行一次动作（保证"手按下去了才动作"） */
function p3handStep(now, applyAct) {
  if (!p3hand.on) return null;
  const p = P.parts.find(x => x.id === p3hand.partId);
  if (!p) { p3hand.on = false; return null; }
  const k = clamp((now - p3hand.t0) / p3hand.dur, 0, 1);
  let s, curl;
  if (k < 0.40) {                                   /* 伸手 */
    const f = k / 0.40, e = f * f * (3 - 2 * f);
    s = e; curl = 0.12 + 0.1 * e;
  } else if (k < 0.56) {                            /* 按下 */
    const f = (k - 0.40) / 0.16;
    s = 1 + 0.07 * f; curl = 0.22 + 0.22 * f;
  } else if (k < 0.74) {                            /* 停留 */
    s = 1.05; curl = 0.45;
  } else {                                          /* 收回 */
    const f = (k - 0.74) / 0.26, e = f * f * (3 - 2 * f);
    s = 1.05 * (1 - e); curl = 0.45 * (1 - e) + 0.12 * e;
  }
  const st = p3handPlace(p, s, curl);
  p3hand.pos = st.pos; p3hand.aim = st.aim; p3hand.curl = curl; p3hand.s = s;
  let fired = null;
  if (!p3hand.fired && k >= 0.52) {
    p3hand.fired = true;
    fired = p3hand.act;
    if (applyAct) applyAct(p, p3hand.act);
  }
  if (k >= 1) {
    const done = p3hand.act;
    p3hand.on = false;
    return { fired: fired, done: done, partId: p.id };
  }
  return { fired: fired, done: null, partId: p.id };
}

/* ---------------- 渲染 ---------------- */
let p3cvs = null, p3ctx = null, p3raf = 0, p3rafId = 0, p3lastAt = 0, p3on = false, p3t0 = 0;
/* 用 requestAnimationFrame 驱动，并按 ~30 fps 节流：切后台/息屏时浏览器自动停帧，
   平板上不再空转耗电（原 setInterval(33) 会一直在后台跑） */
function p3loop() {
  if (p3raf) return;
  p3raf = 1; p3lastAt = 0;
  const tick = (t) => {
    if (!p3raf) return;
    if (t - p3lastAt >= 30) { p3lastAt = t; try { p3frame(t); } catch (e) { console.warn('p3frame', e); } }
    p3rafId = requestAnimationFrame(tick);
  };
  p3rafId = requestAnimationFrame(tick);
}
let p3hintEl = null;
const p3stat = { faces: 0, fps: 0, lastFpsAt: 0, frames: 0, handDone: 0, handFired: 0 };

function p3resize() {
  if (!p3cvs) return;
  const st = p3cvs.parentElement;
  const w = st.clientWidth || 700, h = st.clientHeight || 560;
  p3Dpr = Math.min(2, window.devicePixelRatio || 1);
  p3cvs.width = Math.round(w * p3Dpr);
  p3cvs.height = Math.round(h * p3Dpr);
  p3W = w; p3H = h;
}

/* 动作：点开关 / 拖滑片 / 按双掷开关，都由手来执行 */
function p3applyAct(p, act) {
  if (!p) return;
  if (p.type === 'switch') { p.props.closed = !p.props.closed; act = act || 'toggle'; }
  else if (p.type === 'spdt') { p.props.pos = p.props.pos ? 0 : 1; }
  else if (p.type === 'rheostat') {
    p.props.ratio = clamp((p.props.ratio == null ? 0.5 : p.props.ratio) + (p.props.ratio < 0.9 ? 0.25 : -0.85), 0, 1);
  } else {
    return;
  }
  P.res = solveCircuit();
  try { renderPhyHooked(); } catch (e) { }
  p3stat.handFired++;
  if (p3hintEl) p3hintEl.textContent = '👆 手已操作：' + (PARTS[p.type].name) + '（' +
    (p.type === 'switch' ? (p.props.closed ? '合闸' : '断开') : p.type === 'spdt' ? '扳向第 ' + (p.props.pos ? 2 : 1) + ' 掷' : '滑片 ' + Math.round((p.props.ratio || 0) * 100) + '%') + '）';
}
let renderPhyHooked = () => { };

function p3frame(now) {
  if (!p3on) return;
  /* 视图被切到化学页 / 浏览器标签在后台时不画：省 CPU，也避免把隐藏期间的空闲算进 fps */
  if (document.hidden || !p3cvs || p3cvs.offsetParent === null) {
    p3stat.lastFpsAt = now; p3stat.frames = 0;
    return;
  }
  if (!p3t0) p3t0 = now;
  const ctx = p3ctx;
  if (!ctx) return;
  p3halfUpdate();
  const W = p3W, H = p3H;
  ctx.setTransform(p3Dpr, 0, 0, p3Dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  /* 背景渐变 */
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#121c2c'); bg.addColorStop(1, '#0b1220');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  /* 台面光斑：给 y=0 桌面一层柔和的中心亮区，器材才有"摆在桌上"的接触感 */
  const tg = ctx.createRadialGradient(W * 0.5, H * 0.66, Math.min(W, H) * 0.06, W * 0.5, H * 0.66, Math.min(W, H) * 0.72);
  tg.addColorStop(0, 'rgba(74,124,172,.30)');
  tg.addColorStop(0.55, 'rgba(38,72,108,.16)');
  tg.addColorStop(1, 'rgba(10,18,28,0)');
  ctx.fillStyle = tg;
  ctx.fillRect(0, 0, W, H);

  /* 桌面网格（y = 0 平面） */
  const grid = [];
  for (let i = -10; i <= 10; i++) {
    grid.push([[i, 0, -8], [i, 0, 8]]);
    grid.push([[-10, 0, i], [10, 0, i]]);
  }
  ctx.lineWidth = 1;
  grid.forEach(([a, b]) => {
    const pa = p3proj(V(a[0], a[1], a[2])), pb = p3proj(V(b[0], b[1], b[2]));
    if (pa.z < 0.5 || pb.z < 0.5) return;
    const major = (Math.abs((a[0] + a[2]) % 5) < 0.001) || (Math.abs((b[0] + b[2]) % 5) < 0.001);
    ctx.strokeStyle = major ? 'rgba(104,160,222,.24)' : 'rgba(84,126,178,.11)';
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  });

  const items = [];
  /* 器材面 */
  P.parts.forEach(p => {
    const m = p3modelOf(p, now);
    const sel = P.sel === p.id || (P.selMulti || []).indexOf(p.id) >= 0;
    m.faces.forEach(f => {
      const pr = f.p.map(q => p3proj(q));
      if (pr.some(q => q.z < 0.6)) return;
      const d = (pr[0].z + pr[1].z + pr[2].z + (pr[3] ? pr[3].z : pr[0].z)) / (pr[3] ? 4 : 3);
      items.push({ kind: 'face', d, pts: pr, color: p3shade(f.p[0], f.p[1], f.p[2], f.col, f.opt), sel, partId: p.id, glass: p3matOf(f.col).m === 'glass' });
    });
    p3stat.faces += m.faces.length;
    /* 面板丝印：投影到屏幕上，再用仿射把文字贴上那一块四边形 */
    (m.decals || []).forEach(dc => {
      const pr = dc.p.map(q => p3proj(q));
      if (pr.some(q => q.z < 0.6)) return;
      const cr = (pr[1].x - pr[0].x) * (pr[3].y - pr[0].y) - (pr[1].y - pr[0].y) * (pr[3].x - pr[0].x);
      if (cr <= 0) return;                     /* 背面朝镜头就不画 */
      const d = (pr[0].z + pr[1].z + pr[2].z + pr[3].z) / 4 - 0.02;
      items.push({ kind: 'decal', d, pts: pr, text: dc.text });
    });
    /* 落影：器材越高影子越大越淡（软阴影），影圈半径随高度外扩 */
    const pose = m.pose;
    let topY = 0.3;
    m.faces.forEach(f => f.p.forEach(q => { if (q.y > topY) topY = q.y; }));
    const lift = Math.max(0.12, topY);
    const cs = [];
    for (let a = 0; a < 12; a++) {
      const th = (a / 12) * Math.PI * 2;
      const k = 0.52 + lift * 0.16;
      cs.push(p3proj(V(pose.cx + Math.cos(th) * pose.w * k, 0.012, pose.cz + Math.sin(th) * pose.h * k)));
    }
    items.push({ kind: 'shadow', d: 999, pts: cs, partId: p.id, lift });
  });
  /* 导线 */
  const wires = p3wires(now);
  wires.segs.forEach(sg => {
    const a = p3proj(sg.a), b = p3proj(sg.b);
    if (a.z < 0.6 || b.z < 0.6) return;
    items.push({ kind: 'wire', d: (a.z + b.z) / 2, a, b, lock: !!sg.lock });
  });
  wires.dots.forEach(dt => {
    const q = p3proj(dt.p);
    if (q.z < 0.6 || !isFinite(q.x) || !isFinite(q.y)) return;
    const r = 3.2 + 4 * clamp(dt.cur * 3, 0, 1);
    if (!isFinite(r)) return;
    items.push({ kind: 'dot', d: q.z - 0.3, q, r });
  });
  /* 导线折点抓手：选中那根线时放大成亮青方块的，其它是空心小方块 */
  (wires.pts || []).forEach(dt => {
    const q = p3proj(dt.p);
    if (!isFinite(q.x) || !isFinite(q.y) || q.z < -6) return;
    items.push({ kind: 'pdot', d: q.z - 0.36, q, hot: !!dt.hot });
  });
  /* 正在拖的导线端点 / 正在拉的新导线：一根亮青虚线挂在光标与固定端之间，靠近接线柱时亮圈提示 */
  if (p3drag && (p3drag.mode === 'wire' || p3drag.mode === 'new')) {
    const a = p3proj(p3drag.fixed);
    const b = p3drag.px || p3proj(p3drag.cur);
    if (a.z > 0.6 && b && (b.z == null || b.z > 0.6)) {
      items.push({
        kind: 'templine', d: -1, a, b,
        fresh: p3drag.mode === 'new',
        snap: p3drag.snap ? { x: p3drag.snap.x, y: p3drag.snap.y } : null
      });
    }
  }
  /* 手的落影（先画，垫在手下面） */
  if (p3hand.on || p3hand.idle) {
    const pcx = p3hand.pos.x + (p3hand.aim.x - p3hand.pos.x) * 0.42;
    const pcz = p3hand.pos.z + (p3hand.aim.z - p3hand.pos.z) * 0.42;
    const cs = [];
    for (let a = 0; a < 12; a++) {
      const th = (a / 12) * Math.PI * 2;
      cs.push(p3proj(V(pcx + Math.cos(th) * 1.05, 0.014, pcz + Math.sin(th) * 0.85)));
    }
    items.push({ kind: 'shadow', d: 997, pts: cs, soft: true });
  }

  /* 手 */
  if (p3hand.on || p3hand.idle) {
    const fs = p3handFaces({ pos: p3hand.pos, aim: p3hand.aim, curl: p3hand.curl });
    fs.forEach(f => {
      const pr = f.p.map(q => p3proj(q));
      if (pr.some(q => q.z < 0.4)) return;
      const d = (pr[0].z + pr[1].z + pr[2].z + (pr[3] ? pr[3].z : pr[0].z)) / (pr[3] ? 4 : 3);
      items.push({ kind: 'face', d: d - 0.5, pts: pr, color: p3shade(f.p[0], f.p[1], f.p[2], f.col, { skin: 1 }), skin: true });
    });
  }

  items.sort((a, b) => b.d - a.d);
  items.forEach(it => {
    if (it.kind === 'shadow') {
      /* 软阴影：椭圆径向渐变，中心实、边缘化开；器材越高越淡越散 */
      let x1 = 1e9, x2 = -1e9, y1 = 1e9, y2 = -1e9;
      it.pts.forEach(q => { if (q.x < x1) x1 = q.x; if (q.x > x2) x2 = q.x; if (q.y < y1) y1 = q.y; if (q.y > y2) y2 = q.y; });
      const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
      const rx = Math.max(3, (x2 - x1) / 2), ry = Math.max(3, (y2 - y1) / 2);
      const lift = it.lift || 0.3;
      const spread = 1 + Math.min(0.55, lift * 0.20);
      const al = (it.soft ? 0.30 : 0.46) / (1 + lift * 0.24);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * spread);
      g.addColorStop(0, `rgba(3,8,16,${al.toFixed(3)})`);
      g.addColorStop(0.58, `rgba(3,8,16,${(al * 0.52).toFixed(3)})`);
      g.addColorStop(1, 'rgba(3,8,16,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rx * spread, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    if (it.kind === 'face') {
      ctx.beginPath();
      it.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.closePath();
      ctx.fillStyle = it.color;
      ctx.fill();
      ctx.strokeStyle = it.skin ? 'rgba(180,140,120,.35)' : (it.glass ? 'rgba(150,196,224,.10)' : 'rgba(8,16,26,.28)');
      ctx.lineWidth = 0.7;
      ctx.stroke();
      if (it.sel) {
        ctx.strokeStyle = 'rgba(124,231,255,.9)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      return;
    }
    if (it.kind === 'decal') {
      const q = it.pts;
      const dx = { x: q[1].x - q[0].x, y: q[1].y - q[0].y };
      const dy = { x: q[3].x - q[0].x, y: q[3].y - q[0].y };
      const Lx = Math.hypot(dx.x, dx.y), Ly = Math.hypot(dy.x, dy.y);
      if (Lx < 14 || Ly < 7) return;            /* 太小的丝印不画，免成噪点 */
      const Wl = 100, Hl = Math.max(4, 100 * (Ly / Lx));
      const a = dx.x / Wl, b = dx.y / Wl, c = dy.x / Hl, d = dy.y / Hl;
      ctx.save();
      ctx.setTransform(a * p3Dpr, b * p3Dpr, c * p3Dpr, d * p3Dpr, q[0].x * p3Dpr, q[0].y * p3Dpr);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let fs = Math.min(40, Hl * 0.58);
      ctx.font = '700 ' + fs.toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
      const tw = ctx.measureText(it.text).width;
      if (tw > Wl * 0.92) {
        fs *= (Wl * 0.92) / tw;
        ctx.font = '700 ' + fs.toFixed(1) + 'px "Segoe UI", system-ui, sans-serif';
      }
      ctx.lineWidth = Math.max(0.8, fs * 0.12);
      ctx.strokeStyle = 'rgba(14,22,34,.62)';
      ctx.strokeText(it.text, Wl / 2, Hl / 2);
      ctx.fillStyle = 'rgba(242,247,253,.94)';
      ctx.fillText(it.text, Wl / 2, Hl / 2);
      ctx.restore();
      return;
    }
    if (it.kind === 'wire') {
      /* 锁定走向的导线在 3D 里也是暖黄虚线，和 2D 画布一眼对得上 */
      ctx.strokeStyle = it.lock ? 'rgba(216,192,122,.95)' : 'rgba(226,236,248,.86)';
      ctx.lineWidth = it.lock ? 2.4 : 2.2;
      if (it.lock && ctx.setLineDash) ctx.setLineDash([6, 4]);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(it.a.x, it.a.y); ctx.lineTo(it.b.x, it.b.y); ctx.stroke();
      if (ctx.setLineDash) ctx.setLineDash([]);
      return;
    }
    if (it.kind === 'templine') {
      /* 拖端点 / 拉新线时那根还在半空的线：亮青色虚线；拉新线起点画个小接点 */
      ctx.strokeStyle = 'rgba(126,226,255,.92)';
      ctx.lineWidth = it.fresh ? 2.6 : 2.2;
      if (ctx.setLineDash) ctx.setLineDash([7, 5]);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(it.a.x, it.a.y); ctx.lineTo(it.b.x, it.b.y); ctx.stroke();
      if (ctx.setLineDash) ctx.setLineDash([]);
      if (it.fresh) {
        ctx.fillStyle = 'rgba(160,246,255,.95)';
        ctx.beginPath(); ctx.arc(it.a.x, it.a.y, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      if (it.snap) {
        ctx.strokeStyle = 'rgba(150,244,255,.95)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(it.snap.x, it.snap.y, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(150,244,255,.22)';
        ctx.beginPath(); ctx.arc(it.snap.x, it.snap.y, 9, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    if (it.kind === 'pdot') {
      /* 导线折点：空心的方形小抓手，选中那根线时放大成亮青实心 */
      const q = it.q;
      const r = it.hot ? 4.6 : 3.2;
      ctx.beginPath();
      ctx.rect(q.x - r, q.y - r, r * 2, r * 2);
      if (it.hot) {
        ctx.fillStyle = 'rgba(126,234,255,.95)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(8,22,34,.9)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(18,38,56,.72)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(150,214,246,.75)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      return;
    }
    if (it.kind === 'dot') {
      const g = ctx.createRadialGradient(it.q.x, it.q.y, 0, it.q.x, it.q.y, it.r * 2.2);
      g.addColorStop(0, 'rgba(140,244,255,1)');
      g.addColorStop(0.45, 'rgba(96,210,255,.55)');
      g.addColorStop(1, 'rgba(96,210,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(it.q.x, it.q.y, it.r * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#eaffff';
      ctx.beginPath(); ctx.arc(it.q.x, it.q.y, it.r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
  });

  /* 手部动画推进（到按压帧才真正改电路状态，保证"手碰到了才动作"） */
  if (p3hand.mode === 'slide') {
    /* 拖滑片：手一直贴住滑片，滑片到哪手到哪 */
    const sp = P.parts.find(x => x.id === p3hand.partId);
    if (sp) {
      p3hand.aim = p3handSlideAim(sp);
      const back = P3_REACH * 1.34;
      p3hand.pos = {
        x: p3hand.aim.x - P3_APPROACH.x * back,
        y: p3hand.aim.y - P3_APPROACH.y * back,
        z: p3hand.aim.z - P3_APPROACH.z * back
      };
      p3hand.curl = 0.5; p3hand.s = 1;
    }
  } else if (p3hand.rel) {
    /* 松手后把手收回去 */
    const k = clamp((now - p3hand.rel) / 520, 0, 1);
    const e = 1 - k * k * (3 - 2 * k);
    const aim = p3hand.relAim || p3hand.aim;
    const back = P3_REACH + (1 - e) * 5.0;
    p3hand.aim = aim;
    p3hand.pos = {
      x: aim.x - P3_APPROACH.x * back,
      y: aim.y - P3_APPROACH.y * back,
      z: aim.z - P3_APPROACH.z * back
    };
    p3hand.curl = 0.5 * e + 0.12 * (1 - e);
    p3hand.s = e;
    if (k >= 1) { p3hand.rel = 0; p3hand.on = false; }
  } else if (p3hand.on) {
    const r = p3handStep(now, p3applyAct);
    if (r && r.done && p3hintEl) p3hintEl.textContent = '👌 操作完成，手已收回';
  }

  p3stat.frames++;
  if (now - p3stat.lastFpsAt > 1000) {
    p3stat.fps = Math.round((p3stat.frames * 1000) / (now - p3stat.lastFpsAt));
    p3stat.lastFpsAt = now; p3stat.frames = 0;
    const se = document.getElementById('phy-3dstat');
    if (se) se.textContent = p3stat.fps + ' fps · ' + p3stat.faces + ' 面';
    p3stat.faces = 0;
  }
  /* 用定时器驱动而非 rAF：后台标签页/无头环境里 rAF 会被节流或完全停摆 */
}

/* ---------------- 交互：轨道旋转 / 缩放 / 拾取 ---------------- */
function p3pick(mx, my) {
  let best = null;
  P.parts.forEach(p => {
    const m = p3modelOf(p, performance.now());
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9, zs = 0, n = 0;
    m.faces.forEach(f => {
      f.p.forEach(q => {
        const pr = p3proj(q);
        if (pr.z < 0.6) return;
        x1 = Math.min(x1, pr.x); y1 = Math.min(y1, pr.y);
        x2 = Math.max(x2, pr.x); y2 = Math.max(y2, pr.y);
        zs += pr.z; n++;
      });
    });
    if (!n) return;
    if (mx < x1 - 2 || mx > x2 + 2 || my < y1 - 2 || my > y2 + 2) return;
    const z = zs / n;
    if (!best || z < best.z) best = { id: p.id, z };
  });
  return best ? best.id : 0;
}
/* 屏幕点 → 世界射线 → 与地面 y=0 的交点（3D 里拖器材要用） */
function p3unproject(mx, my, zc) {
  const cy = Math.cos(p3cam.yaw), sy = Math.sin(p3cam.yaw);
  const cp = Math.cos(p3cam.pitch), sp = Math.sin(p3cam.pitch);
  const k = (p3cam.f * Math.min(p3W, p3H)) / Math.max(0.4, zc);
  const x1 = (mx - p3W / 2) / k;
  const y1 = (p3H / 2 - my) / k;
  const z2 = zc - p3cam.dist;
  const y = cp * y1 + sp * z2;
  const z1 = -sp * y1 + cp * z2;
  const x = cy * x1 - sy * z1;
  const z = sy * x1 + cy * z1;
  return { x: x + p3cam.tx, y: y + p3cam.ty, z: z + p3cam.tz };
}
function p3ground(mx, my, tMax) {
  const A = p3unproject(mx, my, p3cam.dist);
  const B = p3unproject(mx, my, p3cam.dist + 20);
  const dy = B.y - A.y;
  if (Math.abs(dy) < 1e-5) return null;
  const t = -A.y / dy;
  /* 画面越靠上，射线越贴着台面走，交点被推得很远；拖导线时允许比拖器材更远的落点 */
  if (!isFinite(t) || t < -0.5 || t > (tMax || 6)) return null;
  return { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t };
}
/* ---------------- 交互：3D 里拖导线端点去改接头 ---------------- */
let p3drag = null;
function p3termWorld(p, i) {
  const q = termPos(p, i);
  if (!q) return null;
  return { x: (q.x - 350) / P3U, y: 0.16, z: (q.y - 280) / P3U };
}
function p3wireEndWorld(k) {
  const s = String(k || '').split(':');
  if (!s[0] || s[0].charAt(0) === 'w') return null;      /* T 接分支点不参与拖拽 */
  const p = P.parts.find(x => x.id === +s[0]);
  return p ? p3termWorld(p, +s[1]) : null;
}
/* 屏幕上离 (mx,my) 最近的接线柱，lim 是像素半径 */
function p3endCands(mx, my, lim) {
  const out = [];
  P.parts.forEach(p => {
    const d = PARTS[p.type];
    (d.terms || []).forEach((t, i) => {
      const w = p3termWorld(p, i);
      if (!w) return;
      const q = p3proj(w);
      if (q.z < 0.6) return;
      const dist = Math.hypot(q.x - mx, q.y - my);
      if (dist <= lim) out.push({ key: p.id + ':' + i, d: dist, x: q.x, y: q.y, w });
    });
  });
  out.sort((a, b) => a.d - b.d);
  return out;
}
function p3pickEnd(mx, my) {
  let best = null;
  P.wires.forEach((w, i) => {
    ['a', 'b'].forEach(which => {
      const wp = p3wireEndWorld(w[which]);
      if (!wp) return;
      const q = p3proj(wp);
      if (q.z < 0.6) return;
      const dist = Math.hypot(q.x - mx, q.y - my);
      if (dist <= 15 && (!best || dist < best.d)) best = { wi: i, which, d: dist, w: wp };
    });
  });
  return best;
}

function p3bind() {
  if (!p3cvs) return;
  let drag = null, moved = 0;
  const local = e => {
    const r = p3cvs.getBoundingClientRect();
    return { mx: e.clientX - r.left, my: e.clientY - r.top };
  };
  p3cvs.addEventListener('pointerdown', e => {
    const { mx, my } = local(e);
    /* 导线端点优先：按住端点就能把它拖到别的接线柱上 */
    const we = p3pickEnd(mx, my);
    if (we) {
      const w = P.wires[we.wi];
      const other = we.which === 'a' ? 'b' : 'a';
      const fixed = p3wireEndWorld(w[other]) || we.w;
      drag = { mode: 'wire', wi: we.wi, which: we.which, mx0: mx, my0: my };
      p3drag = { mode: 'wire', wi: we.wi, which: we.which, fixed, cur: we.w, px: { x: mx, y: my }, snap: null };
      moved = 0;
      P.selWire = we.wi; P.sel = null; P.selMulti = [];
      if (p3hintEl) p3hintEl.textContent = '🔌 拖住导线端点，松手落在接线柱上就改接';
      try { p3cvs.setPointerCapture(e.pointerId); } catch (err) { }
      return;
    }
    const id = p3pick(mx, my);
    const p = id ? P.parts.find(x => x.id === id) : null;
    /* 折点：拖它就是把导线中间那个拐点挪个位置（和 2D 画布上拖折点等价） */
    const pt = p3pickPt(mx, my);
    if (pt && !p3pickEnd(mx, my)) {
      drag = { mode: 'pt', wi: pt.wi, k: pt.k, mx0: mx, my0: my };
      moved = 0;
      P.selWire = pt.wi; P.sel = null; P.selMulti = [];
      if (p3hintEl) p3hintEl.textContent = '📐 拖住导线折点改走向，松手即成新路径';
      try { renderPhyHooked(); } catch (err) { }
      try { p3cvs.setPointerCapture(e.pointerId); } catch (err) { }
      return;
    }
    /* 按在接线柱上：从这里拉一根新导线（端点拾取已先排除，故按住已有端点不会走到这） */
    const tc = p3endCands(mx, my, 11);
    if (tc.length) {
      const c0 = tc[0];
      drag = { mode: 'new', k0: c0.key, mx0: mx, my0: my };
      p3drag = { mode: 'new', fixed: c0.w, cur: c0.w, px: { x: mx, y: my }, snap: null };
      moved = 0;
      P.selWire = null; P.sel = null; P.selMulti = [];
      if (p3hintEl) p3hintEl.textContent = '🔌 从接线柱 ' + c0.key + ' 拉一根新线，松手落在另一个接线柱上';
      try { p3cvs.setPointerCapture(e.pointerId); } catch (err) { }
      return;
    }
    const g = p ? p3ground(mx, my) : null;
    moved = 0;
    if (p && g) {
      if (p.type === 'rheostat') {
        /* 按在变阻器上：手指抓住滑片拖，拖到哪 ratio 就是哪 */
        const r0 = clamp(p.props.ratio == null ? 0.5 : p.props.ratio, 0, 1);
        const rp = p3slideRatioOf(p, p3slideLocalX(p, g.x, g.z).lx);
        drag = { mode: 'slide', id: p.id, off: r0 - rp, mx0: mx, my0: my, r0: r0 };
        moved = 0;
        P.sel = p.id; P.selWire = null; P.selMulti = [];
        p3handSlideStart(p);
        if (p3hintEl) p3hintEl.textContent = '✋ 抓住滑片左右拖，边拖电阻边变';
        try { renderPhyHooked(); } catch (err) { }
        try { p3cvs.setPointerCapture(e.pointerId); } catch (err) { }
        return;
      }
      /* 按在器材上：进入拖动模式，拖动时不再转视角 */
      const pose = p3pose(p);
      drag = { mode: 'move', id: p.id, ox: g.x - pose.cx, oz: g.z - pose.cz, x0: p.x, y0: p.y, mx0: mx, my0: my, yaw: p3cam.yaw, pitch: p3cam.pitch };
      P.sel = p.id; P.selWire = null; P.selMulti = [];
      if (p3hintEl) p3hintEl.textContent = '👆 按住拖动「' + PARTS[p.type].name + '」可移动位置';
      try { renderPhyHooked(); } catch (err) { }
      try { p3cvs.setPointerCapture(e.pointerId); } catch (err) { }
      return;
    }
    drag = { mode: 'orbit', x: e.clientX, y: e.clientY, yaw: p3cam.yaw, pitch: p3cam.pitch };
    try { p3cvs.setPointerCapture(e.pointerId); } catch (err) { }
  });
  p3cvs.addEventListener('pointermove', e => {
    if (!drag) return;
    if (drag.mode === 'wire' || drag.mode === 'new') {
      const { mx, my } = local(e);
      moved = Math.max(moved, Math.abs(mx - drag.mx0) + Math.abs(my - drag.my0));
      const g = p3ground(mx, my, 60);
      if (p3drag) { p3drag.px = { x: mx, y: my }; if (g) p3drag.cur = { x: g.x, y: 0.16, z: g.z }; }
      const cs = p3endCands(mx, my, 30);
      if (p3drag) p3drag.snap = cs.length ? cs[0] : null;
      return;
    }
    if (drag.mode === 'pt') {
      const { mx, my } = local(e);
      moved = Math.max(moved, Math.abs(mx - drag.mx0) + Math.abs(my - drag.my0));
      const g = p3ground(mx, my, 60);
      const w = P.wires[drag.wi];
      if (!g || !w) return;
      const cx = Math.round(clamp(g.x * P3U + 350, 4, 696));
      const cy = Math.round(clamp(g.z * P3U + 280, 4, 556));
      try { wireMovePoint(w, drag.k, cx, cy); } catch (err) { return; }
      P.res = solveCircuit();
      try { renderPhyHooked(); } catch (err) { }
      if (p3hintEl) p3hintEl.textContent = '📐 折点 (' + cx + ', ' + cy + ') · 松手定住';
      return;
    }
    if (drag.mode === 'slide') {
      const { mx, my } = local(e);
      moved = Math.max(moved, Math.abs(mx - drag.mx0) + Math.abs(my - drag.my0));
      const g = p3ground(mx, my);
      const p = P.parts.find(x => x.id === drag.id);
      if (!g || !p) return;
      const nr = clamp(p3slideRatioOf(p, p3slideLocalX(p, g.x, g.z).lx) + drag.off, 0.02, 0.98);
      const cur = p.props.ratio == null ? 0.5 : p.props.ratio;
      if (Math.abs(nr - cur) > 0.002) {
        p.props.ratio = nr;
        P.res = solveCircuit();
        try { renderPhyHooked(); } catch (err) { }
        if (p3hintEl) p3hintEl.textContent = '✋ 滑片 ' + Math.round(nr * 100) + '% · 接入 ' +
          (Math.round((p.props.rmax || 20) * nr * 10) / 10) + 'Ω';
      }
      return;
    }
    if (drag.mode === 'move') {
      const { mx, my } = local(e);
      moved = Math.max(moved, Math.abs(mx - drag.mx0) + Math.abs(my - drag.my0));
      const g = p3ground(mx, my);
      const p = P.parts.find(x => x.id === drag.id);
      if (!g || !p) return;
      const d = PARTS[p.type];
      p.x = Math.round(clamp((g.x - drag.ox) * P3U + 350 - d.w / 2, 6, 664));
      p.y = Math.round(clamp((g.z - drag.oz) * P3U + 280 - d.h / 2, 6, 514));
      try { renderPhyHooked(); } catch (err) { }
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
    p3cam.yaw = drag.yaw - dx * 0.008;
    p3cam.pitch = clamp(drag.pitch + dy * 0.006, 0.18, 1.32);
  });
  p3cvs.addEventListener('pointerup', e => {
    if (drag && drag.mode === 'pt') {
      const w = P.wires[drag.wi];
      const ab = w ? wireAB(w) : null;
      const q = ab ? (p3ptsAbs(w, ab)[drag.k] || null) : null;
      if (p3hintEl) {
        p3hintEl.textContent = q
          ? '📐 折点已移到 (' + Math.round(q.x) + ', ' + Math.round(q.y) + ')'
          : '📐 折点已更新';
      }
      drag = null;
      try { renderPhyHooked(); } catch (err) { }
      return;
    }
    if (drag && drag.mode === 'new') {
      const { mx, my } = local(e);
      const cs = p3endCands(mx, my, 30);
      const c = cs.length ? cs[0] : null;
      p3drag = null;
      if (c && c.key !== drag.k0) {
        const a = drag.k0, b = c.key;
        const dup = P.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a));
        if (!dup) P.wires.push({ a, b });
        P.res = solveCircuit();
        P.selWire = dup ? P.selWire : P.wires.length - 1;
        if (p3hintEl) p3hintEl.textContent = dup
          ? '🔌 这两根接线柱之间已经有导线了'
          : '🔌 已新建导线 ' + a + ' → ' + b;
      } else if (p3hintEl) {
        p3hintEl.textContent = c ? '没接到别的接线柱，没生成导线' : '松手处没有接线柱，没生成导线';
      }
      drag = null;
      try { renderPhyHooked(); } catch (err) { }
      return;
    }
    if (drag && drag.mode === 'wire') {
      const { mx, my } = local(e);
      const w = P.wires[drag.wi];
      const other = drag.which === 'a' ? 'b' : 'a';
      const cs = p3endCands(mx, my, 30);
      const c = cs.length ? cs[0] : null;
      p3drag = null;
      if (w && c && c.key !== String(w[other])) {
        w[drag.which] = c.key;
        P.res = solveCircuit();
        if (p3hintEl) p3hintEl.textContent = '🔌 导线已改接到接线柱 ' + c.key;
      } else if (p3hintEl) {
        p3hintEl.textContent = c ? '没接到新的接线柱，导线保持原样' : '松手处没有接线柱，导线保持原样';
      }
      drag = null;
      try { renderPhyHooked(); } catch (err) { }
      return;
    }
    if (drag && drag.mode === 'slide') {
      const p = P.parts.find(x => x.id === drag.id);
      if (p && moved > 2) {
        p3handRelease();
        if (p3hintEl) p3hintEl.textContent = '✋ 松手：滑片停在 ' + Math.round((p.props.ratio || 0) * 100) + '%，接入 ' +
          (Math.round((p.props.rmax || 20) * (p.props.ratio || 0) * 10) / 10) + 'Ω';
        try { renderPhyHooked(); } catch (err) { }
      } else if (p) {
        /* 只是点一下：老做法，走一次"按下"动画把滑片推一档 */
        p3hand.mode = null;
        p3handPlay(p, 'press');
        if (p3hintEl) p3hintEl.textContent = '👆 正在操作「滑动变阻器」…';
      }
      drag = null;
      return;
    }
    if (drag && drag.mode === 'move') {
      const p = P.parts.find(x => x.id === drag.id);
      const dd = p ? PARTS[p.type] : null;
      if (p && moved > 2) {
        if (p3hintEl) p3hintEl.textContent = '已移动「' + dd.name + '」到 (' + Math.round(p.x) + ', ' + Math.round(p.y) + ')';
        try { renderPhyHooked(); } catch (err) { }
      } else if (p) {
        /* 没拖动就是单击：选中 + 出手操作 */
        P.sel = p.id;
        try { renderPhyHooked(); } catch (err) { }
        if (p.type === 'switch' || p.type === 'spdt' || p.type === 'rheostat') {
          p3handPlay(p, 'press');
          if (p3hintEl) p3hintEl.textContent = '👆 正在操作「' + dd.name + '」…';
        } else if (p3hintEl) {
          p3hintEl.textContent = '已选中「' + dd.name + '」，属性卡已打开';
        }
      }
      drag = null;
      return;
    }
    if (drag && moved < 5) {
      const { mx, my } = local(e);
      const id = p3pick(mx, my);
      if (id) {
        const p = P.parts.find(x => x.id === id);
        P.sel = id; P.selWire = null; P.selMulti = [];
        try { renderPhyHooked(); } catch (err) { }
        /* 点开关 / 双掷开关 / 滑片：出手操作（带真人手动画） */
        if (p && (p.type === 'switch' || p.type === 'spdt' || p.type === 'rheostat')) {
          p3handPlay(p, 'press');
          if (p3hintEl) p3hintEl.textContent = '👆 正在操作「' + PARTS[p.type].name + '」…';
        } else if (p && p3hintEl) {
          p3hintEl.textContent = '已选中「' + PARTS[p.type].name + '」，属性卡已打开';
        }
      }
    }
    drag = null;
  });
  p3cvs.addEventListener('wheel', e => {
    e.preventDefault();
    p3cam.dist = clamp(p3cam.dist * (1 + (e.deltaY > 0 ? 0.08 : -0.08)), 10, 60);
  }, { passive: false });
  window.addEventListener('resize', () => { if (p3on) p3resize(); });
}

/* ---------------- 对外：开关 3D 视图 ---------------- */
export function p3setOn(on) {
  p3on = !!on;
  const cvs = document.getElementById('phy3d');
  const svg = document.getElementById('phy-svg');
  const tbl = document.getElementById('phy-tblayer');
  const info = document.getElementById('phy-3dinfo');
  const btn = document.getElementById('phy-mode3d');
  if (cvs) cvs.classList.toggle('on', p3on);
  if (svg) svg.style.visibility = p3on ? 'hidden' : '';
  if (tbl) tbl.style.display = p3on ? 'none' : '';
  if (info) info.classList.toggle('on', p3on);
  if (btn) btn.classList.toggle('on', p3on);
  const env = document.getElementById('phy-env');
  if (env) env.textContent = '电与磁 · ' + (p3on ? '3D 实物' : (P.mode === 'sym' ? '电路图' : '实物图'));
  if (p3on) {
    p3cvs = cvs; p3ctx = cvs ? cvs.getContext('2d') : null;
    p3hintEl = document.getElementById('phy-3dhint');
    if (cvs && !cvs.__b) { cvs.__b = true; p3bind(); }
    p3resize();
    p3t0 = 0; p3stat.lastFpsAt = performance.now();
    if (!p3raf) p3loop();
    if (p3hintEl) p3hintEl.textContent = '拖动旋转视角 · 滚轮缩放 · 点开关/滑片 = 出手操作';
  } else {
    if (p3rafId) { cancelAnimationFrame(p3rafId); p3rafId = 0; }
    p3raf = 0;
    p3hand.on = false;
  }
  return p3on;
}
export function p3isOn() { return p3on; }
export function p3resetCam() {
  Object.assign(p3cam, CAM0);
  return p3cam;
}
export function p3orbit(dyaw, dpitch) {
  p3cam.yaw += dyaw || 0;
  p3cam.pitch = clamp(p3cam.pitch + (dpitch || 0), 0.18, 1.32);
  return p3cam;
}
export function p3zoom(k) { p3cam.dist = clamp(p3cam.dist * k, 10, 60); return p3cam.dist; }
export function p3play(partId, act) {
  const p = P.parts.find(x => x.id === partId) || P.parts.find(x => x.type === 'switch');
  if (!p) return null;
  p3handPlay(p, act || 'press');
  return p.id;
}
export function p3handIdle(on) {
  p3hand.idle = !!on;
  if (on) {
    const st = p3handPlace({ id: 0, type: 'switch', x: 300, y: 300, rot: 0, scale: 1, props: {} }, 0.72, 0.2);
    p3hand.pos = st.pos; p3hand.aim = st.aim; p3hand.curl = 0.2;
  }
  return p3hand.idle;
}
export function p3handPose(partId, s, curl) {
  const p = P.parts.find(x => x.id === partId);
  if (!p) return null;
  const st = p3handPlace(p, s == null ? 1 : s, curl == null ? 0.8 : curl);
  p3hand.idle = true; p3hand.on = false;
  p3hand.pos = st.pos; p3hand.aim = st.aim; p3hand.curl = st.curl;
  return { pos: st.pos, aim: st.aim };
}
export function p3handState() { return { on: p3hand.on, mode: p3hand.mode, aim: { x: +p3hand.aim.x.toFixed(2), y: +p3hand.aim.y.toFixed(2), z: +p3hand.aim.z.toFixed(2) }, partId: p3hand.partId, curl: +p3hand.curl.toFixed(2), pos: { x: +p3hand.pos.x.toFixed(2), y: +p3hand.pos.y.toFixed(2), z: +p3hand.pos.z.toFixed(2) } }; }
export function p3camState() { return { yaw: +p3cam.yaw.toFixed(3), pitch: +p3cam.pitch.toFixed(3), dist: +p3cam.dist.toFixed(2) }; }
/* 材质/丝印/阴影的探针入口：给自动化测试读参数用，不参与渲染 */
export function p3matProbe(col) { return p3matOf(col); }
export function p3labelProbe(p) { return p3labelOf(p); }
export function p3projProbe(x, y, z) { return p3proj({ x, y, z }); }
export function p3groundProbe(mx, my) { return p3ground(mx, my); }
/* 拉新线探针：给定像素点，返回该点能起线的接线柱与当前导线数 */
export function p3newProbe(mx, my) {
  const cs = p3endCands(mx, my, 11);
  return { term: cs.length ? { key: cs[0].key, x: +cs[0].x.toFixed(1), y: +cs[0].y.toFixed(1) } : null, wires: P.wires.length };
}
/* 折点探针：每根导线的折点屏幕位置 + 画布坐标 */
export function p3ptProbe() {
  const out = [];
  P.wires.forEach((w, i) => {
    const ab = wireAB(w);
    if (!ab) return;
    p3ptsAbs(w, ab).forEach((q, k) => {
      const pr = p3proj(p3ptWorld(q));
      out.push({ wi: i, k, x: +pr.x.toFixed(1), y: +pr.y.toFixed(1), z: +pr.z.toFixed(2), cx: +q.x.toFixed(1), cy: +q.y.toFixed(1) });
    });
  });
  return out;
}
export function p3endProbe() {
  const out = [];
  P.wires.forEach((w, i) => {
    ['a', 'b'].forEach(k => {
      const wp = p3wireEndWorld(w[k]);
      if (!wp) return;
      const q = p3proj(wp);
      out.push({ wi: i, which: k, key: String(w[k]), x: +q.x.toFixed(1), y: +q.y.toFixed(1) });
    });
  });
  return out;
}
export function p3termProbe() {
  return p3endCands(-1e6, -1e6, 1e9).map(c => ({ key: c.key, x: +c.x.toFixed(1), y: +c.y.toFixed(1) }));
}
export function p3poseProbe(id) { const p = P.parts.find(q => q.id === id); if (!p) return null; const s = p3pose(p); return { cx: +s.cx.toFixed(3), cz: +s.cz.toFixed(3), w: +s.w.toFixed(3), h: +s.h.toFixed(3) }; }
export function p3shadeProbe(a, b, c, col, opt) { return p3shade(a, b, c, col, opt); }
export function p3stats() { return { faces: p3stat.faces, fps: p3stat.fps, handFired: p3stat.handFired, on: p3on, parts: P.parts.length }; }
export function p3setHook(fn) { if (typeof fn === 'function') renderPhyHooked = fn; }
export const P3 = { cam: p3cam, hand: p3hand, stat: p3stat };
