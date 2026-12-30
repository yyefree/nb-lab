/* phy3d/scene3d.js — 物理电学「3D 实物 + 真人操作动画」视图（v5.120 拆分为 state3d/geom3d/hand3d 三层）
   本文件保留：主循环与节流、画布尺寸同步、拾取与拖拽交互绑定、对外 API 与探针接口。
   几何/着色在 geom3d.js，手部动画在 hand3d.js，共享可变状态在 state3d.js。 */

import { S3, CAM0 } from './state3d.js';
import { P, PARTS, termPos, partRot, partScale, solveCircuit, wireChain, wireAB, wirePtsAbs, wireMovePoint } from '../phy/core.js';
import { clamp } from '../core/util.js';
import { P3U, V, p3halfUpdate, p3labelOf, p3matOf, p3modelOf, p3pickPt, p3pose, p3proj, p3ptWorld, p3ptsAbs, p3shade, p3wires } from './geom3d.js';
import { P3_APPROACH, P3_REACH, p3hand, p3handFaces, p3handPlace, p3handPlay, p3handRelease, p3handSlideAim, p3handSlideStart, p3handStep, p3slideLocalX, p3slideRatioOf } from './hand3d.js';


function p3loop() {
  if (S3.raf) return;
  S3.raf = 1; S3.lastAt = 0;
  const tick = (t) => {
    if (!S3.raf) return;
    if (t - S3.lastAt >= 30) { S3.lastAt = t; try { p3frame(t); } catch (e) { console.warn('p3frame', e); } }
    S3.rafId = requestAnimationFrame(tick);
  };
  S3.rafId = requestAnimationFrame(tick);
}


const p3stat = { faces: 0, fps: 0, lastFpsAt: 0, frames: 0, handDone: 0, handFired: 0 };


/* 动作：点开关 / 拖滑片 / 按双掷开关，都由手来执行 */
function p3resize() {
  if (!S3.cvs) return;
  const st = S3.cvs.parentElement;
  const w = st.clientWidth || 700, h = st.clientHeight || 560;
  S3.dpr = Math.min(2, window.devicePixelRatio || 1);
  S3.cvs.width = Math.round(w * S3.dpr);
  S3.cvs.height = Math.round(h * S3.dpr);
  S3.w = w; S3.h = h;
}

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
  if (S3.hintEl) S3.hintEl.textContent = '👆 手已操作：' + (PARTS[p.type].name) + '（' +
    (p.type === 'switch' ? (p.props.closed ? '合闸' : '断开') : p.type === 'spdt' ? '扳向第 ' + (p.props.pos ? 2 : 1) + ' 掷' : '滑片 ' + Math.round((p.props.ratio || 0) * 100) + '%') + '）';
}


let renderPhyHooked = () => { };


/* ---------------- 交互：轨道旋转 / 缩放 / 拾取 ---------------- */
function p3frame(now) {
  if (!S3.on) return;
  /* 视图被切到化学页 / 浏览器标签在后台时不画：省 CPU，也避免把隐藏期间的空闲算进 fps */
  if (document.hidden || !S3.cvs || S3.cvs.offsetParent === null) {
    p3stat.lastFpsAt = now; p3stat.frames = 0;
    return;
  }
  if (!S3.t0) S3.t0 = now;
  const ctx = S3.ctx;
  if (!ctx) return;
  p3halfUpdate();
  const W = S3.w, H = S3.h;
  ctx.setTransform(S3.dpr, 0, 0, S3.dpr, 0, 0);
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
  if (S3.drag && (S3.drag.mode === 'wire' || S3.drag.mode === 'new')) {
    const a = p3proj(S3.drag.fixed);
    const b = S3.drag.px || p3proj(S3.drag.cur);
    if (a.z > 0.6 && b && (b.z == null || b.z > 0.6)) {
      items.push({
        kind: 'templine', d: -1, a, b,
        fresh: S3.drag.mode === 'new',
        snap: S3.drag.snap ? { x: S3.drag.snap.x, y: S3.drag.snap.y } : null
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
      ctx.setTransform(a * S3.dpr, b * S3.dpr, c * S3.dpr, d * S3.dpr, q[0].x * S3.dpr, q[0].y * S3.dpr);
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
    if (r && r.done && S3.hintEl) S3.hintEl.textContent = '👌 操作完成，手已收回';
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

/* 屏幕点 → 世界射线 → 与地面 y=0 的交点（3D 里拖器材要用） */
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

function p3unproject(mx, my, zc) {
  const cy = Math.cos(S3.cam.yaw), sy = Math.sin(S3.cam.yaw);
  const cp = Math.cos(S3.cam.pitch), sp = Math.sin(S3.cam.pitch);
  const k = (S3.cam.f * Math.min(S3.w, S3.h)) / Math.max(0.4, zc);
  const x1 = (mx - S3.w / 2) / k;
  const y1 = (S3.h / 2 - my) / k;
  const z2 = zc - S3.cam.dist;
  const y = cp * y1 + sp * z2;
  const z1 = -sp * y1 + cp * z2;
  const x = cy * x1 - sy * z1;
  const z = sy * x1 + cy * z1;
  return { x: x + S3.cam.tx, y: y + S3.cam.ty, z: z + S3.cam.tz };
}

/* ---------------- 交互：3D 里拖导线端点去改接头 ---------------- */
function p3ground(mx, my, tMax) {
  const A = p3unproject(mx, my, S3.cam.dist);
  const B = p3unproject(mx, my, S3.cam.dist + 20);
  const dy = B.y - A.y;
  if (Math.abs(dy) < 1e-5) return null;
  const t = -A.y / dy;
  /* 画面越靠上，射线越贴着台面走，交点被推得很远；拖导线时允许比拖器材更远的落点 */
  if (!isFinite(t) || t < -0.5 || t > (tMax || 6)) return null;
  return { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t };
}

function p3termWorld(p, i) {
  const q = termPos(p, i);
  if (!q) return null;
  return { x: (q.x - 350) / P3U, y: 0.16, z: (q.y - 280) / P3U };
}

/* 屏幕上离 (mx,my) 最近的接线柱，lim 是像素半径 */
function p3wireEndWorld(k) {
  const s = String(k || '').split(':');
  if (!s[0] || s[0].charAt(0) === 'w') return null;      /* T 接分支点不参与拖拽 */
  const p = P.parts.find(x => x.id === +s[0]);
  return p ? p3termWorld(p, +s[1]) : null;
}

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


/* ---------------- 对外：开关 3D 视图 ---------------- */
function p3bind() {
  if (!S3.cvs) return;
  let drag = null, moved = 0;
  const local = e => {
    const r = S3.cvs.getBoundingClientRect();
    return { mx: e.clientX - r.left, my: e.clientY - r.top };
  };
  S3.cvs.addEventListener('pointerdown', e => {
    const { mx, my } = local(e);
    /* 导线端点优先：按住端点就能把它拖到别的接线柱上 */
    const we = p3pickEnd(mx, my);
    if (we) {
      const w = P.wires[we.wi];
      const other = we.which === 'a' ? 'b' : 'a';
      const fixed = p3wireEndWorld(w[other]) || we.w;
      drag = { mode: 'wire', wi: we.wi, which: we.which, mx0: mx, my0: my };
      S3.drag = { mode: 'wire', wi: we.wi, which: we.which, fixed, cur: we.w, px: { x: mx, y: my }, snap: null };
      moved = 0;
      P.selWire = we.wi; P.sel = null; P.selMulti = [];
      if (S3.hintEl) S3.hintEl.textContent = '🔌 拖住导线端点，松手落在接线柱上就改接';
      try { S3.cvs.setPointerCapture(e.pointerId); } catch (err) { }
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
      if (S3.hintEl) S3.hintEl.textContent = '📐 拖住导线折点改走向，松手即成新路径';
      try { renderPhyHooked(); } catch (err) { }
      try { S3.cvs.setPointerCapture(e.pointerId); } catch (err) { }
      return;
    }
    /* 按在接线柱上：从这里拉一根新导线（端点拾取已先排除，故按住已有端点不会走到这） */
    const tc = p3endCands(mx, my, 11);
    if (tc.length) {
      const c0 = tc[0];
      drag = { mode: 'new', k0: c0.key, mx0: mx, my0: my };
      S3.drag = { mode: 'new', fixed: c0.w, cur: c0.w, px: { x: mx, y: my }, snap: null };
      moved = 0;
      P.selWire = null; P.sel = null; P.selMulti = [];
      if (S3.hintEl) S3.hintEl.textContent = '🔌 从接线柱 ' + c0.key + ' 拉一根新线，松手落在另一个接线柱上';
      try { S3.cvs.setPointerCapture(e.pointerId); } catch (err) { }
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
        if (S3.hintEl) S3.hintEl.textContent = '✋ 抓住滑片左右拖，边拖电阻边变';
        try { renderPhyHooked(); } catch (err) { }
        try { S3.cvs.setPointerCapture(e.pointerId); } catch (err) { }
        return;
      }
      /* 按在器材上：进入拖动模式，拖动时不再转视角 */
      const pose = p3pose(p);
      drag = { mode: 'move', id: p.id, ox: g.x - pose.cx, oz: g.z - pose.cz, x0: p.x, y0: p.y, mx0: mx, my0: my, yaw: S3.cam.yaw, pitch: S3.cam.pitch };
      P.sel = p.id; P.selWire = null; P.selMulti = [];
      if (S3.hintEl) S3.hintEl.textContent = '👆 按住拖动「' + PARTS[p.type].name + '」可移动位置';
      try { renderPhyHooked(); } catch (err) { }
      try { S3.cvs.setPointerCapture(e.pointerId); } catch (err) { }
      return;
    }
    drag = { mode: 'orbit', x: e.clientX, y: e.clientY, yaw: S3.cam.yaw, pitch: S3.cam.pitch };
    try { S3.cvs.setPointerCapture(e.pointerId); } catch (err) { }
  });
  S3.cvs.addEventListener('pointermove', e => {
    if (!drag) return;
    if (drag.mode === 'wire' || drag.mode === 'new') {
      const { mx, my } = local(e);
      moved = Math.max(moved, Math.abs(mx - drag.mx0) + Math.abs(my - drag.my0));
      const g = p3ground(mx, my, 60);
      if (S3.drag) { S3.drag.px = { x: mx, y: my }; if (g) S3.drag.cur = { x: g.x, y: 0.16, z: g.z }; }
      const cs = p3endCands(mx, my, 30);
      if (S3.drag) S3.drag.snap = cs.length ? cs[0] : null;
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
      if (S3.hintEl) S3.hintEl.textContent = '📐 折点 (' + cx + ', ' + cy + ') · 松手定住';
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
        if (S3.hintEl) S3.hintEl.textContent = '✋ 滑片 ' + Math.round(nr * 100) + '% · 接入 ' +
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
    S3.cam.yaw = drag.yaw - dx * 0.008;
    S3.cam.pitch = clamp(drag.pitch + dy * 0.006, 0.18, 1.32);
  });
  S3.cvs.addEventListener('pointerup', e => {
    if (drag && drag.mode === 'pt') {
      const w = P.wires[drag.wi];
      const ab = w ? wireAB(w) : null;
      const q = ab ? (p3ptsAbs(w, ab)[drag.k] || null) : null;
      if (S3.hintEl) {
        S3.hintEl.textContent = q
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
      S3.drag = null;
      if (c && c.key !== drag.k0) {
        const a = drag.k0, b = c.key;
        const dup = P.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a));
        if (!dup) P.wires.push({ a, b });
        P.res = solveCircuit();
        P.selWire = dup ? P.selWire : P.wires.length - 1;
        if (S3.hintEl) S3.hintEl.textContent = dup
          ? '🔌 这两根接线柱之间已经有导线了'
          : '🔌 已新建导线 ' + a + ' → ' + b;
      } else if (S3.hintEl) {
        S3.hintEl.textContent = c ? '没接到别的接线柱，没生成导线' : '松手处没有接线柱，没生成导线';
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
      S3.drag = null;
      if (w && c && c.key !== String(w[other])) {
        w[drag.which] = c.key;
        P.res = solveCircuit();
        if (S3.hintEl) S3.hintEl.textContent = '🔌 导线已改接到接线柱 ' + c.key;
      } else if (S3.hintEl) {
        S3.hintEl.textContent = c ? '没接到新的接线柱，导线保持原样' : '松手处没有接线柱，导线保持原样';
      }
      drag = null;
      try { renderPhyHooked(); } catch (err) { }
      return;
    }
    if (drag && drag.mode === 'slide') {
      const p = P.parts.find(x => x.id === drag.id);
      if (p && moved > 2) {
        p3handRelease();
        if (S3.hintEl) S3.hintEl.textContent = '✋ 松手：滑片停在 ' + Math.round((p.props.ratio || 0) * 100) + '%，接入 ' +
          (Math.round((p.props.rmax || 20) * (p.props.ratio || 0) * 10) / 10) + 'Ω';
        try { renderPhyHooked(); } catch (err) { }
      } else if (p) {
        /* 只是点一下：老做法，走一次"按下"动画把滑片推一档 */
        p3hand.mode = null;
        p3handPlay(p, 'press');
        if (S3.hintEl) S3.hintEl.textContent = '👆 正在操作「滑动变阻器」…';
      }
      drag = null;
      return;
    }
    if (drag && drag.mode === 'move') {
      const p = P.parts.find(x => x.id === drag.id);
      const dd = p ? PARTS[p.type] : null;
      if (p && moved > 2) {
        if (S3.hintEl) S3.hintEl.textContent = '已移动「' + dd.name + '」到 (' + Math.round(p.x) + ', ' + Math.round(p.y) + ')';
        try { renderPhyHooked(); } catch (err) { }
      } else if (p) {
        /* 没拖动就是单击：选中 + 出手操作 */
        P.sel = p.id;
        try { renderPhyHooked(); } catch (err) { }
        if (p.type === 'switch' || p.type === 'spdt' || p.type === 'rheostat') {
          p3handPlay(p, 'press');
          if (S3.hintEl) S3.hintEl.textContent = '👆 正在操作「' + dd.name + '」…';
        } else if (S3.hintEl) {
          S3.hintEl.textContent = '已选中「' + dd.name + '」，属性卡已打开';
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
          if (S3.hintEl) S3.hintEl.textContent = '👆 正在操作「' + PARTS[p.type].name + '」…';
        } else if (p && S3.hintEl) {
          S3.hintEl.textContent = '已选中「' + PARTS[p.type].name + '」，属性卡已打开';
        }
      }
    }
    drag = null;
  });
  S3.cvs.addEventListener('wheel', e => {
    e.preventDefault();
    S3.cam.dist = clamp(S3.cam.dist * (1 + (e.deltaY > 0 ? 0.08 : -0.08)), 10, 60);
  }, { passive: false });
  window.addEventListener('resize', () => { if (S3.on) p3resize(); });
}

export function p3setOn(on) {
  S3.on = !!on;
  const cvs = document.getElementById('phy3d');
  const svg = document.getElementById('phy-svg');
  const tbl = document.getElementById('phy-tblayer');
  const info = document.getElementById('phy-3dinfo');
  const btn = document.getElementById('phy-mode3d');
  if (cvs) cvs.classList.toggle('on', S3.on);
  if (svg) svg.style.visibility = S3.on ? 'hidden' : '';
  if (tbl) tbl.style.display = S3.on ? 'none' : '';
  if (info) info.classList.toggle('on', S3.on);
  if (btn) btn.classList.toggle('on', S3.on);
  const env = document.getElementById('phy-env');
  if (env) env.textContent = '电与磁 · ' + (S3.on ? '3D 实物' : (P.mode === 'sym' ? '电路图' : '实物图'));
  if (S3.on) {
    S3.cvs = cvs; S3.ctx = cvs ? cvs.getContext('2d') : null;
    S3.hintEl = document.getElementById('phy-3dhint');
    if (cvs && !cvs.__b) { cvs.__b = true; p3bind(); }
    p3resize();
    S3.t0 = 0; p3stat.lastFpsAt = performance.now();
    if (!S3.raf) p3loop();
    if (S3.hintEl) S3.hintEl.textContent = '拖动旋转视角 · 滚轮缩放 · 点开关/滑片 = 出手操作';
  } else {
    if (S3.rafId) { cancelAnimationFrame(S3.rafId); S3.rafId = 0; }
    S3.raf = 0;
    p3hand.on = false;
  }
  return S3.on;
}

export function p3isOn() { return S3.on; }

export function p3resetCam() {
  Object.assign(S3.cam, CAM0);
  return S3.cam;
}

export function p3orbit(dyaw, dpitch) {
  S3.cam.yaw += dyaw || 0;
  S3.cam.pitch = clamp(S3.cam.pitch + (dpitch || 0), 0.18, 1.32);
  return S3.cam;
}

export function p3zoom(k) { S3.cam.dist = clamp(S3.cam.dist * k, 10, 60); return S3.cam.dist; }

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

/* 材质/丝印/阴影的探针入口：给自动化测试读参数用，不参与渲染 */
export function p3camState() { return { yaw: +S3.cam.yaw.toFixed(3), pitch: +S3.cam.pitch.toFixed(3), dist: +S3.cam.dist.toFixed(2) }; }

export function p3matProbe(col) { return p3matOf(col); }

export function p3labelProbe(p) { return p3labelOf(p); }

export function p3projProbe(x, y, z) { return p3proj({ x, y, z }); }

/* 拉新线探针：给定像素点，返回该点能起线的接线柱与当前导线数 */
export function p3groundProbe(mx, my) { return p3ground(mx, my); }

/* 折点探针：每根导线的折点屏幕位置 + 画布坐标 */
export function p3newProbe(mx, my) {
  const cs = p3endCands(mx, my, 11);
  return { term: cs.length ? { key: cs[0].key, x: +cs[0].x.toFixed(1), y: +cs[0].y.toFixed(1) } : null, wires: P.wires.length };
}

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

export function p3stats() { return { faces: p3stat.faces, fps: p3stat.fps, handFired: p3stat.handFired, on: S3.on, parts: P.parts.length }; }

export function p3setHook(fn) { if (typeof fn === 'function') renderPhyHooked = fn; }


export const P3 = { cam: S3.cam, hand: p3hand, stat: p3stat };