/* 控件层：固定 / 弹簧 / 推力 / 挥动 / 绘制 / 切割
   这是 NB 物理界面上的「控件工具栏」在本工程里的二维实现：
   - 只改器材在画布上的位置与附加标记，**不改任何电学参数**，电路求解与电流完全不受影响
   - 所有运动都是示意级物理（弹簧阻尼振子、恒力 + 阻尼、正弦摆动），数值不是真实器材标定 */
import { clamp } from '../core/util.js';

export const CTL = { tool: null, items: [], paths: [], next: 1, cut: null };

/* 器材包围盒：调用方（core/ui）传入按 PARTS 取尺寸的函数，避免与 core.js 形成循环依赖 */
const DEFSZ = p => ({ w: p.w || 60, h: p.h || 40 });

export const CTL_TOOLS = [
  { id: 'pin', name: '固定', icon: '📌', hint: '点器材把它钉在画布上，不能再拖动（再点一次解除）' },
  { id: 'spring', name: '弹簧', icon: '🌀', hint: '点器材给它挂一根弹簧：脱手后会被拉回原位并阻尼振荡' },
  { id: 'push', name: '推力', icon: '➡', hint: '点器材给它一个持续推力，器材加速滑行、撞边反弹' },
  { id: 'wave', name: '挥动', icon: '👋', hint: '点器材让它左右快速挥动（模拟手持晃动）' },
  { id: 'draw', name: '绘制', icon: '✎', hint: '在画布上按住拖动画自由线条做标注（只画不改电路）' },
  { id: 'cut', name: '切割', icon: '✂', hint: '按住拖一条切割线，扫过的导线会被剪断' }
];

export function ctlOf(pid) {
  return CTL.items.filter(it => it.pid === pid);
}
export function ctlHas(pid, kind) {
  return CTL.items.some(it => it.pid === pid && it.kind === kind);
}
export function ctlSetTool(tool) {
  CTL.tool = CTL.tool === tool ? null : tool;
  CTL.cut = null;
  return CTL.tool;
}
export function ctlIsPinned(pid) {
  return ctlHas(pid, 'pin');
}
export function ctlAdd(pid, kind, extra) {
  const it = Object.assign({ id: CTL.next++, kind, pid }, extra || {});
  CTL.items.push(it);
  return it;
}
export function ctlRemove(pid, kind) {
  const n = CTL.items.length;
  CTL.items = CTL.items.filter(it => !(it.pid === pid && (!kind || it.kind === kind)));
  return n !== CTL.items.length;
}
export function ctlToggle(pid, kind, part, parts, sz) {
  if (ctlHas(pid, kind)) { ctlRemove(pid, kind); return null; }
  ctlRemove(pid, kind);
  return ctlAdd(pid, kind, ctlSeed(kind, part, parts, sz));
}
function ctlSeed(kind, p, parts, sz) {
  if (!p) return {};
  const s = (sz || DEFSZ)(p);
  const w = s.w, h = s.h;
  const cx = p.x + w / 2, cy = p.y + h / 2;
  if (kind === 'spring') return { ax: cx, ay: cy, vx: 0, vy: 0, k: 0.055, damp: 0.93, w, h };
  if (kind === 'push') {
    /* 推力方向：默认向右；若右侧空间小则向左（保证有运动余地） */
    const dir = (700 - (p.x + w)) > 160 ? 1 : -1;
    return { fx: 0.55 * dir, fy: 0, vx: 0, vy: 0, w, h };
  }
  if (kind === 'wave') return { ph: 0, amp: 14, wFast: 0.55, baseX: p.x, baseY: p.y, w, h };
  return {};
}
export function ctlClearAll() {
  CTL.items = [];
  CTL.paths = [];
  CTL.cut = null;
}
export function ctlUndoPath() {
  if (!CTL.paths.length) return false;
  CTL.paths.pop();
  return true;
}

/* —— 绘制 —— */
export function ctlPathStart(x, y) {
  CTL.cut = { pts: [{ x, y }], cut: false };
}
export function ctlPathMove(x, y) {
  if (!CTL.cut) return;
  const pts = CTL.cut.pts, last = pts[pts.length - 1];
  if (Math.hypot(x - last.x, y - last.y) < 3) return;
  pts.push({ x, y });
}
export function ctlPathEnd() {
  if (!CTL.cut) return null;
  const seg = CTL.cut;
  CTL.cut = null;
  if (seg.pts.length < 2) return null;
  if (CTL.tool === 'cut') return { segs: seg.pts.slice(1).map((p, i) => [seg.pts[i], p]) };
  CTL.paths.push(seg.pts);
  return { path: seg.pts };
}

/* —— 切割：线段相交 —— */
function cross(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}
export function segHit(p1, p2, p3, p4) {
  const d1 = cross(p3, p4, p1), d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3), d4 = cross(p1, p2, p4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/* —— 每帧推进（dt 单位：秒） —— */
export function ctlStep(parts, dt, sz) {
  let moved = false;
  const S = sz || DEFSZ;
  CTL.items.forEach(it => {
    const p = parts.find(o => o.id === it.pid);
    if (!p) { it.dead = true; return; }
    const s0 = (it.w ? it : S(p));
    const w = s0.w, h = s0.h;
    if (it.kind === 'spring') {
      const cx = p.x + w / 2, cy = p.y + h / 2;
      const dx = it.ax - cx, dy = it.ay - cy;
      it.vx = (it.vx + dx * it.k) * it.damp;
      it.vy = (it.vy + dy * it.k) * it.damp;
      if (Math.abs(it.vx) < 0.03 && Math.abs(it.vy) < 0.03 && Math.hypot(dx, dy) < 0.6) {
        p.x = clamp(it.ax - w / 2, -4, 700 - w + 4);
        p.y = clamp(it.ay - h / 2, -4, 560 - h + 4);
        it.vx = it.vy = 0;
        return;
      }
      p.x = clamp(p.x + it.vx, -4, 700 - w + 4);
      p.y = clamp(p.y + it.vy, -4, 560 - h + 4);
      moved = true;
    } else if (it.kind === 'push') {
      it.vx += it.fx * dt * 60;
      it.vy += it.fy * dt * 60;
      it.vx *= 0.985; it.vy *= 0.985;
      let nx = p.x + it.vx, ny = p.y + it.vy;
      if (nx < -4 || nx > 700 - w + 4) { it.vx = -it.vx * 0.72; nx = clamp(nx, -4, 700 - w + 4); }
      if (ny < -4 || ny > 560 - h + 4) { it.vy = -it.vy * 0.72; ny = clamp(ny, -4, 560 - h + 4); }
      p.x = nx; p.y = ny;
      moved = true;
    } else if (it.kind === 'wave') {
      it.ph += (it.wFast || 0.55) * dt * 6.283;
      p.x = clamp(it.baseX + Math.sin(it.ph) * it.amp, -4, 700 - w + 4);
      moved = true;
    }
  });
  const dead = CTL.items.filter(it => it.dead);
  if (dead.length) CTL.items = CTL.items.filter(it => !it.dead);
  return moved;
}

/* —— 覆盖层 SVG —— */
export function ctlSVG(parts, sz) {
  let out = '';
  const S = sz || DEFSZ;
  CTL.items.forEach(it => {
    const p = parts.find(o => o.id === it.pid);
    if (!p) return;
    const s0 = (it.w ? it : S(p));
    const w = s0.w, h = s0.h;
    const cx = p.x + w / 2, cy = p.y + h / 2;
    if (it.kind === 'pin') {
      out += `<g class="ctl ctl-pin" data-ctl="${it.id}">
        <rect x="${(p.x + w - 12).toFixed(1)}" y="${(p.y - 10).toFixed(1)}" width="26" height="16" rx="8"/>
        <text x="${(p.x + w + 1).toFixed(1)}" y="${(p.y + 2).toFixed(1)}">固定</text></g>`;
    } else if (it.kind === 'spring') {
      const len = Math.hypot(cx - it.ax, cy - it.ay) || 1;
      const ux = (cx - it.ax) / len, uy = (cy - it.ay) / len;
      const n = Math.max(4, Math.round(len / 9));
      let d = `M${it.ax.toFixed(1)},${it.ay.toFixed(1)}`;
      for (let i = 1; i < n; i++) {
        const t = i / n, s = (i % 2 ? 1 : -1) * 7;
        d += ` L${(it.ax + ux * len * t - uy * s).toFixed(1)},${(it.ay + uy * len * t + ux * s).toFixed(1)}`;
      }
      d += ` L${cx.toFixed(1)},${cy.toFixed(1)}`;
      out += `<g class="ctl ctl-spring" data-ctl="${it.id}">
        <path d="${d}"/>
        <circle cx="${it.ax.toFixed(1)}" cy="${it.ay.toFixed(1)}" r="3.4"/>
        <text x="${(it.ax + 6).toFixed(1)}" y="${(it.ay - 6).toFixed(1)}">弹簧</text></g>`;
    } else if (it.kind === 'push') {
      const ang = Math.atan2(it.fy, it.fx);
      const L = 44, x2 = cx + Math.cos(ang) * L, y2 = cy + Math.sin(ang) * L;
      const a1 = ang + Math.PI * 0.82, a2 = ang - Math.PI * 0.82;
      out += `<g class="ctl ctl-push" data-ctl="${it.id}">
        <path class="arr" d="M${cx.toFixed(1)},${cy.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)}"/>
        <path class="head" d="M${x2.toFixed(1)},${y2.toFixed(1)} L${(x2 + Math.cos(a1) * 11).toFixed(1)},${(y2 + Math.sin(a1) * 11).toFixed(1)} L${(x2 + Math.cos(a2) * 11).toFixed(1)},${(y2 + Math.sin(a2) * 11).toFixed(1)} Z"/>
        <text x="${(x2 + Math.cos(ang) * 12).toFixed(1)}" y="${(y2 + Math.sin(ang) * 12 - 4).toFixed(1)}">F</text></g>`;
    } else if (it.kind === 'wave') {
      const up = Math.sin(Date.now() / 260) > 0;
      out += `<g class="ctl ctl-wave" data-ctl="${it.id}">
        <path d="M${(p.x + w - 6).toFixed(1)},${(p.y - 8).toFixed(1)} q9,-9 18,0"/>
        <path d="M${(p.x + w + 2).toFixed(1)},${(p.y - 12).toFixed(1)} q9,-9 18,0"/>
        <text x="${(p.x + w - 4).toFixed(1)}" y="${(p.y - 20).toFixed(1)}">${up ? '挥动' : '挥动'}</text></g>`;
    }
  });
  CTL.paths.forEach(pts => {
    out += `<path class="ctl-draw" d="${pts.map((q, i) => (i ? 'L' : 'M') + q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' ')}"/>`;
  });
  if (CTL.cut && CTL.cut.pts.length > 1 && CTL.tool === 'cut') {
    out += `<path class="ctl-cutline" d="${CTL.cut.pts.map((q, i) => (i ? 'L' : 'M') + q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' ')}"/>`;
  }
  if (CTL.tool === 'draw' && CTL.cut && CTL.cut.pts.length > 1) {
    out += `<path class="ctl-draw live" d="${CTL.cut.pts.map((q, i) => (i ? 'L' : 'M') + q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' ')}"/>`;
  }
  return out ? `<g class="ctl-layer">${out}</g>` : '<g class="ctl-layer"></g>';
}

export function ctlSummary(parts) {
  const cnt = k => CTL.items.filter(it => it.kind === k).length;
  const alive = CTL.items.filter(it => parts.some(p => p.id === it.pid)).length;
  return { total: alive, pin: cnt('pin'), spring: cnt('spring'), push: cnt('push'), wave: cnt('wave'), draw: CTL.paths.length, tool: CTL.tool };
}
