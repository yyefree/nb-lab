/* phy3d/hand3d.js — 3D 视图里的「手」与操作动画（v5.120 从 phy3d/scene3d.js 拆出）
   手掌 + 四指 + 拇指的关节盒体、伸手/按压/收回的关键帧，以及拖动滑片时的握持姿态。 */

import { S3 } from './state3d.js';
import { clamp } from '../core/util.js';
import { COL, p3ell, p3mk, p3pose, p3tube } from './geom3d.js';
import { P, PARTS, termPos, partRot, partScale, solveCircuit, wireChain, wireAB, wirePtsAbs, wireMovePoint } from '../phy/core.js';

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


/* ---------------- 手部动作编排 ---------------- */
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

const p3hand = {
  on: false, idle: false, t0: 0, dur: 1250, act: null, partId: 0, fired: false,
  pos: { x: -3, y: 4, z: 4 }, aim: { x: 0, y: 0, z: 0 }, curl: 0.1, s: 0
};

const P3_REACH = 2.9;                     /* 腕到指尖的手长（世界单位，1 单位≈4cm） */

/* 拖滑片时从右侧伸手，免得整只手盖住变阻器本体 */
const P3_APPROACH = (() => { const v = { x: -0.58, y: -0.62, z: 0.52 }; const l = Math.hypot(v.x, v.y, v.z); return { x: v.x / l, y: v.y / l, z: v.z / l }; })();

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


/* ---- 手按住滑片连续拖动：滑片跟手走，ratio 连续变化，不是点一下跳一格 ---- */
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

/* 每帧更新手的位置/姿态；到按压帧时执行一次动作（保证"手按下去了才动作"） */
function p3handRelease() {
  if (p3hand.mode !== 'slide') return;
  p3hand.relAim = { x: p3hand.aim.x, y: p3hand.aim.y, z: p3hand.aim.z };
  p3hand.mode = null;
  p3hand.rel = performance.now() || 1;
}


/* ---------------- 渲染 ---------------- */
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

export { P3_APPROACH, P3_REACH, p3hand, p3handFaces, p3handPlace, p3handPlay, p3handRelease, p3handSlideAim, p3handSlideStart, p3handStep, p3slideLocalX, p3slideRatioOf };
