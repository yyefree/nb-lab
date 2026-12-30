/* phy/wire.js — 导线几何：走向 / 折点 / 圆角 / 跨线跳弧 / 自动避障（A*）/ 电流归属
   依赖 model 的接线柱坐标与端点键工具；不画器材、不改求解结果。 */
import { clamp } from '../core/util.js';
import { P } from './state.js';
import { PARTS, termPos, isJKey, jMake, jParse, isSrc } from './model.js';
/* 端点键 → 画布坐标：接线柱 `12:1` 取 termPos；分支键 `w3:0` 取宿主导线第 3 段上的折点 */
function wireEndPos(k, self, seen) {
  if (isJKey(k)) {
    const h = jParse(k);
    const host = P.wires[h.wi];
    if (!host || host === self) return null;
    /* 多级 T 接：宿主导线自己也可以是分支线；用 seen 挡住环（两条线互相接在对方身上） */
    const vis = seen || new Set();
    if (vis.has(h.wi)) return null;
    const ab = wireAB(host, vis);
    if (!ab) return null;
    return wirePtsAbs(host, ab.a, ab.b)[h.pi] || null;
  }
  const s = String(k).split(':');
  const p = P.parts.find(x => x.id === +s[0]);
  return p ? termPos(p, +s[1]) : null;
}
/* 线路切换：0 顺滑弯线 / 1 上方绕行 / 2 下方绕行 / 3 正交折线 */
function wirePath(a, b, route = 0) {
  const r = ((route | 0) % 4 + 4) % 4;
  const sym = P.mode === 'sym';
  if (r === 1 || r === 2) {
    const yy = r === 1 ? Math.min(a.y, b.y) - 46 : Math.max(a.y, b.y) + 46;
    return `M${a.x},${a.y} L${a.x},${yy} L${b.x},${yy} L${b.x},${b.y}`;
  }
  if (r === 3) {
    if (Math.abs(a.x - b.x) < 4 || Math.abs(a.y - b.y) < 4) return `M${a.x},${a.y} L${b.x},${b.y}`;
    if (sym) return `M${a.x},${a.y} L${(a.x + b.x) / 2},${a.y} L${(a.x + b.x) / 2},${b.y} L${b.x},${b.y}`;
    return `M${a.x},${a.y} L${b.x},${a.y} L${b.x},${b.y}`;
  }
  if (sym) {
    if (Math.abs(a.y - b.y) < 3 || Math.abs(a.x - b.x) < 3) return `M${a.x},${a.y} L${b.x},${b.y}`;
    const mx = (a.x + b.x) / 2;
    return `M${a.x},${a.y} L${mx},${a.y} L${mx},${b.y} L${b.x},${b.y}`;
  }
  const dx = Math.max(40, Math.abs(b.x - a.x) * 0.45);
  const dir = b.x >= a.x ? 1 : -1;
  return `M${a.x},${a.y} C${a.x + dx * dir},${a.y} ${b.x - dx * dir},${b.y} ${b.x},${b.y}`;
}

/* ---------- 导线自由布线（折点） ----------
   折点存的是**相对形状**：{t, dx, dy} —— t 是它在两端接线柱连线上 0~1 的位置，
   dx/dy 是相对该处的偏移。这样器材（或整组）一移动，折点按比例跟着走，
   导线形状不会留在原地。老存档里的绝对坐标 {x,y} 仍然读得懂，第一次被拖动时转成新形式。
   有折点时按 M→L…→L 直连；没有折点仍走 4 种自动走向（route）。折点只改形状，不改电路拓扑。 */
const lerpPt = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
function ptAbs(p, a, b) {
  if (p && p.t != null) {
    const q = lerpPt(a, b, p.t);
    return { x: q.x + (p.dx || 0), y: q.y + (p.dy || 0) };
  }
  return { x: p.x, y: p.y };
}
function ptNorm(p, a, b) {
  if (p && p.t != null) return { t: p.t, dx: p.dx || 0, dy: p.dy || 0 };
  const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy;
  const t = L2 > 1 ? clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / L2, 0, 1) : 0.5;
  const q = lerpPt(a, b, t);
  return { t: +t.toFixed(4), dx: +(p.x - q.x).toFixed(2), dy: +(p.y - q.y).toFixed(2) };
}
/* 取一条导线两端接线柱的当前坐标；端点器材已删返回 null */
function wireAB(w, seen) {
  if (!w) return null;
  const vis = seen || new Set();
  const wi = P.wires.indexOf(w);
  if (wi >= 0) {
    if (vis.has(wi)) return null;
    vis.add(wi);
  }
  const a = wireEndPos(w.a, w, vis), b = wireEndPos(w.b, w, vis);
  if (!a || !b) return null;
  return { a, b };
}
const wirePtsAbs = (w, a, b) => ((w && w.pts) || []).map(p => ptAbs(p, a, b));
const wirePtsNorm = (w, a, b) => ((w && w.pts) || []).map(p => ptNorm(p, a, b));
/* 折点该按哪种形式存：锁定走向的线存绝对坐标（不跟器材动），其余存相对形状 */
const wirePtsKeep = (w, a, b) => (w && w.lock ? wirePtsAbs(w, a, b) : wirePtsNorm(w, a, b));
/* 锁定/解锁一条导线的走向：锁定后折点固化成绝对坐标，器材移动时这段线原地不动，
   自动避障也绕开它（相当于人手画好的走线被钉住）。返回锁定后的状态 */
function wireLock(w, on) {
  const ab = wireAB(w);
  if (!w || !ab) return null;
  const want = on == null ? !w.lock : !!on;
  if (want === !!w.lock) return !!w.lock;
  const abs = wirePtsAbs(w, ab.a, ab.b);
  if (want) {
    if (abs.length) w.pts = abs.map(p => ({ x: +p.x.toFixed(2), y: +p.y.toFixed(2) }));
    w.lock = true;
  } else {
    if (abs.length) w.pts = abs.map(p => ptNorm(p, ab.a, ab.b));
    delete w.lock;
  }
  return !!w.lock;
}
/* 折线 → 带圆角的 SVG 路径：每个拐点用二次贝塞尔削掉一个半径 r 的角（r 不超过相邻段长的一半）
   r 可以是数字（整条线统一），也可以是数组（逐点指定，按下标取，缺的退回整线值） */
const WIRE_CORNER_R = 10;
function roundPolyPath(ch, r) {
  if (!ch || ch.length < 2) return '';
  const rAt = i => {
    const v = Array.isArray(r) ? r[i] : r;
    return Math.max(0, v == null ? (Array.isArray(r) ? WIRE_CORNER_R : (r || 0)) : v);
  };
  const anyRound = ch.length > 2 && ch.slice(1, -1).some((_, k) => rAt(k) >= 0.5);
  if (!anyRound) return 'M' + ch.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L');
  let d = `M${ch[0].x.toFixed(1)},${ch[0].y.toFixed(1)}`;
  for (let i = 1; i < ch.length - 1; i++) {
    const p0 = ch[i - 1], p1 = ch[i], p2 = ch[i + 1];
    const v1 = { x: p1.x - p0.x, y: p1.y - p0.y }, v2 = { x: p2.x - p1.x, y: p2.y - p1.y };
    const l1 = Math.hypot(v1.x, v1.y), l2 = Math.hypot(v2.x, v2.y);
    const cross = l1 > 0.01 && l2 > 0.01 ? Math.abs(v1.x * v2.y - v1.y * v2.x) / (l1 * l2) : 0;
    const rBase = rAt(i - 1);
    if (l1 < 0.5 || l2 < 0.5 || cross < 1e-3 || rBase < 0.5) { d += ` L${p1.x.toFixed(1)},${p1.y.toFixed(1)}`; continue; }
    const rr = Math.min(rBase, l1 / 2, l2 / 2);
    const a1 = { x: p1.x - (v1.x / l1) * rr, y: p1.y - (v1.y / l1) * rr };
    const a2 = { x: p1.x + (v2.x / l2) * rr, y: p1.y + (v2.y / l2) * rr };
    d += ` L${a1.x.toFixed(1)},${a1.y.toFixed(1)} Q${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${a2.x.toFixed(1)},${a2.y.toFixed(1)}`;
  }
  const last = ch[ch.length - 1];
  return d + ` L${last.x.toFixed(1)},${last.y.toFixed(1)}`;
}
/* 第 k 个折点实际用的圆角半径：该点单独设过就用它，否则用整线值 */
function wireCornerAt(w, k) {
  const base = w && w.corner != null ? w.corner : WIRE_CORNER_R;
  const one = w && w.corners && w.corners[k];
  return one == null ? base : one;
}
/* 单独设某个折点的圆角半径（r 传 null 表示恢复跟整线走） */
function wireSetCornerAt(w, k, r) {
  if (!w || !w.pts || !w.pts[k]) return false;
  if (r == null) {
    if (w.corners) { delete w.corners[k]; if (!Object.keys(w.corners).length) delete w.corners; }
    return true;
  }
  w.corners = w.corners || {};
  w.corners[k] = Math.max(0, r | 0);
  return true;
}
function wirePathOf(w, a, b) {
  const pts = wirePtsAbs(w, a, b);
  const base = w && w.corner != null ? w.corner : WIRE_CORNER_R;
  if (pts.length) return roundPolyPath([a].concat(pts, [b]), w && w.corners ? pts.map((_, k) => wireCornerAt(w, k)) : base);
  return wirePath(a, b, (w && w.route) || 0);
}
/* 一条导线的形状链：起点柱 → 各折点 → 终点柱 */
function wireChain(w, a, b) {
  return [a].concat(wirePtsAbs(w, a, b), [b]);
}
/* ---------- 跨线跳弧（交叉不连接时画一个小半圆跨过去） ----------
   规则：只让序号小的那条线跳（交叉处只出一个弧，不会两边各鼓一个包）；
   两条线若共用端点或一条是另一条的分支（同电位）就不算"跨越"，不画弧；
   弧太靠近线头（< R+2.5）也不画，那里本来就该连着。 */
const WIRE_HOP_R = 6;
/* 交叉处谁鼓包：默认小序号鼓；P.hopFlip 记 i>j 就整对翻，记 i>j#k 就只翻第 k 个交点 */
function wireHopKey(i, j) { return Math.min(i, j) + '>' + Math.max(i, j); }
function wireHopSpotKey(i, j, k) { return wireHopKey(i, j) + '#' + k; }
/* 每条线可以有自己的跳弧半径（属性卡里填任意数值） */
function wireHopR(w) { return (w && w.hopR != null) ? w.hopR : WIRE_HOP_R; }
/* 弧往哪一侧弯：1 顺时针（默认）、0 逆时针，按线记 */
function wireHopSide(w, k) {
  /* 弧向：某个交点可以单独设（hopSideAt[交点键]），否则跟整条线的 hopSide，默认顺时针 */
  if (w && k != null && w.hopSideAt && w.hopSideAt[k] != null) return w.hopSideAt[k] ? 1 : 0;
  return (w && w.hopSide != null) ? (w.hopSide ? 1 : 0) : 1;
}
function wireHopOwner(i, j, k) {
  const f = P.hopFlip, big = Math.max(i, j);
  if (f && k != null && f[wireHopSpotKey(i, j, k)]) return big;
  if (f && f[wireHopKey(i, j)]) return big;
  return Math.min(i, j);
}
function wireHopToggle(i, j, k) {
  if (!P.hopFlip) P.hopFlip = {};
  const big = Math.max(i, j);
  const key = (k == null) ? wireHopKey(i, j) : wireHopSpotKey(i, j, k);
  if (wireHopOwner(i, j, k) === big) delete P.hopFlip[key]; else P.hopFlip[key] = true;
  /* 单点翻转后若整对都已翻转，就把整对键收掉，状态表不重复记同一件事 */
  if (k != null && P.hopFlip[wireHopKey(i, j)]) {
    const all = wireCrossList(i, j).length;
    let cnt = 0;
    for (let q = 0; q < all; q++) if (wireHopOwner(i, j, q) === big) cnt++;
    if (cnt === all) delete P.hopFlip[wireHopKey(i, j)];
  }
  if (!Object.keys(P.hopFlip).length) delete P.hopFlip;
  return wireHopOwner(i, j, k);
}
/* 一对线的全部交点，按扫描顺序编号：k 与「谁先谁后」无关，所以翻转向存得住 */
function wireCrossList(i, j, chains) {
  const list = chains || P.wires.map(w => wireAnchors(w));
  const a = Math.min(i, j), b = Math.max(i, j);
  const wA = P.wires[a], wB = P.wires[b], ca = list[a], cb = list[b];
  const out = [];
  if (!wA || !wB || !ca || !cb || wireSameNet(wA, wB)) return out;
  const rr = Math.max(wireHopR(wA), wireHopR(wB));
  for (let s = 0; s < ca.length - 1; s++) {
    const p = ca[s], q = ca[s + 1];
    for (let t = 0; t < cb.length - 1; t++) {
      const hit = wireSegX(p, q, cb[t], cb[t + 1]);
      if (!hit) continue;
      const dl = Math.hypot(hit.x - p.x, hit.y - p.y), dr = Math.hypot(hit.x - q.x, hit.y - q.y);
      if (dl < 1.5 || dr < 1.5) continue;
      if (out.some(o => Math.hypot(o.x - hit.x, o.y - hit.y) < rr * 2)) continue;
      out.push({ k: out.length, x: +hit.x.toFixed(2), y: +hit.y.toFixed(2), si: s, sj: t });
    }
  }
  return out;
}
/* 全部交叉点：属性卡按「每个交点一个按钮」列出来 */
function wireHopPairs(chains) {
  const list = chains || P.wires.map(w => wireAnchors(w));
  const out = [];
  for (let i = 0; i < list.length; i++) {
    if (!list[i]) continue;
    for (let j = i + 1; j < list.length; j++) {
      if (!list[j]) continue;
      wireCrossList(i, j, list).forEach(c => out.push({
        i, j, k: c.k, key: wireHopSpotKey(i, j, c.k), x: c.x, y: c.y, owner: wireHopOwner(i, j, c.k)
      }));
    }
  }
  return out;
}
function wireSameNet(w, o) {
  if (!w || !o || w === o) return true;
  const ka = [w.a, w.b], kb = [o.a, o.b];
  if (ka.some(x => kb.indexOf(x) >= 0)) return true;
  const wi = P.wires.indexOf(w), oi = P.wires.indexOf(o);
  const mine = ka.filter(isJKey).map(jParse), his = kb.filter(isJKey).map(jParse);
  if (mine.some(h => h.wi === oi)) return true;
  /* 分支再引分支：顺着分支链往上找，落到对方的也算同一条线 */
  const up = k => { const seen = new Set(); let cur = k; while (cur != null && !seen.has(cur)) { seen.add(cur); const ww = P.wires[cur]; if (!ww) return null; const jk = isJKey(ww.a) ? ww.a : (isJKey(ww.b) ? ww.b : null); if (!jk) return cur; cur = jParse(jk).wi; } return null; };
  if (mine.some(h => up(h.wi) === oi) || his.some(h => up(h.wi) === wi)) return true;
  return false;
}
/* 两条线段严格内部相交的交点；平行或只在延长线相交返回 null */
function wireSegX(p, q, r, u) {
  const d1x = q.x - p.x, d1y = q.y - p.y, d2x = u.x - r.x, d2y = u.y - r.y;
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((r.x - p.x) * d2y - (r.y - p.y) * d2x) / den;
  const s = ((r.x - p.x) * d1y - (r.y - p.y) * d1x) / den;
  if (t <= 0.002 || t >= 0.998 || s <= 0.002 || s >= 0.998) return null;
  return { x: p.x + d1x * t, y: p.y + d1y * t };
}
/* 第 i 根导线需要跳弧的位置（chains 是全部导线的形状链缓存）
   交叉处归属由 wireHopOwner 决定：只有「该鼓包的那一条」返回弧点，所以一个交叉只出一个弧 */
function wireHopList(i, chains) {
  const w = P.wires[i], me = chains[i];
  if (!w || !me) return [];
  const out = [];
  for (let j = 0; j < chains.length; j++) {
    if (j === i || !chains[j]) continue;
    const o = P.wires[j];
    if (!o || wireSameNet(w, o)) continue;
    const mine = i < j;
    wireCrossList(i, j, chains).forEach(c => {
      if (wireHopOwner(i, j, c.k) !== i) return;
      if (out.some(o2 => Math.hypot(o2.x - c.x, o2.y - c.y) < wireHopR(w) * 2)) return;
      out.push({
        x: c.x, y: c.y, seg: mine ? c.si : c.sj, other: j,
        pair: wireHopKey(i, j), idx: c.k, key: wireHopSpotKey(i, j, c.k), r: wireHopR(w)
      });
    });
  }
  return out;
}
/* 把跳弧点插进折线路径：到交叉点前停下、画半圆跨过去、再接着走（半径 r、弯向 sweep 由调用方给） */
function wirePathHops(ch, hops, r, sweep) {
  if (!ch || ch.length < 2) return '';
  const R = r == null ? WIRE_HOP_R : r;
  const sw = sweep == null ? 1 : (sweep ? 1 : 0);
  let d = `M${ch[0].x.toFixed(1)},${ch[0].y.toFixed(1)}`;
  for (let s = 0; s < ch.length - 1; s++) {
    const p = ch[s], q = ch[s + 1];
    const L = Math.hypot(q.x - p.x, q.y - p.y);
    if (L < 0.5) continue;
    const ux = (q.x - p.x) / L, uy = (q.y - p.y) / L;
    (hops || []).filter(h => h.seg === s)
      .map(h => ({ t: Math.hypot(h.x - p.x, h.y - p.y) / L }))
      .sort((m, n) => m.t - n.t)
      .forEach(h => {
        const c = h.t * L;
        /* 交叉点靠近段端（折点）时把弧缩到刚好放得下：折点附近也照样能鼓包，不会整段跳过 */
        const room = Math.min(c - 0.6, (L - c) - 0.6);
        const rr = Math.max(2, Math.min(R, room));
        if (c - rr < 0.2 || c + rr > L - 0.2) return;
        const x1 = p.x + ux * (c - rr), y1 = p.y + uy * (c - rr);
        const x2 = p.x + ux * (c + rr), y2 = p.y + uy * (c + rr);
        d += ` L${x1.toFixed(1)},${y1.toFixed(1)} A${rr.toFixed(1)},${rr.toFixed(1)} 0 0 ${sw} ${x2.toFixed(1)},${y2.toFixed(1)}`;
      });
    d += ` L${q.x.toFixed(1)},${q.y.toFixed(1)}`;
  }
  return d;
}
/* 圆角 + 跳弧混排：拐角照旧削圆，段内有交叉就先鼓包；两者互不吞掉 */
function wirePathMix(w, ch, hops, r, sweep) {
  if (!ch || ch.length < 2) return '';
  if (!hops || !hops.length) return wirePathOf(w, ch[0], ch[ch.length - 1]);
  const n = ch.length;
  const R = r == null ? WIRE_HOP_R : r;
  const sw = sweep == null ? 1 : (sweep ? 1 : 0);
  const lens = [];
  for (let s = 0; s < n - 1; s++) lens.push(Math.hypot(ch[s + 1].x - ch[s].x, ch[s + 1].y - ch[s].y));
  /* 折点 k 处能削掉多少：跟这一点的圆角设定走，并且不超过相邻两段长度的 45% */
  const cutAt = k => {
    if (k <= 0 || k >= n - 1) return 0;
    const c = wireCornerAt(w, k);
    if (!(c >= 0.5)) return 0;
    const a = lens[k - 1], b = lens[k];
    if (!(a > 1.5) || !(b > 1.5)) return 0;
    return Math.min(c, a * 0.45, b * 0.45);
  };
  const bySeg = [];
  for (let s = 0; s < n - 1; s++) bySeg.push([]);
  hops.forEach(h => { if (bySeg[h.seg]) bySeg[h.seg].push(h); });
  let d = `M${ch[0].x.toFixed(1)},${ch[0].y.toFixed(1)}`;
  for (let s = 0; s < n - 1; s++) {
    const p = ch[s], q = ch[s + 1], L = lens[s];
    if (L < 0.5) continue;
    const ux = (q.x - p.x) / L, uy = (q.y - p.y) / L;
    const cutS = s > 0 ? cutAt(s) : 0;
    const cutE = s < n - 2 ? cutAt(s + 1) : 0;
    const ax = p.x + ux * cutS, ay = p.y + uy * cutS;
    if (s > 0 && cutS > 0.3) d += ` Q${p.x.toFixed(1)},${p.y.toFixed(1)} ${ax.toFixed(1)},${ay.toFixed(1)}`;
    else d += ` L${ax.toFixed(1)},${ay.toFixed(1)}`;
    bySeg[s].map(h => ({ t: Math.hypot(h.x - p.x, h.y - p.y) / L, k: h.key }))
      .sort((m, k) => m.t - k.t)
      .forEach(h => {
        const c = h.t * L;
        const lo = cutS + 0.2, hi = L - cutE - 0.2;
        const room = Math.min(c - lo - 0.4, hi - c - 0.4);
        const rr = Math.max(2, Math.min(R, room));
        if (c - rr < lo || c + rr > hi) return;
        const x1 = p.x + ux * (c - rr), y1 = p.y + uy * (c - rr);
        const x2 = p.x + ux * (c + rr), y2 = p.y + uy * (c + rr);
        /* 弧向可以逐交点分设：这个交点有单独设定就用它，否则跟整线 */
        const swH = (h.k != null) ? wireHopSide(w, h.k) : sw;
        d += ` L${x1.toFixed(1)},${y1.toFixed(1)} A${rr.toFixed(1)},${rr.toFixed(1)} 0 0 ${swH} ${x2.toFixed(1)},${y2.toFixed(1)}`;
      });
    const bx = q.x - ux * cutE, by = q.y - uy * cutE;
    d += ` L${bx.toFixed(1)},${by.toFixed(1)}`;
  }
  return d;
}
/* 一条导线最终的渲染路径：有跨线跳弧时走弧线（这时不再做拐角圆角），否则走圆角折线 */
function wirePathRich(w, a, b, hops) {
  const ch = wireChain(w, a, b);
  if (hops && hops.length) return wirePathMix(w, ch, hops, wireHopR(w), wireHopSide(w));
  return wirePathOf(w, a, b);
}
/* 在第 seg 段（起点算 0）中部插一个折点并返回它的画布坐标 */
function wireInsertPoint(w, seg, x, y) {
  const ab = wireAB(w);
  if (!w || !ab) return null;
  w.pts = wirePtsKeep(w, ab.a, ab.b);
  const k = clamp(seg | 0, 0, w.pts.length);
  const cx = clamp(x, 0, 700), cy = clamp(y, 0, 560);
  const q = w.lock ? { x: +cx.toFixed(2), y: +cy.toFixed(2) } : ptNorm({ x: cx, y: cy }, ab.a, ab.b);
  /* 逐点圆角半径跟着折点下标一起后移，插进来的新点用整线值 */
  if (w.corners) {
    const nc = {};
    Object.keys(w.corners).forEach(o => { const i = +o; nc[i >= k ? i + 1 : i] = w.corners[o]; });
    w.corners = nc;
  }
  w.pts.splice(k, 0, q);
  return ptAbs(q, ab.a, ab.b);
}
/* 在第 wi 根导线的最近一段上插入一个折点，返回可作端点键的分支位置 {wi, pi} */
function wireBranchAt(wi, q) {
  const w = P.wires[wi];
  const ab = w && wireAB(w);
  if (!ab) return null;
  const ch = wireChain(w, ab.a, ab.b);
  let best = { d: Infinity, k: 0, x: q.x, y: q.y };
  for (let k = 0; k < ch.length - 1; k++) {
    const a = ch[k], b = ch[k + 1];
    const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1;
    const t = clamp(((q.x - a.x) * vx + (q.y - a.y) * vy) / L2, 0, 1);
    const x = a.x + vx * t, y = a.y + vy * t;
    const d = Math.hypot(q.x - x, q.y - y);
    if (d < best.d) best = { d, k, x, y };
  }
  const pos = wireInsertPoint(w, best.k, best.x, best.y);
  return { wi, pi: best.k, pos: pos || { x: best.x, y: best.y } };
}
function wireMovePoint(w, k, x, y) {
  const ab = wireAB(w);
  if (!w || !ab || !w.pts || !w.pts[k]) return null;
  const cx = clamp(x, 0, 700), cy = clamp(y, 0, 560);
  const p = w.lock ? { x: +cx.toFixed(2), y: +cy.toFixed(2) } : ptNorm({ x: cx, y: cy }, ab.a, ab.b);
  w.pts[k] = p;
  return ptAbs(p, ab.a, ab.b);
}
/* 正交吸附：把刚拖动的折点吸到「与前一点共线」的水平或竖直位置，取最近的一侧；
   tol 是吸附容差（画布单位），Shift 拖拽时不吸。返回是否吸上 */
function wireSnapPoint(w, k, tol = 10) {
  const ab = wireAB(w);
  if (!w || !ab || !w.pts || !w.pts[k]) return false;
  const ch = wireChain(w, ab.a, ab.b);
  const i = k + 1, cur = ch[i], prev = ch[i - 1], next = ch[i + 1];
  if (!cur || !prev) return false;
  const cand = [
    { x: prev.x, y: cur.y, d: Math.abs(cur.x - prev.x) },
    { x: cur.x, y: prev.y, d: Math.abs(cur.y - prev.y) }
  ];
  if (next) {
    cand.push({ x: next.x, y: cur.y, d: Math.abs(cur.x - next.x) });
    cand.push({ x: cur.x, y: next.y, d: Math.abs(cur.y - next.y) });
  }
  /* 45° 斜线吸附：与前一点成 45° 的等距点 */
  const sx = Math.sign(cur.x - prev.x), sy = Math.sign(cur.y - prev.y);
  if (sx && sy) {
    const m = (Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y)) / 2;
    const px = prev.x + sx * m, py = prev.y + sy * m;
    cand.push({ x: px, y: py, d: Math.hypot(cur.x - px, cur.y - py), diag: true });
  }
  cand.sort((m, n) => m.d - n.d);
  if (cand[0].d > tol) return false;
  wireMovePoint(w, k, cand[0].x, cand[0].y);
  return true;
}
function wireDelPoint(w, k) {
  if (!w || !w.pts || !w.pts[k]) return false;
  w.pts.splice(k, 1);
  if (!w.pts.length) delete w.pts;
  /* 逐点圆角半径按下标存，删点后要跟着重排（删掉的那点自己的设置一起丢） */
  if (w.corners) {
    const nc = {};
    Object.keys(w.corners).forEach(s => {
      const i = +s;
      if (i === k) return;
      nc[i > k ? i - 1 : i] = w.corners[s];
    });
    if (Object.keys(nc).length) w.corners = nc; else delete w.corners;
  }
  /* 有分支线接在这个折点上：序号要跟着改，接在本点上的那条分支只能删掉 */
  const hi = P.wires.indexOf(w);
  if (hi >= 0) {
    P.wires = P.wires.filter(o => {
      if (o === w) return true;
      const fix = key => {
        if (!isJKey(key)) return key;
        const h = jParse(key);
        if (h.wi !== hi) return key;
        if (h.pi === k) return null;
        return h.pi > k ? jMake(h.wi, h.pi - 1) : key;
      };
      const na = fix(o.a), nb = fix(o.b);
      if (na == null || nb == null) return false;
      o.a = na; o.b = nb;
      return true;
    });
  }
  return true;
}
function wireClearPoints(w) {
  if (!w || !w.pts) return false;
  delete w.pts;
  if (w.corners) delete w.corners;      /* 折点都没了，逐点圆角设置一并作废 */
  return true;
}

/* ---------- 自动避障布线（正交网格 A*） ----------
   把画布按 10 单位切成 70×56 网格，器材外框外扩 6 单位当作障碍（两端器材自己除外，
   否则接线柱出不来到画布上），用「长度 + 拐弯罚分」找一条正交折线。
   结果写进 wire.pts（相对形状），所以之后拖器材这条绕行线也还跟着走。 */
const WIRE_GS = 10, WIRE_NX = 70, WIRE_NY = 56;
function wireBlockGrid(skipId, self, ends) {
  const g = new Uint8Array(WIRE_NX * WIRE_NY);
  P.parts.forEach(p => {
    if (skipId && skipId.indexOf(p.id) >= 0) return;
    const d = PARTS[p.type];
    const x0 = p.x - 3, y0 = p.y - 3, x1 = p.x + d.w + 3, y1 = p.y + d.h + 3;
    for (let gy = Math.max(0, Math.floor(y0 / WIRE_GS)); gy <= Math.min(WIRE_NY - 1, Math.floor(y1 / WIRE_GS)); gy++)
      for (let gx = Math.max(0, Math.floor(x0 / WIRE_GS)); gx <= Math.min(WIRE_NX - 1, Math.floor(x1 / WIRE_GS)); gx++)
        g[gy * WIRE_NX + gx] = 1;
  });
  /* 器材的接线柱本身也是障碍：否则另一根线会从同一件器材的两个柱之间穿过去 */
  P.parts.forEach(p => {
    if (skipId && skipId.indexOf(p.id) >= 0) return;
    PARTS[p.type].terms.forEach((t, i) => {
      const q = termPos(p, i);
      const gx = clamp(Math.round(q.x / WIRE_GS), 0, WIRE_NX - 1), gy = clamp(Math.round(q.y / WIRE_GS), 0, WIRE_NY - 1);
      g[gy * WIRE_NX + gx] = 1;
    });
  });
  /* 已经布好的其它导线也当作障碍：不许新线压在别人身上（自身与分支宿主除外） */
  const hostIdx = new Set();
  [self && self.a, self && self.b].forEach(k => { if (isJKey(k)) hostIdx.add(jParse(k).wi); });
  const nearEnd = () => false;
  P.wires.forEach((o, oi) => {
    if (!o || o === self || hostIdx.has(oi)) return;
    const ab = wireAB(o);
    if (!ab) return;
    const ch = wireChain(o, ab.a, ab.b);
    for (let i = 0; i < ch.length - 1; i++) {
      const p = ch[i], q = ch[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (WIRE_GS * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const x = p.x + (q.x - p.x) * (s / steps), y = p.y + (q.y - p.y) * (s / steps);
        if (nearEnd(x, y)) continue;   /* 端点附近两条线本来就要汇到同一件器材，不设障 */
        const gx = Math.round(x / WIRE_GS), gy = Math.round(y / WIRE_GS);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const cx = gx + dx, cy = gy + dy;
          if (cx < 0 || cy < 0 || cx >= WIRE_NX || cy >= WIRE_NY) continue;
          g[cy * WIRE_NX + cx] = 1;
        }
      }
    }
  });
  return g;
}
const wireCellOf = q => ({
  gx: clamp(Math.round(q.x / WIRE_GS), 0, WIRE_NX - 1),
  gy: clamp(Math.round(q.y / WIRE_GS), 0, WIRE_NY - 1)
});
/* 找离 q 最近的可走格子（被障碍压住时向外扩着找） */
function wireFreeCell(g, q) {
  const c0 = wireCellOf(q);
  if (!g[c0.gy * WIRE_NX + c0.gx]) return c0;
  for (let r = 1; r <= 12; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const gx = c0.gx + dx, gy = c0.gy + dy;
      if (gx < 0 || gy < 0 || gx >= WIRE_NX || gy >= WIRE_NY) continue;
      if (!g[gy * WIRE_NX + gx]) return { gx, gy };
    }
  }
  return null;
}
/* 二项堆：A* 的待扩展队列（键 = 估价） */
function wireHeapPush(h, item) {
  h.push(item);
  let i = h.length - 1;
  while (i) {
    const p = (i - 1) >> 1;
    if (h[p].f <= h[i].f) break;
    const t = h[p]; h[p] = h[i]; h[i] = t; i = p;
  }
}
function wireHeapPop(h) {
  const top = h[0], last = h.pop();
  if (h.length) {
    h[0] = last;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1, r = l + 1;
      let m = i;
      if (l < h.length && h[l].f < h[m].f) m = l;
      if (r < h.length && h[r].f < h[m].f) m = r;
      if (m === i) break;
      const t = h[m]; h[m] = h[i]; h[i] = t; i = m;
    }
  }
  return top;
}
const WIRE_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function wireAStar(g, s, e) {
  if (!s || !e) return null;
  const N = WIRE_NX * WIRE_NY, key4 = (c, d) => (c.gy * WIRE_NX + c.gx) * 4 + d;
  const startNode = key4(s, 0), endCell = e.gy * WIRE_NX + e.gx;
  const best = new Map(), from = new Map();
  const heap = [];
  for (let d = 0; d < 4; d++) {
    const k = key4(s, d);
    best.set(k, 0); from.set(k, -1);
    wireHeapPush(heap, { f: 0, k, d, cx: s.gx, cy: s.gy, g: 0 });
  }
  let guard = 0;
  while (heap.length && guard++ < 40000) {
    const cur = wireHeapPop(heap);
    if (cur.g > (best.get(cur.k) ?? 1e9)) continue;
    if (cur.cy * WIRE_NX + cur.cx === endCell) {
      /* 回溯节点序列 */
      const cells = [];
      let k = cur.k;
      while (k >= 0) {
        const c = Math.floor(k / 4);
        cells.push({ gx: c % WIRE_NX, gy: Math.floor(c / WIRE_NX) });
        k = from.get(k);
      }
      return cells.reverse();
    }
    for (let d = 0; d < 4; d++) {
      const nx = cur.cx + WIRE_DIRS[d][0], ny = cur.cy + WIRE_DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= WIRE_NX || ny >= WIRE_NY) continue;
      const ci = ny * WIRE_NX + nx;
      if (g[ci] && ci !== endCell) continue;
      const add = 1 + (d === cur.d ? 0 : 0.6);
      const ng = cur.g + add;
      const nk = ci * 4 + d;
      if (ng >= (best.get(nk) ?? 1e9) - 1e-9) continue;
      best.set(nk, ng); from.set(nk, cur.k);
      const hx = Math.abs(nx - e.gx) + Math.abs(ny - e.gy);
      wireHeapPush(heap, { f: ng + hx, k: nk, d, cx: nx, cy: ny, g: ng });
    }
  }
  return null;
}
/* 把折线链补成正交：遇到斜段就插一个肘点（接线柱不在格心上时会差几个单位） */
function wireOrthoChain(list) {
  const out = [list[0]];
  for (let i = 1; i < list.length; i++) {
    const p = out[out.length - 1], q = list[i];
    const dx = q.x - p.x, dy = q.y - p.y;
    if (Math.abs(dx) < 0.6 || Math.abs(dy) < 0.6) { out.push(q); continue; }
    const horizFirst = Math.abs(dx) >= Math.abs(dy);
    const elbow = horizFirst ? { x: q.x, y: p.y } : { x: p.x, y: q.y };
    out.push(elbow, q);
  }
  return out;
}
/* 给一条导线自动避障布线；返回折点数（0 = 直线，null = 布线失败） */
function wireAutoRoute(w) {
  const ab = wireAB(w);
  if (!w || !ab) return null;
  if (w.lock) return null;                 /* 锁定走向的线不自动改，尊重人手画好的样子 */
  const pa = String(w.a).split(':'), pb = String(w.b).split(':');
  const skip = [+pa[0], +pb[0]].filter(n => !isNaN(n));
  const g = wireBlockGrid(skip, w, [ab.a, ab.b]);
  const s = wireFreeCell(g, ab.a), e = wireFreeCell(g, ab.b);
  const cells = wireAStar(g, s, e);
  if (!cells) return null;
  /* 把格子中心连成折线，去掉同向共线的多余拐点 */
  const raw = [{ x: ab.a.x, y: ab.a.y }]
    .concat(cells.map(c => ({ x: c.gx * WIRE_GS, y: c.gy * WIRE_GS })))
    .concat([{ x: ab.b.x, y: ab.b.y }]);
  const simp = [raw[0]];
  for (let i = 1; i < raw.length - 1; i++) {
    const p0 = simp[simp.length - 1], p1 = raw[i], p2 = raw[i + 1];
    const v1 = { x: p1.x - p0.x, y: p1.y - p0.y }, v2 = { x: p2.x - p1.x, y: p2.y - p1.y };
    const collinear = Math.abs(v1.x * v2.y - v1.y * v2.x) < 1e-6;
    if (!collinear) simp.push(p1);
  }
  simp.push(raw[raw.length - 1]);
  /* 端点那几段可能因为格心与接线柱差几个单位而变斜，补成正交 */
  const chain = wireOrthoChain(simp);
  /* 去掉与端点重合的点 */
  const inner = chain.filter((p, i) => i > 0 && i < chain.length - 1 &&
    (Math.hypot(p.x - ab.a.x, p.y - ab.a.y) > 2.5) && (Math.hypot(p.x - ab.b.x, p.y - ab.b.y) > 2.5));
  if (!inner.length) { delete w.pts; if (w.corners) delete w.corners; return 0; }
  if (w.corners) delete w.corners;    /* 自动避障整条重画，逐点圆角跟着作废 */
  w.pts = inner.map(p => ptNorm(p, ab.a, ab.b));
  return w.pts.length;
}
/* 全部导线一起自动避障（用户要求「一键让所有导线绕开器材」时用） */
function wireAutoRouteAll() {
  let ok = 0, fail = 0, pts = 0, skipped = 0;
  P.wires.forEach(w => {
    if (w.lock) { skipped++; return; }
    const n = wireAutoRoute(w);
    if (n == null) fail++; else { ok++; pts += n; }
  });
  return { ok, fail, pts, skipped };
}
/* 取一条导线的形状链（柱坐标 → 折点 → 柱坐标）；端点器材已删时返回 null */
function wireAnchors(w) {
  const ab = wireAB(w);
  if (!ab) return null;
  return wireChain(w, ab.a, ab.b);
}
/* 导线示意线长（按形状链逐段累加，自动曲线按弦长近似） */
function wireLenOf(w) {
  const ch = wireAnchors(w);
  if (!ch) return 0;
  let L = 0;
  for (let i = 0; i < ch.length - 1; i++) L += Math.hypot(ch[i + 1].x - ch[i].x, ch[i + 1].y - ch[i].y);
  return L;
}
/* 导线里的电流：优先取两端器材的支路电流；两端都是理想件（电源/开关）时用干路电流；
   都取不到返回 null（不显示，避免把"无内阻理想件"错报成 0 A） */
function wireCurrentOf(w) {
  if (!w || !P.res) return null;
  const isSrc = t => t === 'battery' || t === 'battery2' || t === 'acsource';
  /* 单端电流：只认「接在器材上、且该器材有支路电流」的那一端；分支端（w3:0）不直接给值 */
  const endI = k => {
    if (isJKey(k)) return null;
    const s = String(k).split(':');
    const b = P.res.branch[+s[0]];
    return b ? Math.abs(b.I) : null;
  };
  const endIsSrc = k => {
    if (isJKey(k)) return false;
    const p = P.parts.find(x => x.id === +String(k).split(':')[0]);
    return !!(p && isSrc(p.type));
  };
  /* 从这条线中段引出去的各条支线各带走多少电流 —— 主线靠电源那一半要供这些支线 */
  const wi = P.wires.indexOf(w);
  let tap = null;
  if (wi >= 0) {
    P.wires.forEach(o => {
      if (o === w) return;
      const jk = isJKey(o.a) ? o.a : (isJKey(o.b) ? o.b : null);
      if (!jk || jParse(jk).wi !== wi) return;
      const other = jk === o.a ? o.b : o.a;
      const v = endI(other);
      if (v != null) tap = (tap || 0) + v;
    });
  }
  const ia = endI(w.a), ib = endI(w.b);
  const load = (ia == null && ib == null) ? null : Math.max(ia || 0, ib || 0);
  /* 主线：本级负载电流 + 被支线带走的那部分 = 靠电源那半段的电流 */
  if (load != null) return load + (tap || 0);
  if (tap != null) return tap;
  /* 两端都是理想件（电源 / 开关 / 电表未接）：用干路电流兜底 */
  if (endIsSrc(w.a) || endIsSrc(w.b)) return Math.abs(P.res.battI || 0);
  return null;
}
export { wireEndPos, wireChain, wireAB, wireBranchAt, wirePtsAbs, wireInsertPoint, wireMovePoint, wireSnapPoint, wireDelPoint, wireClearPoints, wireAutoRoute, wireAutoRouteAll, wireLock, wireCornerAt, wireSetCornerAt, wireHopList, wireHopKey, wireHopSpotKey, wireHopOwner, wireHopToggle, wireHopPairs, wireCrossList, wireHopR, wireHopSide, wirePathRich, wirePathHops, wirePathMix, wireSameNet, wireSegX, wireAnchors, wireLenOf, wireCurrentOf };
