/* phy/core.js — 电路模型、MNA 求解与实物/符号视图绘制 */
import { C } from '../chem/engine.js';
import { clamp, fmtI } from '../core/util.js';
import { $ } from '../core/util.js';
import { syncBeep } from './audio.js';
import { ctlSVG } from './ctl.js';
/* 控件层需要器材包围盒尺寸，PARTS 在 core 内，用回调传进去避免循环依赖 */
const CTL_SZ_CORE = p => { const d = PARTS[p.type] || { w: 60, h: 40 }; return { w: d.w, h: d.h }; };
function partSize(p) { return CTL_SZ_CORE(p); }

/* =====================================================================
   物理电学
===================================================================== */
const PARTS = {
  battery:  { name: '电源',       w: 112, h: 58, terms: [{ x: -5, y: 29 }, { x: 117, y: 29 }], def: { voltage: 3, r: 1 } },
  acsource: { name: '交流电源',   w: 112, h: 58, terms: [{ x: -5, y: 29 }, { x: 117, y: 29 }], def: { rms: 6, freq: 50, r: 0.5 } },
  switch:   { name: '开关',       w: 88,  h: 46, terms: [{ x: -5, y: 23 }, { x: 93, y: 23 }],  def: { closed: false } },
  spdt:     { name: '双掷开关',   w: 100, h: 84, terms: [{ x: 6, y: 6 }, { x: 50, y: 80 }, { x: 94, y: 6 }], def: { pos: 0 } },
  battery2: { name: '电池组',     w: 132, h: 62, terms: [{ x: -5, y: 31 }, { x: 137, y: 31 }], def: { cells: 3, voltage: 4.5, r: 0.9 } },
  bulb:     { name: '小灯泡',     w: 78,  h: 86, terms: [{ x: -5, y: 43 }, { x: 83, y: 43 }],  def: { burned: false } },
  bulbt:    { name: '随温度变化灯泡', w: 78, h: 86, terms: [{ x: -5, y: 43 }, { x: 83, y: 43 }], def: { burned: false } },
  resistor: { name: '定值电阻',   w: 96,  h: 46, terms: [{ x: -5, y: 23 }, { x: 101, y: 23 }], def: { r: 10 } },
  rheostat: { name: '滑动变阻器', w: 126, h: 56, terms: [{ x: -5, y: 28 }, { x: 131, y: 28 }], def: { rmax: 20, ratio: 0.5 } },
  ammeter:  { name: '电流表',     w: 80,  h: 74, terms: [{ x: -5, y: 40, range: 0.6 }, { x: 85, y: 40 }, { x: -5, y: 62, range: 3 }],  def: { range: 0.6 } },
  voltmeter:{ name: '电压表',     w: 80,  h: 74, terms: [{ x: -5, y: 40, range: 3 }, { x: 85, y: 40 }, { x: -5, y: 62, range: 15 }], def: { range: 3 } },
  electromagnet: { name: '电磁铁', w: 110, h: 70, terms: [{ x: -5, y: 35 }, { x: 115, y: 35 }], def: { turns: 150 } },
  motor:    { name: '电动机',     w: 96,  h: 96, terms: [{ x: -5, y: 48 }, { x: 101, y: 48 }], def: { r: 8, rev: 0 } },
  transistor: { name: '三极管',   w: 66,  h: 78, terms: [{ x: -5, y: 39 }, { x: 71, y: 16 }, { x: 71, y: 62 }], def: { beta: 120, pnp: 0 } },
  ohmmeter: { name: '多用电表',   w: 152, h: 122, terms: [{ x: -5, y: 100 }, { x: 157, y: 100 }], def: { mode: 'ohm', mult: 1, zeroErr: 0.15, zeroedAt: 0, mechErr: 0, dcv: 10, dca: 0.6, acv: 10, jackR: 'v', hfeId: 0, hfePol: 'npn', polRev: 0, fuseOk: 1 } }
};
const BULB_R = 10, BULB_RATED = 2.5, BULB_P_RATED = BULB_RATED * BULB_RATED / BULB_R;
/* 电源电动势：直流取 voltage，交流取有效值 rms（纯电阻网络中有效值相量与直流同构） */
/* 学生电表内阻（教材量级）：电流表 0.6A 挡 0.1Ω / 3A 挡 0.02Ω；电压表按 1 kΩ/V，3V 挡 3kΩ、15V 挡 15kΩ */
const RA = p => ((p.props.range || 0.6) <= 0.6 ? 0.1 : 0.02);
const RV = p => 1000 * (p.props.range || 3);
const srcE = p => (p.type === 'acsource' ? (p.props.rms || 0) : (p.props.voltage || 0));
const isSrc = p => p.type === 'battery' || p.type === 'battery2' || p.type === 'acsource';
const OPEN_R = 1e9;   /* 灯丝烧断 = 接近断路 */
/* 随温度变化的灯泡（钨丝）：冷态 R0 = 10 Ω，温度系数按教学放大取值 α = 0.0045 /K
   灯丝热容小、散热快，几秒内升到几十上百 K 的温升，R 明显变大、电流随之下降 */
const BULB_ALPHA = 0.008;
const BULB_C_F = 0.166;   // J/K 灯丝等效热容（教学取值）
const BULB_K_F = 0.042;    // 1/s 灯丝散热系数
const isBulbType = t => t === 'bulb' || t === 'bulbt';
function bulbR(p) {
  if (p.props.burned) return OPEN_R;
  if (p.type !== 'bulbt') return BULB_R;
  return BULB_R * (1 + BULB_ALPHA * Math.max(0, p.props.heatT || 0));
}
const P = { parts: [], wires: [], next: 1, groups: [], gid: 1, sel: null, selWire: null, selPt: null, selMulti: [], pending: null, drag: null, res: null, mode: 'real', showCurrent: false, hopFlip: null };
const DT = { rows: [] };
let phyZoom = 1;
const key = (id, t) => id + ':' + t;

/* ---------- 器材变换：旋转（90° 步进）+ 等比缩放 + 左右镜像（都绕器材中心） ---------- */
const partRot = p => ((Math.round(p.rot || 0) % 360) + 360) % 360;
const partScale = p => clamp(p.scale || 1, 0.6, 1.8);
const partMirror = p => (p.mirror ? -1 : 1);
/* 局部坐标 → 画布坐标（先镜像，再缩放，最后旋转，全部绕器材中心） */
const partXf = (p, x, y) => {
  const d = PARTS[p.type], cx = d.w / 2, cy = d.h / 2;
  const s = partScale(p) * partMirror(p), a = partRot(p) * Math.PI / 180;
  const dx = (x - cx) * s, dy = (y - cy) * s;
  const ca = Math.cos(a), sa = Math.sin(a);
  return { x: p.x + cx + dx * ca - dy * sa, y: p.y + cy + dx * sa + dy * ca };
};
const partTf = p => {
  const d = PARTS[p.type], rot = partRot(p), s = partScale(p), m = partMirror(p);
  let t = `translate(${p.x},${p.y})`;
  if (rot || s !== 1 || m !== 1) {
    t += ` translate(${d.w / 2},${d.h / 2})`;
    if (rot) t += ` rotate(${rot})`;
    if (s !== 1 || m !== 1) t += ` scale(${+(m * s).toFixed(4)},${+s.toFixed(4)})`;
    t += ` translate(${-d.w / 2},${-d.h / 2})`;
  }
  return t;
};
const termPos = (p, i) => {
  const t = PARTS[p.type].terms[i];
  return partXf(p, t.x, t.y);
};

/* ---------- 端点键：接线柱 `12:1` 与「导线中段分支」`w3:0` ----------
   `w<导线序号>:<折点序号>` 表示这一端接在那条导线的第几个折点上（T 接/分支线）。
   分支点与宿主导线同电位，所以电工计算时把它和宿主导线的两端并到一起（union）。
   只允许一级分支：宿主导线自己的两端必须是接线柱，避免递归。 */
const isJKey = k => typeof k === 'string' && k.charAt(0) === 'w';
const jMake = (wi, pi) => 'w' + wi + ':' + pi;
function jParse(k) {
  const s = String(k).split(':');
  return { wi: +String(s[0]).slice(1), pi: +s[1] };
}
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
/* 并查集里把导线两端并起来；分支键（w3:0）先登记，再和宿主导线的两端并（同电位） */
function unionWireEnds(parent, union) {
  /* 先把所有分支键登记进并查集（多级 T 接时宿主的端点本身也可能是分支键） */
  P.wires.forEach(w => {
    [w.a, w.b].forEach(k => {
      if (isJKey(k) && !parent.has(k)) parent.set(k, k);
    });
  });
  /* 再让每条分支键和它的宿主导线两端并起来（union 可传递，多级链自动串通） */
  P.wires.forEach(w => {
    [w.a, w.b].forEach(k => {
      if (!isJKey(k)) return;
      const h = jParse(k);
      const host = P.wires[h.wi];
      if (!host || host === w) return;
      [host.a, host.b].forEach(hk => {
        if (parent.has(hk)) union(k, hk);
        else if (isJKey(hk)) { parent.set(hk, hk); union(k, hk); }
      });
    });
  });
  P.wires.forEach(w => { if (parent.has(w.a) && parent.has(w.b)) union(w.a, w.b); });
}
/* 删除第 i 根导线：引用它的分支线一并删除，后面的序号整体前移（键里带序号，必须重写） */
function wireDrop(i) {
  const kept = [];
  let dropped = 0, branches = 0;
  P.wires.forEach((w, k) => {
    if (k === i) { dropped++; return; }
    const fix = key => {
      if (!isJKey(key)) return key;
      const h = jParse(key);
      if (h.wi === i) { branches++; return null; }
      return h.wi > i ? jMake(h.wi - 1, h.pi) : key;
    };
    const na = fix(w.a), nb = fix(w.b);
    if (na == null || nb == null) { dropped++; return; }
    w.a = na; w.b = nb;
    kept.push(w);
  });
  P.wires = kept;
  return { dropped, branches };
}

/* =====================================================================
   多用电表 · 欧姆挡
   表内 = 电池 E + 调零电位器 R_adj + 表头（满偏电流 Ig）。
   中值电阻 R_mid = E/Ig = 15 Ω × 倍率；指针位置 pos = R_mid /(R_内 + Rx)（1 = 满偏 = 0 Ω）。
   调零正确时 R_内 = R_mid；未调零则 R_内 = R_mid(1+δ)，短接指针不满偏、读数偏大。
===================================================================== */
const OHM_MID = 15;
const OHM_SCALE = [0, 5, 10, 15, 20, 30, 50, Infinity];

function ohmResOf(p) {
  if (p.type === 'resistor') return p.props.r;
  if (isBulbType(p.type)) return bulbR(p);
  if (p.type === 'rheostat') return p.props.rmax * p.props.ratio;
  if (p.type === 'electromagnet') return 7;
  if (p.type === 'motor') return p.props.r || 8;
  return null;
}

const OPT_R = 0.05;   /* 多用电表内部分流器（电流挡/10A 孔）电阻 */
const MM_RV = p => 20000 * (p.props.mode === 'acv' ? (p.props.acv || 10) : (p.props.dcv || 10));  /* 20 kΩ/V */

function ohmMeasure(branch) {
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  if (!mm) return null;
  const mode = mm.props.mode || 'ohm';
  const mech = mm.props.mechErr || 0;                        // 机械零位偏差（指针零点未校准）
  const jr = mm.props.jackR || 'v';                          // 红表笔插孔：'v' = VΩ 孔，'a' = A 孔
  /* ---- hFE 挡：把三极管插进表面右下角的 hFE 插座（八脚插座里取 B/C/E 三孔） ---- */
  if (mode === 'hfe') {
    const tube = P.parts.find(p => p.id === (mm.props.hfeId || 0) && p.type === 'transistor');
    const pol = mm.props.hfePol || 'npn';
    const o3 = { mode: 'hfe', beta: null, tubeId: tube ? tube.id : 0, pol, jackErr: null, wired: false, polErr: false, ib: 10, ic: 0, pos: 0, mech, mechOk: Math.abs(mech) < 0.005 };
    if (!tube) return o3;
    const beta = Math.max(10, tube.props.beta || 120);
    /* 三极管必须先脱离电路再测：留在电路里，外接回路会分走基极/集电极电流 */
    o3.wired = P.wires.some(w => [w.a, w.b].some(k => +String(k).split(':')[0] === tube.id));
    const tubePol = tube.props.pnp ? 'pnp' : 'npn';
    o3.polErr = tubePol !== pol;
    if (o3.wired) return o3;
    if (o3.polErr) { o3.beta = 0; o3.ic = 0; return o3; }
    o3.beta = beta; o3.ic = o3.ib * 1e-6 * beta * 1000;   // 基极注入 10 µA，集电极电流（mA）
    o3.pos = clamp(beta / 1000, 0, 1);
    return o3;
  }
  if (mode === 'dcv' || mode === 'dca' || mode === 'acv') {
    const br = (branch && branch[mm.id]) || { U: 0, I: 0 };
    const full = mode === 'dcv' ? (mm.props.dcv || 10) : mode === 'acv' ? (mm.props.acv || 10) : (mm.props.dca || 0.6);
    const raw = mode === 'dca' ? Math.abs(br.I) : Math.abs(br.U);
    /* 红黑表笔对调：直流挡指针反偏（交流挡不受极性影响） */
    const rev = (mode === 'dca' || mode === 'dcv') && mm.props.polRev ? -1 : 1;
    const posRaw = rev * raw / Math.max(0.001, full);
    /* 保险丝：A 孔串 0.5 A 保险丝，电流超限即熔断，之后所有电流挡失效 */
    const fused = mm.props.fuseOk === 0;
    const o2 = {
      mode, full, val: full * (posRaw + mech), pos: clamp(posRaw + mech, -0.3, 1.2),
      raw, over: raw > full * 1.0001, mech, mechOk: Math.abs(mech) < 0.005,
      connected: Math.abs(br.I) > 1e-6 || Math.abs(br.U) > 1e-4,
      U: Math.abs(br.U), I: Math.abs(br.I), miswire: null, jackErr: null,
      rev: rev < 0, neg: rev < 0 && raw > 0.02 * full, fuse: fused, fuseBlown: false
    };
    if (!fused) {
      const aThrough = (mode === 'dca') || ((mode === 'dcv' || mode === 'acv') && jr === 'a');
      if (aThrough && Math.abs(br.I) > 0.5) { mm.props.fuseOk = 0; o2.fuse = true; o2.fuseBlown = true; }
    }
    if (o2.fuse) { o2.pos = 0; o2.val = 0; o2.raw = 0; }   /* 保险丝断了：表无电流，指针回零 */
    /* 表笔插孔选错：电表内部走的是哪个孔对应的电阻，读数就跟着变 */
    if ((mode === 'dcv' || mode === 'acv') && jr === 'a') o2.jackErr = 'va';   // 测电压却插 A 孔 → 表内只剩分流器，等于短路
    if (mode === 'dca' && jr === 'v') o2.jackErr = 'av';                        // 测电流却插 VΩ 孔 → 电流几乎通不过
    if (o2.jackErr && !o2.connected) o2.jackErr = null;
    if ((mode === 'dcv' || mode === 'acv') && branch) {
      /* 正常并联：表两端是被测元件的电压、其余支路照常通电；
         一旦误串进电路，表承担几乎全部电动势、其余元件电流接近 0 */
      const others = P.parts.filter(p => p.id !== mm.id && branch[p.id]);
      const dead = others.length > 0 && others.every(x => Math.abs(branch[x.id].I) < 1e-4);
      const bats = P.parts.filter(isSrc);
      const E = bats.length ? Math.abs(srcE(bats[0])) : 0;
      if (dead && E > 0 && o2.U > 0.5 * E) o2.miswire = 'series';
      else if (o2.U < 1e-3 && !dead) o2.miswire = 'shunt';
    }
    if (mode === 'dca' && branch) {
      /* 串联读数时表电流与回路其余元件一致；一旦并联跨在电源/元件两端，
         表电流会远大于其余支路（几乎全部电流从表内短路流过） */
      const others = P.parts.filter(p => p.id !== mm.id && branch[p.id]).map(x => Math.abs(branch[x.id].I));
      const omax = others.length ? Math.max(...others) : 0;
      if (o2.I > 3 * full && o2.I > omax * 3 + 0.2) o2.miswire = 'parallel';
    }
    return o2;
  }
  const parent = new Map();
  P.parts.forEach(p => PARTS[p.type].terms.forEach((t, i) => parent.set(key(p.id, i), key(p.id, i))));
  const find = k => { let r = k; while (parent.get(r) !== r) r = parent.get(r); while (parent.get(k) !== r) { const nx = parent.get(k); parent.set(k, r); k = nx; } return r; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  unionWireEnds(parent, union);
  const rA = find(key(mm.id, 0)), rB = find(key(mm.id, 1));
  const side = [[], []];
  P.parts.forEach(p => {
    if (p.id === mm.id) return;
    PARTS[p.type].terms.forEach((t, i) => {
      const f = find(key(p.id, i));
      if (f === rA) side[0].push({ p, i });
      if (f === rB) side[1].push({ p, i });
    });
  });
  const cont = mode === 'cont';
  const mult = cont ? 1 : (mm.props.mult || 1);
  const mid = cont ? 10 : OHM_MID * mult;                     // 通断挡按 10 Ω 为界：低于即导通
  const zeroed = cont ? true : mm.props.zeroedAt === mult;     // 通断挡不做欧姆调零
  const delta = zeroed ? 0 : (mm.props.zeroErr == null ? 0.15 : mm.props.zeroErr);
  const Rint = mid * (1 + delta);
  const o = {
    mode: cont ? 'cont' : 'ohm', mult, mid, zeroed, delta, Rint, pos: 0, read: null, rx: null,
    mech, mechOk: Math.abs(mech) < 0.005, beep: false,
    connected: rA === rB, shorted: rA === rB, inf: false, invalid: false, live: false, targetId: 0
  };
  if (o.shorted) {
    o.rx = 0;
  } else {
    let target = null;
    for (const a of side[0]) {
      const bb = side[1].find(x => x.p.id === a.p.id);
      if (bb && bb.i !== a.i) { target = a.p; break; }
    }
    if (target) {
      o.connected = true; o.targetId = target.id;
      const r = ohmResOf(target);
      if (r == null) { o.invalid = true; }
      else o.rx = Math.max(0, r);
    } else if (side[0].length && side[1].length) {
      o.connected = true; o.inf = true;   // 两端各自接着东西但不在同一元件上：断路
    }
  }
  if (o.connected && o.rx != null) {
    /* 红表笔插在 A 孔做欧姆/通断测量：表内电池经分流器几乎短路，指针挤到满偏，读数≈0（真实表会烧保险） */
    o.jackErr = jr === 'a' ? 'va' : null;
    if (o.jackErr) {
      o.pos = clamp(1 + mech, 0, 1.2); o.read = 0; o.beep = cont;
      return o;
    }
    o.posRaw = o.mid / (Rint + o.rx);
    o.pos = clamp(o.posRaw + mech, 0, 1.2);                   // 机械零位偏差会整体平移指针
    o.read = cont
      ? (o.rx > 2000 ? null : o.rx * mult)                    // 通断挡直接显示所测电阻，OL 表示断路
      : (OHM_MID / Math.max(1e-4, o.pos) - OHM_MID) * mult;   // 读数由指针位置反推（含零位偏差）
    if (cont) o.beep = o.rx <= 10 && !o.live;                 // 通断挡：≤10 Ω 判导通并蜂鸣
    if (o.pos > 0.9) o.band = 'low';        // 指针挤在右端：应换小倍率
    else if (o.pos < 0.12) o.band = 'high'; // 指针挤在左端：应换大倍率
  }
  if (o.targetId && branch && branch[o.targetId] && Math.abs(branch[o.targetId].I) > 0.01) o.live = true;
  return o;
}

function gauss(A, b) {
  const n = A.length;
  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;
    if (Math.abs(A[piv][i]) < 1e-12) return null;
    if (piv !== i) { const t = A[i]; A[i] = A[piv]; A[piv] = t; const tb = b[i]; b[i] = b[piv]; b[piv] = tb; }
    const d = A[i][i];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / d;
      if (!f) continue;
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = s / A[i][i];
  }
  return x;
}

/* 接线柱 → 量程：接在哪个量程柱上就用哪一档（真实电表的三柱接法） */
function syncMeterRange() {
  let changed = false;
  P.parts.forEach(p => {
    const d = PARTS[p.type];
    if (!d || !d.terms.some(t => t.range)) return;
    let want = null;
    P.wires.forEach(w => {
      [w.a, w.b].forEach(k => {
        const s = String(k).split(':');
        if (+s[0] !== p.id) return;
        const t = d.terms[+s[1]];
        if (t && t.range) want = t.range;
      });
    });
    if (want && p.props.range !== want) { p.props.range = want; changed = true; }
  });
  return changed;
}

function solveCircuit() {
  syncMeterRange();
  const out = { branch: {}, battI: 0, battU: 0, short: false, ok: false, active: false, bulb: 0 };
  if (!P.parts.length) { out.ohm = ohmMeasure(out.branch); return out; }
  const parent = new Map();
  P.parts.forEach(p => { PARTS[p.type].terms.forEach((t, i) => parent.set(key(p.id, i), key(p.id, i))); });
  const find = k => { let r = k; while (parent.get(r) !== r) r = parent.get(r); while (parent.get(k) !== r) { const nx = parent.get(k); parent.set(k, r); k = nx; } return r; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  unionWireEnds(parent, union);
  P.parts.forEach(p => { if (p.type === 'switch' && p.props.closed) union(key(p.id, 0), key(p.id, 1)); });
  /* 电表的第 3 个柱（大量程柱）与第 1 柱同侧，电气上等电位 */
  P.parts.forEach(p => { if (p.type === 'ammeter' || p.type === 'voltmeter') PARTS[p.type].terms.forEach((t, i) => { if (i >= 2) union(key(p.id, i), key(p.id, 0)); }); });

  const bats = P.parts.filter(isSrc);
  if (!bats.length) { out.ohm = ohmMeasure(out.branch); return out; }
  const shortB = bats.find(b => find(key(b.id, 0)) === find(key(b.id, 1)));
  if (shortB) {
    out.short = true; out.active = true; out.battU = srcE(shortB);
    out.ohm = ohmMeasure(out.branch);
    /* 短路若是多用电表直接跨在电源两端造成，给出明确的误接提示 */
    const mmS = P.parts.find(p => p.type === 'ohmmeter');
    const mmJack = mmS && (mmS.props.jackR || 'v') === 'a' && (mmS.props.mode === 'dcv' || mmS.props.mode === 'acv');
    if (out.ohm && mmS && (mmS.props.mode === 'dca' || mmS.props.mode === 'ohm' || mmJack)) {
      out.ohm.miswire = 'parallel'; out.ohm.over = true; out.ohm.pos = 1.1;
      if (mmJack) out.ohm.jackErr = 'va';
    }
    return out;
  }

  const ref = find(key(bats[0].id, 0));
  const roots = [...new Set([...parent.values()].map(v => find(v)))];
  const nodes = roots.filter(r => r !== ref);
  const idx = new Map(nodes.map((r, i) => [r, i]));
  const n = nodes.length, m = bats.length, N = n + m;
  const A = Array.from({ length: N }, () => new Array(N).fill(0));
  const bv = new Array(N).fill(0);
  const ai = r => (r === ref ? -1 : idx.get(r));

  const conds = [];
  P.parts.forEach(p => {
    let G = 0;
    if (p.type === 'resistor') G = 1 / Math.max(0.01, p.props.r);
    else if (isBulbType(p.type)) G = 1 / bulbR(p);
    else if (p.type === 'rheostat') G = 1 / Math.max(0.01, p.props.rmax * p.props.ratio);
    else if (p.type === 'ammeter') G = 1 / RA(p);
    else if (p.type === 'voltmeter') G = 1 / RV(p);
    /* 多用电表：欧姆挡不参与主电路（此时表内电池自成回路，被测电阻必须断电）；
       直流电压挡按 20 kΩ/V 的内阻并入，直流电流挡内阻取 0.05 Ω */
    else if (p.type === 'ohmmeter') {
      /* 表内阻由「挡位 × 红表笔插孔」共同决定：插 A 孔就只有 0.05 Ω 分流器，插 VΩ 孔才是 20 kΩ/V */
      const m = p.props.mode || 'ohm';
      const jr = p.props.jackR || 'v';
      const RVm = MM_RV(p);
      const fA = p.props.fuseOk === 0 ? OPEN_R : OPT_R;   /* 保险丝烧断 → A 孔断路 */
      if (m === 'dcv' || m === 'acv') G = 1 / (jr === 'a' ? fA : RVm);
      else if (m === 'dca') G = 1 / (jr === 'v' ? RVm : fA);
      else G = 0;                                  // 欧姆/通断/hFE 挡不参与主电路
    }
    else if (p.type === 'electromagnet') G = 1 / 7;
    else if (p.type === 'motor') G = 1 / Math.max(1, p.props.r || 8);
    else if (p.type === 'switch' && !p.props.closed) G = 1e-10;
    /* 双掷开关：刀（公共端 tumble=1）只与选中的那一掷接通，另一掷悬空 */
    else if (p.type === 'spdt') {
      const sel = p.props.pos ? 2 : 0;
      const Gc = 1 / 0.01;
      const a2 = ai(find(key(p.id, 1))), b2 = ai(find(key(p.id, sel)));
      if (a2 >= 0) A[a2][a2] += Gc;
      if (b2 >= 0) A[b2][b2] += Gc;
      if (a2 >= 0 && b2 >= 0) { A[a2][b2] -= Gc; A[b2][a2] -= Gc; }
      conds.push({ p, G: Gc, ia: 1, ib: sel });
      return;
    }
    if (!G) return;
    const a = ai(find(key(p.id, 0))), b = ai(find(key(p.id, 1)));
    if (a >= 0) A[a][a] += G;
    if (b >= 0) A[b][b] += G;
    if (a >= 0 && b >= 0) { A[a][b] -= G; A[b][a] -= G; }
    conds.push({ p, G });
  });

  bats.forEach((bat, k) => {
    const pi = ai(find(key(bat.id, 1))), qi = ai(find(key(bat.id, 0))), col = n + k;
    if (pi >= 0) { A[pi][col] += 1; A[col][pi] += 1; }
    if (qi >= 0) { A[qi][col] -= 1; A[col][qi] -= 1; }
    bv[col] = srcE(bat);
    /* 电池内阻：支路方程变为 (V₊ − V₋) + r·I = E，即端电压随负载电流跌落 */
    const rint = Math.max(0, bat.props.r || 0);
    if (rint > 0) A[col][col] -= rint;
  });

  /* 每个节点都补一个极小对地电导（SPICE 的 gmin）：
     ① 悬空端子（表笔没接线）行全 0 会让整体无解；
     ② 画布上摆了一个没接线的元件，会形成一个没有参考点的"孤岛"子网络，
        其子矩阵同样奇异，导致整个电路读数被清零（v5.12 修）。 */
  for (let i = 0; i < n; i++) A[i][i] += 1e-12;
  const x = gauss(A, bv);
  if (!x) { out.ohm = ohmMeasure(out.branch); return out; }
  out.ok = true;
  const V = r => (r === ref ? 0 : (x[idx.get(r)] || 0));

  conds.forEach(({ p, G, ia, ib }) => {
    const u = V(find(key(p.id, ia ?? 0))) - V(find(key(p.id, ib ?? 1)));
    let I = u * G;
    if (Math.abs(I) < 1e-7) I = 0;
    out.branch[p.id] = { U: Math.abs(u), I, P: I * I / G };
    if (Math.abs(I) > 1e-5) out.active = true;
  });
  bats.forEach((bat, k) => {
    let I = x[n + k] || 0;
    if (Math.abs(I) < 1e-7) I = 0;
    /* 多电源时对外仍以第一个电源为准（如整组复制后两套电路并存） */
    if (k === 0) { out.battI = Math.abs(I); out.battleI = I; out.battE = srcE(bat); }
    /* 端电压 = 电动势 − 内阻压降（实测两端电位差，与模型一致） */
    const uTerm = Math.abs(V(find(key(bat.id, 1))) - V(find(key(bat.id, 0))));
    if (k === 0) out.battU = uTerm > 0 ? uTerm : Math.abs(srcE(bat) - Math.abs(I) * Math.max(0, bat.props.r || 0));
    if (Math.abs(I) > 1e-5) out.active = true;
  });
  const bulb = P.parts.find(p => isBulbType(p.type));
  if (bulb && out.branch[bulb.id]) out.bulb = out.branch[bulb.id].P / BULB_P_RATED;
  out.ohm = ohmMeasure(out.branch);
  return out;
}

/* ---------- 绘制：实物图 ---------- */
function drawPart(p) {
  if (P.mode === 'sym') return drawSymPart(p);
  const d = PARTS[p.type], w = d.w, h = d.h;
  const br = (P.res && P.res.branch[p.id]) || { I: 0, U: 0, P: 0 };
  let inner = '';
  if (p.type === 'battery') {
    inner = `
      <text x="16" y="34" font-size="13" fill="#8b98a6" text-anchor="middle">−</text>
      <text x="${w - 14}" y="34" font-size="13" fill="#e2554d" text-anchor="middle">+</text>
      <line x1="36" y1="17" x2="36" y2="41" stroke="#3b4b60" stroke-width="2.4"/>
      <line x1="47" y1="23" x2="47" y2="35" stroke="#3b4b60" stroke-width="2.4"/>
      <text x="${w / 2 + 22}" y="33" font-size="13" font-weight="700" fill="#1b2f4a" font-family="Consolas,monospace">${p.props.voltage}V</text>
      ${(p.props.r || 0) > 0 ? `<text x="${w / 2 + 22}" y="47" font-size="9.5" fill="#6b7c92" font-family="Consolas,monospace">内阻 ${(p.props.r).toFixed(1)}Ω</text>` : ''}`;
  } else if (p.type === 'acsource') {
    /* 交流电源：正弦波形图 + 有效值/频率铭牌 */
    const ph = Date.now() / 300;
    let d = '';
    for (let i = 0; i <= 34; i++) {
      const xx = 22 + i * 2.0, yy = 29 - Math.sin(i / 34 * Math.PI * 3 + ph) * 11;
      d += (i ? 'L' : 'M') + xx.toFixed(1) + ',' + yy.toFixed(1);
    }
    inner = `
      <rect x="6" y="7" width="${w - 12}" height="42" rx="5" fill="#fff7f6" stroke="#d7a49e" stroke-width="1.4"/>
      <path d="${d}" fill="none" stroke="#c0392b" stroke-width="1.7" stroke-linecap="round"/>
      <text x="${w / 2}" y="52" font-size="10" font-weight="700" fill="#c0392b" text-anchor="middle" font-family="Consolas,monospace">${p.props.rms}V~ ${(p.props.freq || 50)}Hz</text>`;
  } else if (p.type === 'spdt') {
    /* 单刀双掷开关：刀（公共端，底部）倒向左右两个静触点之一 */
    const pos = p.props.pos || 0;
    const cx = 50, cy = 66;                       /* 刀轴（公共端） */
    const lx = 8, rx = 92, ty = 14;               /* 两个静触点 */
    inner = `
      <rect x="2" y="2" width="${w - 4}" height="${h - 6}" rx="8" fill="#f7fafd" stroke="#b9cadb" stroke-width="1.4"/>
      <circle cx="${lx}" cy="${ty}" r="3.6" fill="#5d738c"/>
      <circle cx="${rx}" cy="${ty}" r="3.6" fill="#5d738c"/>
      <circle cx="${cx}" cy="${cy}" r="4" fill="#5d738c"/>
      <line x1="${lx}" y1="${ty}" x2="${lx}" y2="${ty + 10}" stroke="#8fa6bd" stroke-width="1.3"/>
      <line x1="${rx}" y1="${ty}" x2="${rx}" y2="${ty + 10}" stroke="#8fa6bd" stroke-width="1.3"/>
      <text x="${lx}" y="${ty + 24}" font-size="9" fill="#6b7c92" text-anchor="middle">1</text>
      <text x="${rx}" y="${ty + 24}" font-size="9" fill="#6b7c92" text-anchor="middle">2</text>
      <text x="${cx - 9}" y="${cy + 14}" font-size="8.5" fill="#8b98a6" text-anchor="end">公共</text>
      <line x1="${cx}" y1="${cy}" x2="${pos ? rx - 2 : lx + 2}" y2="${pos ? ty + 12 : ty + 12}"
        stroke="${pos ? '#2f8fd0' : '#15a05a'}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy - 16}" r="1.7" fill="${pos ? '#2f8fd0' : '#15a05a'}"/>`;
  } else if (p.type === 'battery2') {
    /* 电池组：多节干电池串联（每节 1.5 V 短粗电池） */
    const cells = p.props.cells || 3;
    let bars = '';
    for (let i = 0; i < cells; i++) {
      const bx = 22 + i * 14;
      bars += `<line x1="${bx}" y1="12" x2="${bx}" y2="36" stroke="#3b4b60" stroke-width="2.2"/>` +
        `<line x1="${bx + 7}" y1="18" x2="${bx + 7}" y2="30" stroke="#3b4b60" stroke-width="2.2"/>`;
    }
    inner = `
      <text x="12" y="28" font-size="13" fill="#8b98a6" text-anchor="middle">−</text>
      <text x="${w - 12}" y="28" font-size="13" fill="#e2554d" text-anchor="middle">+</text>
      ${bars}
      <text x="${w / 2}" y="52" font-size="11" font-weight="700" fill="#1b2f4a" text-anchor="middle" font-family="Consolas,monospace">${(p.props.voltage || 0).toFixed(1)}V · ${cells} 节 · r=${(p.props.r || 0).toFixed(1)}Ω</text>`;
  } else if (p.type === 'switch') {
    const closed = p.props.closed;
    inner = `
      <circle cx="26" cy="23" r="3.6" fill="#5d738c"/><circle cx="62" cy="23" r="3.6" fill="#5d738c"/>
      <line x1="26" y1="23" x2="26" y2="34" stroke="#8fa6bd" stroke-width="1.4"/>
      <line x1="62" y1="23" x2="62" y2="34" stroke="#8fa6bd" stroke-width="1.4"/>
      ${closed
        ? `<line x1="26" y1="23" x2="62" y2="23" stroke="#15a05a" stroke-width="3" stroke-linecap="round"/>`
        : `<line x1="26" y1="23" x2="58" y2="8" stroke="#c25a3c" stroke-width="3" stroke-linecap="round"/>`}
      <text x="${w / 2}" y="42" font-size="9" fill="${closed ? '#15a05a' : '#a8735c'}" text-anchor="middle">${closed ? '闭合' : '断开'}</text>`;
  } else if (isBulbType(p.type)) {
    const burned = !!p.props.burned;
    const vary = p.type === 'bulbt';
    const b = burned ? 0 : clamp(br.P / BULB_P_RATED, 0, 1.35);
    const R = 23, cx = w / 2, cy = 34;
    const rNow = bulbR(p);
    inner = `
      ${b > 0.02 ? `<circle cx="${cx}" cy="${cy}" r="${R + 6 + b * 12}" fill="#ffd45e" opacity="${(0.16 + b * 0.45).toFixed(2)}" class="glow"/>` : ''}
      <line x1="10" y1="43" x2="22" y2="43" stroke="#8fa6bd" stroke-width="1.4"/>
      <line x1="${w - 10}" y1="43" x2="${w - 22}" y2="43" stroke="#8fa6bd" stroke-width="1.4"/>
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="${burned ? '#eef1f5' : (b > 0.02 ? '#fff6d6' : '#fbfdff')}" stroke="${burned ? '#b9c6d4' : (vary ? '#d08a2a' : '#8fa6bd')}" stroke-width="${vary ? 2.2 : 1.8}"/>
      ${burned
        ? `<path d="M${cx - 10},${cy + 8} l4,-9 l3,9" fill="none" stroke="#9aa7b6" stroke-width="1.7" stroke-linejoin="round"/>
           <path d="M${cx + 1},${cy - 1} l4,4 M${cx + 5},${cy - 1} l-4,4" stroke="#c9584f" stroke-width="1.6" stroke-linecap="round"/>`
        : `<path d="M${cx - 10},${cy + 8} l4,-9 l4,9 l4,-9 l4,9" fill="none" stroke="${b > 0.3 ? '#ffb100' : '#b8832a'}" stroke-width="1.7" stroke-linejoin="round"/>`}
      <rect x="${cx - 11}" y="${cy + 20}" width="22" height="10" rx="3" fill="#cfd9e4" stroke="#9db0c4" stroke-width="1.1"/>
      <text x="${cx}" y="${h - 3}" font-size="${vary ? 7.6 : 9}" fill="${burned ? '#d1695f' : (vary ? '#c1761a' : '#93a4b9')}" text-anchor="middle">${burned ? '灯丝已断' : (vary ? '钨丝 R0=10Ω · ' + rNow.toFixed(1) + 'Ω' : '2.5V 0.25A')}</text>`;
  } else if (p.type === 'resistor') {
    inner = `
      <line x1="10" y1="23" x2="20" y2="23" stroke="#8fa6bd" stroke-width="1.4"/>
      <line x1="${w - 10}" y1="23" x2="${w - 20}" y2="23" stroke="#8fa6bd" stroke-width="1.4"/>
      <rect x="20" y="12" width="${w - 40}" height="22" rx="3" fill="#f4f8fd" stroke="#7d93ab" stroke-width="1.6"/>
      <text x="${w / 2}" y="27" font-size="11" font-weight="700" fill="#2b3a55" text-anchor="middle" font-family="Consolas,monospace">${p.props.r}Ω</text>
      <text x="${w / 2}" y="42" font-size="9" fill="#93a4b9" text-anchor="middle">I=${fmtI(Math.abs(br.I))}A</text>`;
  } else if (p.type === 'rheostat') {
    const kx = 20 + (w - 40) * p.props.ratio;
    inner = `
      <line x1="8" y1="28" x2="16" y2="28" stroke="#8fa6bd" stroke-width="1.4"/>
      <line x1="${w - 8}" y1="28" x2="${w - 16}" y2="28" stroke="#8fa6bd" stroke-width="1.4"/>
      <rect x="16" y="18" width="${w - 32}" height="20" rx="3" fill="#f4f8fd" stroke="#7d93ab" stroke-width="1.6"/>
      <path d="M22,24 ${Array.from({ length: 8 }, (_, i) => `l${((w - 44) / 8).toFixed(1)},${i % 2 ? -6 : 12}`).join(' ')}" fill="none" stroke="#b9c9da" stroke-width="1.2"/>
      <polygon points="${kx},10 ${kx - 5},2 ${kx + 5},2" fill="#2f6fed"/>
      <line x1="${kx}" y1="10" x2="${kx}" y2="18" stroke="#2f6fed" stroke-width="2"/>
      <text x="${w / 2}" y="52" font-size="8.5" fill="#93a4b9" text-anchor="middle" font-family="Consolas,monospace">${(p.props.rmax * p.props.ratio).toFixed(1)}Ω / ${p.props.rmax}Ω</text>`;
  } else if (p.type === 'ammeter' || p.type === 'voltmeter') {
    const isA = p.type === 'ammeter';
    const val = isA ? Math.abs(br.I) : br.U;
    const range = Math.max(0.001, p.props.range);
    const over = val > range;
    const ang = (-50 + 100 * Math.min(1.12, val / range)) * Math.PI / 180;
    const CX = w / 2, CY = 32, R = 23;
    const tick = i => {
      const a = (-50 + i * 100 / 6) * Math.PI / 180;
      const x1 = CX + Math.sin(a) * (R - 5), y1 = CY - Math.cos(a) * (R - 5);
      const x2 = CX + Math.sin(a) * (R - 1), y2 = CY - Math.cos(a) * (R - 1);
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"
        stroke="${over ? '#e0a19c' : '#a9bccd'}" stroke-width="${i === 0 || i === 6 ? 1.6 : 1}" stroke-linecap="round"/>`;
    };
    const needle = over ? '#c93a32' : (isA ? '#2f6fed' : '#c1761a');
    inner = `
      <circle cx="${CX}" cy="${CY}" r="${R}" fill="${over ? '#fdf1f0' : '#f7fbff'}" stroke="${over ? '#e58e88' : '#9db0c4'}" stroke-width="1.7"/>
      <path d="M${CX - R + 6},${CY + 4} A${R - 6},${R - 6} 0 0 1 ${CX + R - 6},${CY + 4}" fill="none"
        stroke="${over ? '#f0cfcc' : '#dbe6f1'}" stroke-width="2"/>
      ${Array.from({ length: 7 }, (_, i) => tick(i)).join('')}
      <line class="needle" x1="${CX}" y1="${CY}" x2="${(CX + Math.sin(ang) * (R - 4)).toFixed(1)}" y2="${(CY - Math.cos(ang) * (R - 4)).toFixed(1)}"
        stroke="${needle}" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="${CX}" cy="${CY}" r="2.4" fill="${needle}"/>
      <text x="${CX}" y="${CY + 15}" font-size="8.5" font-weight="700" fill="${isA ? '#2f6fed' : '#a3620c'}" text-anchor="middle">${isA ? 'A' : 'V'}</text>
      <text x="${CX}" y="${h - 5}" font-size="${over ? 9 : 10}" font-weight="700" fill="${over ? '#c93a32' : '#123'}" text-anchor="middle" font-family="Consolas,monospace">${over ? '超量程' : (isA ? fmtI(val) : val.toFixed(2))}</text>
      <text x="${w - 5}" y="12" font-size="8" fill="#93a4b9" text-anchor="end">${p.props.range}${isA ? 'A' : 'V'}</text>`;
  } else if (p.type === 'electromagnet') {
    const I = Math.abs(br.I);
    const pw = clamp(I * (p.props.turns || 150) / 150, 0, 1.6);
    const on = I > 0.03;
    const cx = w / 2, cy = 34;
    inner = `
      ${on ? `
        <path d="M${cx - 30},${cy - 12} Q${cx},${cy - 48} ${cx + 30},${cy - 12}" fill="none" stroke="#4fd6a8" stroke-width="1.8" opacity="${(0.45 + 0.35 * pw).toFixed(2)}" stroke-linecap="round"/>
        <path d="M${cx - 40},${cy - 6} Q${cx},${cy - 60} ${cx + 40},${cy - 6}" fill="none" stroke="#4fd6a8" stroke-width="1.5" opacity="${(0.24 + 0.28 * pw).toFixed(2)}" stroke-linecap="round"/>` : ''}
      <rect x="${cx - 24}" y="${cy - 18}" width="48" height="32" rx="4" fill="#c9d4e0" stroke="#8fa0b2" stroke-width="1.2"/>
      ${Array.from({ length: 7 }, (_, i) =>
        `<rect x="${cx - 23 + i * 7}" y="${cy - 17}" width="4.4" height="30" rx="2.2" fill="${i % 2 ? '#d98a3c' : '#c4722a'}" opacity=".95"/>`).join('')}
      <rect x="${cx - 24}" y="${cy - 18}" width="48" height="32" rx="4" fill="none" stroke="#8fa0b2" stroke-width="1.3"/>
      <rect x="${cx - 26}" y="${cy + 13}" width="52" height="9" rx="2" fill="#aebbc9" opacity=".55"/>
      ${on ? `<g opacity="${clamp(0.6 + pw * 0.3, 0.55, 1).toFixed(2)}">
        <line x1="${cx - 12}" y1="${cy + 15}" x2="${cx - 12}" y2="${cy + 26}" stroke="#eaf1fa" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="${cx - 12}" cy="${cy + 27}" r="2.1" fill="#eaf1fa"/>
        <line x1="${cx + 4}" y1="${cy + 15}" x2="${cx + 4}" y2="${cy + 25}" stroke="#eaf1fa" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="${cx + 4}" cy="${cy + 26}" r="2.1" fill="#eaf1fa"/>
      </g>` : ''}
      <text x="${cx}" y="${h - 3}" font-size="9" fill="${on ? '#61d2ad' : '#93a4b9'}" text-anchor="middle">${p.props.turns}匝 · 磁性 ${Math.round(pw * 100)}%</text>`;
  } else if (p.type === 'motor') {
    const I = Math.abs(br.I);
    const on = I > 0.02;
    const speed = clamp(I / 0.35, 0, 1.6);
    const dur = on ? clamp(1.6 / Math.max(0.12, speed), 0.18, 4) : 0;
    const dir = (br.I < 0) !== !!p.props.rev ? 'reverse' : 'normal';
    const cx = w / 2, cy = 40;
    inner = `
      <circle cx="${cx}" cy="${cy}" r="29" fill="#eef4fb" stroke="#9db0c4" stroke-width="1.8"/>
      <circle cx="${cx}" cy="${cy}" r="22" fill="#ffffff" stroke="#c3d2e0" stroke-width="1.2"/>
      <g class="motor-rotor" style="transform-box:fill-box;transform-origin:center;${on
        ? `animation:spin ${dur.toFixed(2)}s linear infinite;animation-direction:${dir}` : ''}">
        ${Array.from({ length: 6 }, (_, i) => {
          const a = i * Math.PI / 3;
          const x1 = cx + Math.cos(a) * 6, y1 = cy + Math.sin(a) * 6;
          const x2 = cx + Math.cos(a) * 20, y2 = cy + Math.sin(a) * 20;
          return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"
            stroke="${i % 2 ? '#8b96a4' : '#5f6b7a'}" stroke-width="3.4" stroke-linecap="round"/>`;
        }).join('')}
        <circle cx="${cx}" cy="${cy}" r="5" fill="#5f6b7a"/>
      </g>
      <path d="M${cx - 7},${cy - 33} h14 l-3,-5 h-8 z" fill="${on ? '#35b06a' : '#b9c6d4'}"/>
      <text x="${cx}" y="${h - 4}" font-size="9" fill="${on ? '#35b06a' : '#93a4b9'}" text-anchor="middle">
        ${on ? (dir === 'reverse' ? '反转' : '正转') + ' · 转速 ' + Math.round(speed * 100) + '%' : '未转动'}</text>`;
  } else if (p.type === 'transistor') {
    const cx = w / 2, cy = 39;
    const pnp = !!p.props.pnp;
    const o0 = P.res && P.res.ohm;
    const inSocket = o0 && o0.mode === 'hfe' && o0.tubeId === p.id;
    inner = `
      <path d="M${cx - 20},${cy - 24} h40 a8,8 0 0 1 8,8 v32 a8,8 0 0 1 -8,8 h-40 a8,8 0 0 1 -8,-8 v-32 a8,8 0 0 1 8,-8 z" fill="#2f333a" stroke="#6b7787" stroke-width="1.5"/>
      <rect x="${cx - 20}" y="${cy + 24}" width="40" height="8" fill="#b9a06a" opacity="0.85"/>
      <circle cx="${cx}" cy="${cy}" r="13" fill="#1b1e23" stroke="#8d9cae" stroke-width="1.2"/>
      <line x1="${cx - 4}" y1="${cy - 8}" x2="${cx - 4}" y2="${cy + 8}" stroke="#cfdae7" stroke-width="2.6"/>
      <line x1="${cx - 4}" y1="${cy - 5}" x2="${cx + 6}" y2="${cy - 11}" stroke="#cfdae7" stroke-width="2"/>
      <line x1="${cx - 4}" y1="${cy + 5}" x2="${cx + 6}" y2="${cy + 11}" stroke="#cfdae7" stroke-width="2"/>
      ${pnp ? `<path d="M${cx + 1},${cy + 2} l5,8 l-7,1 z" fill="#cfdae7"/>` : `<path d="M${cx + 1},${cy + 12} l5,-8 l-7,-1 z" fill="#cfdae7"/>`}
      <text x="${cx}" y="${cy + 34}" font-size="7.5" fill="#e2ecf6" text-anchor="middle" font-family="Consolas,monospace">${pnp ? 'PNP' : 'NPN'} β=${p.props.beta || 120}</text>
      <text x="10" y="${cy - 14}" font-size="7" fill="#8d9cae" font-family="Consolas,monospace">B</text>
      <text x="${w - 9}" y="12" font-size="7" fill="#8d9cae" font-family="Consolas,monospace">C</text>
      <text x="${w - 9}" y="${h - 3}" font-size="7" fill="#8d9cae" font-family="Consolas,monospace">E</text>
      ${inSocket ? `<text x="${cx}" y="11" font-size="8" font-weight="700" fill="#a98bf0" text-anchor="middle">已插入插座</text>` : ''}`;
  } else if (p.type === 'ohmmeter') {
    const o = (P.res && P.res.ohm) || null;
    const mode = (o && o.mode) || p.props.mode || 'ohm';
    const isOhm = mode === 'ohm';
    const isCont = mode === 'cont';
    const isHfe = mode === 'hfe';
    const jr = p.props.jackR || 'v';
    const pos = o ? clamp(o.pos, -0.3, 1) : 0;
    const mult = p.props.mult || 1;
    const zeroed = p.props.zeroedAt === mult;
    const CX = 76, CY = 46, R = 35;
    const ang = (-50 + 100 * pos) * Math.PI / 180;
    const live = (isOhm || isCont) && o && o.live;
    const over = !isOhm && !isCont && o && o.over;
    const bad = live || (isOhm && o && o.invalid) || over || (o && (o.fuse || o.neg));
    const beep = isCont && o && o.beep;
    const label = v => (v === Infinity ? '∞' : String(v));
    const shown = [0, 15, Infinity];
    /* 欧姆挡：反向不均匀刻度；直流挡：均匀刻度 */
    const linearMark = i => {
      const ps = i / 6, a = (-50 + 100 * ps) * Math.PI / 180;
      const x1 = CX + Math.sin(a) * (R - 5), y1 = CY - Math.cos(a) * (R - 5);
      const x2 = CX + Math.sin(a) * (R - 1), y2 = CY - Math.cos(a) * (R - 1);
      const lx = CX + Math.sin(a) * (R - 10), ly = CY - Math.cos(a) * (R - 10) + 2.4;
      const lv = isCont ? ['∞', '', '', '5', '', '', '0'][i]
        : isHfe ? [0, '', 250, '', 500, '', 1000][i]
        : ((o && o.full) || (mode === 'dcv' ? (p.props.dcv || 10) : mode === 'acv' ? (p.props.acv || 10) : (p.props.dca || 0.6))) * i / 6;
      const txt = isCont ? String(lv) : isHfe ? String(lv) : (i === 0 ? '0' : (lv >= 1 ? lv.toFixed(0) : lv.toFixed(1)));
      const withText = i % 3 === 0;   /* 小表盘只标 0 / 半量程 / 满量程，避免标签重叠 */
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#a9bccd" stroke-width="${withText ? 1.3 : 0.9}" stroke-linecap="round"/>` +
        (withText ? `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="7" fill="#6d7f93" text-anchor="middle" font-family="Consolas,monospace">${txt}</text>` : '');
    };
    const mark = v => {
      const ps = v === Infinity ? 0 : OHM_MID / (OHM_MID + v);
      const a = (-50 + 100 * ps) * Math.PI / 180;
      const x1 = CX + Math.sin(a) * (R - 5), y1 = CY - Math.cos(a) * (R - 5);
      const x2 = CX + Math.sin(a) * (R - 1), y2 = CY - Math.cos(a) * (R - 1);
      const withText = shown.includes(v);
      const lx = CX + Math.sin(a) * (R - 13), ly = CY - Math.cos(a) * (R - 13) + 2.6;
      /* 刻度标签按当前倍率标注（×100 时中值 15 Ω 处实际是 1500 Ω → 标 1.5k） */
      const vv = v * (isCont ? 1 : mult);
      const txt = v === Infinity ? '∞' : (vv >= 1000 ? (vv / 1000).toFixed(1) + 'k' : String(vv));
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#a9bccd" stroke-width="${withText ? 1.3 : 0.9}" stroke-linecap="round"/>` +
        (withText ? `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="7" fill="#6d7f93" text-anchor="middle" font-family="Consolas,monospace">${txt}</text>` : '');
    };
    const isVIMode = !isHfe && !isCont && !isOhm;
    const fuseDead = isVIMode && o && o.fuse;
    const readTxt = fuseDead ? '保险断' : isHfe
      ? (!o || !o.tubeId ? '—' : (o.wired || o.polErr ? '0' : String(o.beta)))
      : isCont
      ? (!o || !o.connected ? '—' : (o.read == null ? 'OL' : (o.read >= 1000 ? (o.read / 1000).toFixed(1) + 'k' : o.read.toFixed(1))))
      : isOhm
      ? (!o || !o.connected ? '—' : (o.read == null ? '∞' : (o.read >= 1000 ? (o.read / 1000).toFixed(2) + 'k' : o.read.toFixed(1))))
      : (o ? ((o.val < 0 ? '-' : '') + (Math.abs(o.val) >= 1 ? Math.abs(o.val).toFixed(2) : Math.abs(o.val).toFixed(3))) : '—');
    const unit = fuseDead ? '' : isHfe ? '' : isCont ? (o && o.read != null ? ' Ω' : '') : isOhm ? (o && o.read != null ? ' Ω' : '') : (mode === 'dcv' ? ' V' : mode === 'acv' ? ' V' : ' A');
    const dialTxt = isHfe ? 'hFE' : isCont ? '·)))' : isOhm ? 'Ω' : (mode === 'dcv' ? 'V' : mode === 'acv' ? 'V~' : 'A');
    const dialCol = isHfe ? '#7a4bd0' : isCont ? '#63dfa1' : isOhm ? '#2b3a55' : (mode === 'dcv' ? '#a3620c' : mode === 'acv' ? '#c0392b' : '#1f4e9c');
    const tag = isHfe ? 'hFE · ' + (p.props.hfePol || 'npn').toUpperCase() : isCont ? '通断' : isOhm ? '×' + mult : (mode === 'dcv' ? 'DC ' + (p.props.dcv || 10) + 'V' : mode === 'acv' ? 'AC ' + (p.props.acv || 10) + 'V' : 'DC ' + (p.props.dca || 0.6) + 'A');
    const jackBad = !isHfe && o && o.jackErr && !(o.fuse);
    const stateTxt0 = isHfe ? (!o || !o.tubeId ? '插座空' : o.wired ? '管子仍在电路中' : o.polErr ? '极性开关不对' : '读 β')
      : isCont ? (beep ? '导通 · 蜂鸣' : (o && o.connected ? '断路' : '未接通'))
      : isOhm ? (zeroed ? '已调零' : '未调零') : (over ? '超量程' : (mode === 'acv' ? '并联测交流有效值' : mode === 'dcv' ? '并联测电压' : '串联测电流'));
    const stateTxt = fuseDead ? '保险丝已烧断'
      : jackBad ? (o.jackErr === 'va' ? '插孔错接·近似短路' : '插孔错接·不通电')
      : (o && o.neg) ? '表笔接反·指针反偏' : stateTxt0;
    const stateCol = (fuseDead || jackBad) ? '#ff6f63' : (o && o.neg) ? '#ff8b83'
      : isHfe ? (!o || !o.tubeId || o.wired || o.polErr ? '#ffc46b' : '#a98bf0')
      : isCont ? (beep ? '#63dfa1' : (o && o.connected ? '#ffc46b' : '#7fb2ff'))
      : isOhm ? (zeroed ? '#63dfa1' : '#ffc46b') : (over ? '#ff8b83' : '#7fb2ff');
    inner = `
      <rect x="4" y="4" width="${w - 8}" height="${h - 20}" rx="8" fill="#2a2f36" stroke="#5c6b7a" stroke-width="1.6"/>
      <circle cx="${CX}" cy="${CY}" r="${R}" fill="${bad ? '#3a2222' : '#f6faff'}" stroke="${bad ? '#c9584f' : '#9db0c4'}" stroke-width="1.7"/>
      <path d="M${CX - R + 7},${CY + 5} A${R - 7},${R - 7} 0 0 1 ${CX + R - 7},${CY + 5}" fill="none" stroke="#dbe6f1" stroke-width="2"/>
      ${isOhm ? OHM_SCALE.map(mark).join('') : Array.from({ length: 7 }, (_, i) => linearMark(i)).join('')}
      <line x1="${CX}" y1="${CY}" x2="${(CX + Math.sin(ang) * (R - 4)).toFixed(1)}" y2="${(CY - Math.cos(ang) * (R - 4)).toFixed(1)}"
        stroke="${bad ? '#e2554d' : (isCont ? '#2ea86a' : isOhm ? '#c93a32' : '#1f4e9c')}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="${CX}" cy="${CY}" r="2.3" fill="${bad ? '#e2554d' : '#c93a32'}"/>
      <text x="${CX}" y="${CY + 17}" font-size="9" font-weight="700" fill="${dialCol}" text-anchor="middle">${dialTxt}</text>
      <text x="${w - 12}" y="18" font-size="9.5" font-weight="700" fill="${isCont ? '#63dfa1' : isOhm ? (zeroed ? '#63dfa1' : '#ffc46b') : '#7fb2ff'}" text-anchor="end" font-family="Consolas,monospace">${tag}</text>
      <text x="12" y="18" font-size="8" fill="${o && !o.mechOk ? '#ffc46b' : '#6b7c8f'}" font-family="Consolas,monospace">${o && !o.mechOk ? '零位未校' : '零位 0'}</text>
      <text x="${w - 12}" y="${h - 26}" font-size="12" font-weight="700" fill="${bad ? '#ff8b83' : '#e8f1fb'}" text-anchor="end" font-family="Consolas,monospace">${readTxt}${unit}</text>
      <text x="12" y="${h - 26}" font-size="8.5" fill="${stateCol}" font-family="Consolas,monospace">${stateTxt}</text>
      ${live ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="#ff8b83" text-anchor="middle">被测电阻带电！</text>` : ''}
      ${!live && isCont && o && o.connected ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="${beep ? '#63dfa1' : '#ffc46b'}" text-anchor="middle">${beep ? '((•)) 蜂鸣 · 导通' : 'OL · 断路'}</text>` : ''}
      ${!isOhm && !isCont && !isHfe && o && o.miswire && !o.jackErr ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="#ff8b83" text-anchor="middle">${o.miswire === 'series' ? '电压挡不能串联！' : o.miswire === 'parallel' ? '电流挡并联会短路！' : '表笔被短接'}</text>` : ''}
      ${jackBad ? `<text x="${w / 2}" y="${h - 9}" font-size="8" font-weight="700" fill="#ff6f63" text-anchor="middle">${o.jackErr === 'va' ? '红笔该插 VΩ 孔！' : '红笔该插 A 孔！'}</text>` : ''}
      ${isHfe && o && o.wired ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="#ff8b83" text-anchor="middle">先把三极管从电路上拆下来</text>` : ''}
      ${isHfe && o && o.polErr ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="#ff8b83" text-anchor="middle">插座极性开关与管型不符</text>` : ''}
      ${isHfe && o && o.beta != null && !o.wired && !o.polErr ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="#a98bf0" text-anchor="middle">Ib=10 µA · Ic=${(o.ic || 0).toFixed(2)} mA</text>` : ''}
      <line x1="${CX - 30}" y1="${h - 20}" x2="-5" y2="100" stroke="#c0392b" stroke-width="2.2"/>
      <line x1="${CX + 30}" y1="${h - 20}" x2="${w + 5}" y2="100" stroke="#2c3e50" stroke-width="2.2"/>
      ${isHfe ? '' : `<circle cx="14" cy="108" r="3.6" fill="${jr === 'v' ? '#c0392b' : '#3a4451'}" stroke="#8d9cae" stroke-width="1.1"/>
      <circle cx="138" cy="108" r="3.6" fill="${jr === 'a' ? '#c0392b' : '#3a4451'}" stroke="#8d9cae" stroke-width="1.1"/>
      <text x="14" y="120" font-size="7" fill="${jr === 'v' ? '#ff9d8f' : '#7d8d9f'}" text-anchor="middle" font-family="Consolas,monospace">VΩ</text>
      <text x="138" y="120" font-size="7" fill="${jr === 'a' ? '#ff9d8f' : '#7d8d9f'}" text-anchor="middle" font-family="Consolas,monospace">A</text>`}`;
  }
  return `<g class="part-g ${P.sel === p.id ? 'sel' : ''}${P.selMulti && P.selMulti.includes(p.id) ? ' multi' : ''}" data-id="${p.id}" data-type="${p.type}" transform="${partTf(p)}">
    <rect class="pbox" x="0" y="0" width="${w}" height="${h}" rx="10" fill="#ffffff" stroke="#9db0c4" stroke-width="1.8"/>
    ${inner}
    ${d.terms.map((t, i) => `<circle class="term ${P.pending && P.pending.id === p.id && P.pending.term === i ? 'pending' : ''}"
      data-part="${p.id}" data-term="${i}" cx="${t.x}" cy="${t.y}" r="6.4" fill="#ffffff" stroke="#5d738c" stroke-width="2.1"/>` +
      (t.range ? `<text x="${t.x + (t.x < 0 ? 9 : -9)}" y="${t.y + 4}" font-size="8.5" font-weight="700"
        fill="${p.props.range === t.range ? '#e0a33a' : '#8d9cae'}" text-anchor="${t.x < 0 ? 'start' : 'end'}"
        font-family="Consolas,monospace">${t.range}${p.type === 'ammeter' ? 'A' : 'V'}</text>` : '')).join('')}
  </g>`;
}

/* ---------- 绘制：电路图（符号） ---------- */
function drawSymPart(p) {
  const d = PARTS[p.type], w = d.w, h = d.h;
  const br = (P.res && P.res.branch[p.id]) || { I: 0, U: 0, P: 0 };
  const cx = w / 2, cy = d.terms[0].y, S = '#d7e2ef';
  let inner = '';
  if (p.type === 'battery' || p.type === 'battery2') {
    inner = `
      <line x1="${cx - 18}" y1="${cy - 14}" x2="${cx - 18}" y2="${cy + 14}" stroke="${S}" stroke-width="2.6"/>
      <line x1="${cx - 8}" y1="${cy - 7}" x2="${cx - 8}" y2="${cy + 7}" stroke="${S}" stroke-width="2.6"/>
      <line x1="${cx + 2}" y1="${cy - 14}" x2="${cx + 2}" y2="${cy + 14}" stroke="${S}" stroke-width="2.6"/>
      <line x1="${cx + 12}" y1="${cy - 7}" x2="${cx + 12}" y2="${cy + 7}" stroke="${S}" stroke-width="2.6"/>
      <text x="${cx}" y="${cy - 20}" font-size="11" fill="#9dc2ff" text-anchor="middle" font-family="Consolas,monospace">${p.props.voltage}V</text>`;
  } else if (p.type === 'acsource') {
    inner = `
      <circle cx="${cx}" cy="${cy}" r="16" fill="none" stroke="${S}" stroke-width="2.2"/>
      <path d="M${cx - 10},${cy} q2.5,-7 5,0 t5,0 t5,0 t5,0" fill="none" stroke="${S}" stroke-width="1.8" stroke-linecap="round"/>
      <text x="${cx}" y="${cy - 21}" font-size="10" fill="#ff9d8f" text-anchor="middle" font-family="Consolas,monospace">${p.props.rms}V~</text>`;
  } else if (p.type === 'spdt') {
    /* 符号图：公共端在下方中央，朝选中的静触点合上 */
    const pos = p.props.pos || 0;
    const bx = w / 2, by = h - 6, ly = 12;
    const l = 8, r = w - 8;
    inner = `
      <line x1="${l}" y1="0" x2="${l}" y2="${ly}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${r}" y1="0" x2="${r}" y2="${ly}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${bx}" y1="${by}" x2="${bx}" y2="${by + 6}" stroke="${S}" stroke-width="2.2"/>
      <circle cx="${l}" cy="${ly}" r="3" fill="${S}"/><circle cx="${r}" cy="${ly}" r="3" fill="${S}"/>
      <circle cx="${bx}" cy="${by}" r="3" fill="${S}"/>
      <line x1="${bx}" y1="${by}" x2="${pos ? r : l}" y2="${ly + 3}" stroke="#63dfa1" stroke-width="2.4" stroke-linecap="round"/>
      <text x="${bx}" y="${by + 16}" font-size="9" fill="#93a0b0" text-anchor="middle">${pos ? '2' : '1'}</text>`;
  } else if (p.type === 'switch') {
    const closed = !!p.props.closed;
    inner = `
      <line x1="${cx - 30}" y1="${cy}" x2="${cx - 20}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${cx + 20}" y1="${cy}" x2="${cx + 30}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <circle cx="${cx - 20}" cy="${cy}" r="3.2" fill="${S}"/><circle cx="${cx + 20}" cy="${cy}" r="3.2" fill="${S}"/>
      <line x1="${cx - 20}" y1="${cy}" x2="${closed ? cx + 20 : cx - 6}" y2="${closed ? cy : cy - 17}"
        stroke="${closed ? '#63dfa1' : '#ffb27a'}" stroke-width="2.4" stroke-linecap="round"/>`;
  } else if (isBulbType(p.type)) {
    const b = clamp(br.P / BULB_P_RATED, 0, 1.35);
    inner = `
      ${b > 0.03 ? `<circle cx="${cx}" cy="${cy}" r="20" fill="#ffd45e" opacity="${(0.1 + b * 0.35).toFixed(2)}"/>` : ''}
      <circle cx="${cx}" cy="${cy}" r="13" fill="none" stroke="${b > 0.03 ? '#ffd166' : S}" stroke-width="2.2"/>
      <line x1="${cx - 9}" y1="${cy - 9}" x2="${cx + 9}" y2="${cy + 9}" stroke="${b > 0.03 ? '#ffd166' : S}" stroke-width="2"/>
      <line x1="${cx + 9}" y1="${cy - 9}" x2="${cx - 9}" y2="${cy + 9}" stroke="${b > 0.03 ? '#ffd166' : S}" stroke-width="2"/>
      <text x="${cx}" y="${cy + 30}" font-size="10" fill="#93a0b0" text-anchor="middle" font-family="Consolas,monospace">${Math.round(b * 100)}%</text>`;
  } else if (p.type === 'resistor') {
    inner = `
      <line x1="0" y1="${cy}" x2="16" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <rect x="16" y="${cy - 11}" width="${w - 32}" height="22" fill="rgba(255,255,255,.05)" stroke="${S}" stroke-width="2.2"/>
      <line x1="${w - 16}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <text x="${cx}" y="${cy - 17}" font-size="10" fill="#9dc2ff" text-anchor="middle" font-family="Consolas,monospace">${p.props.r}Ω</text>`;
  } else if (p.type === 'rheostat') {
    const kx = 18 + (w - 36) * p.props.ratio;
    inner = `
      <line x1="0" y1="${cy}" x2="14" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <rect x="14" y="${cy - 11}" width="${w - 28}" height="22" fill="rgba(255,255,255,.05)" stroke="${S}" stroke-width="2.2"/>
      <line x1="${w - 14}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${kx}" y1="${cy - 24}" x2="${kx}" y2="${cy - 11}" stroke="#3f8cff" stroke-width="2.2"/>
      <polygon points="${kx},${cy - 3} ${kx - 5},${cy - 12} ${kx + 5},${cy - 12}" fill="#3f8cff"/>
      <text x="${cx}" y="${cy + 27}" font-size="10" fill="#93a0b0" text-anchor="middle" font-family="Consolas,monospace">${(p.props.rmax * p.props.ratio).toFixed(1)}Ω</text>`;
  } else if (p.type === 'electromagnet') {
    const I = Math.abs(br.I);
    const pw = clamp(I * (p.props.turns || 150) / 150, 0, 1.6);
    const lit = pw > 0.05;
    inner = `
      <line x1="0" y1="${cy}" x2="16" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${w - 16}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <rect x="16" y="${cy - 13}" width="${w - 32}" height="26" fill="rgba(255,255,255,.03)" stroke="${lit ? '#63dfa1' : S}" stroke-width="2.2"/>
      ${Array.from({ length: 5 }, (_, i) => `<path d="M${20 + i * 14},${cy - 13} a7,13 0 0 0 0,26" fill="none" stroke="${lit ? '#63dfa1' : S}" stroke-width="1.8" opacity="${lit ? 1 : .7}"/>`).join('')}
      <text x="${cx}" y="${cy + 32}" font-size="10" fill="${lit ? '#63dfa1' : '#93a0b0'}" text-anchor="middle" font-family="Consolas,monospace">${p.props.turns}匝 · ${Math.round(pw * 100)}%</text>`;
  } else if (p.type === 'motor') {
    const I = Math.abs(br.I);
    const on = I > 0.02;
    const spd = clamp(I / 0.35, 0, 1.6);
    inner = `
      <line x1="0" y1="${cy}" x2="${cx - 17}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${cx + 17}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <circle cx="${cx}" cy="${cy}" r="17" fill="rgba(20,24,29,.9)" stroke="${on ? '#63dfa1' : S}" stroke-width="2.2"/>
      <text x="${cx}" y="${cy + 5}" font-size="13" font-weight="700" fill="${on ? '#9fe3bd' : '#9dc2ff'}" text-anchor="middle" font-family="Consolas,monospace">M</text>
      <text x="${cx}" y="${cy + 32}" font-size="10" fill="${on ? '#63dfa1' : '#93a0b0'}" text-anchor="middle" font-family="Consolas,monospace">${on ? Math.round(spd * 100) + '%' : '停'}</text>`;
  } else if (p.type === 'transistor') {
    const pnp = !!p.props.pnp;
    const bx = 18, byy = 39;
    const o0 = P.res && P.res.ohm;
    const inSocket = o0 && o0.mode === 'hfe' && o0.tubeId === p.id;
    inner = `
      <circle cx="${bx}" cy="${byy}" r="15" fill="none" stroke="${inSocket ? '#a98bf0' : S}" stroke-width="1.8"/>
      <line x1="0" y1="${byy}" x2="${bx - 15}" y2="${byy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${bx - 4}" y1="${byy - 8}" x2="${bx - 4}" y2="${byy + 8}" stroke="${S}" stroke-width="2.4"/>
      <line x1="${bx - 4}" y1="${byy - 5}" x2="${bx + 6}" y2="${byy - 13}" stroke="${S}" stroke-width="2"/>
      <line x1="${bx - 4}" y1="${byy + 5}" x2="${bx + 6}" y2="${byy + 13}" stroke="${S}" stroke-width="2"/>
      ${pnp ? `<path d="M${bx + 4},${byy - 4} l6,-6 l2,6 z" fill="${S}"/>` : `<path d="M${bx + 2},${byy + 6} l6,6 l-2,-6 z" fill="${S}"/>`}
      <line x1="${bx + 8}" y1="${byy - 14}" x2="${w}" y2="16" stroke="${S}" stroke-width="2"/>
      <line x1="${bx + 8}" y1="${byy + 14}" x2="${w}" y2="62" stroke="${S}" stroke-width="2"/>
      <text x="${cx}" y="${h - 4}" font-size="9" fill="${inSocket ? '#a98bf0' : '#93a0b0'}" text-anchor="middle" font-family="Consolas,monospace">${pnp ? 'PNP' : 'NPN'} β=${p.props.beta || 120}</text>`;
  } else if (p.type === 'ohmmeter') {
    const o = (P.res && P.res.ohm) || null;
    const bad = o && (o.live || o.invalid);
    const val = !o || !o.connected ? '—' : (o.read == null ? '∞' : o.read.toFixed(1));
    inner = `
      <line x1="0" y1="${cy}" x2="${cx - 19}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${cx + 19}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <circle cx="${cx}" cy="${cy}" r="19" fill="rgba(20,24,29,.9)" stroke="${bad ? '#e2554d' : S}" stroke-width="2.2"/>
      <text x="${cx}" y="${cy + 5}" font-size="14" font-weight="700" fill="${bad ? '#ff8b83' : '#ffc46b'}" text-anchor="middle" font-family="Consolas,monospace">Ω</text>
      <text x="${cx}" y="${cy + 34}" font-size="10" fill="${bad ? '#ff8b83' : '#93a0b0'}" text-anchor="middle" font-family="Consolas,monospace">×${p.props.mult || 1} · ${val}</text>`;
  } else {
    const isA = p.type === 'ammeter';
    const val = isA ? Math.abs(br.I) : br.U;
    const over = val > p.props.range;
    inner = `
      <line x1="0" y1="${cy}" x2="${cx - 15}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${cx + 15}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <circle cx="${cx}" cy="${cy}" r="15" fill="rgba(20,24,29,.9)" stroke="${over ? '#e2554d' : S}" stroke-width="2.2"/>
      <text x="${cx}" y="${cy + 5}" font-size="13" font-weight="700" fill="${isA ? '#7fb2ff' : '#ffc46b'}" text-anchor="middle" font-family="Consolas,monospace">${isA ? 'A' : 'V'}</text>
      <text x="${cx}" y="${cy + 30}" font-size="10" fill="${over ? '#ff8b83' : '#93a0b0'}" text-anchor="middle" font-family="Consolas,monospace">${over ? '超量程' : (isA ? fmtI(val) : val.toFixed(2))}</text>`;
  }
  return `<g class="part-g ${P.sel === p.id ? 'sel' : ''}${P.selMulti && P.selMulti.includes(p.id) ? ' multi' : ''}" data-id="${p.id}" data-type="${p.type}" transform="${partTf(p)}">
    <rect class="pbox" x="1" y="1" width="${w - 2}" height="${h - 2}" rx="6" fill="rgba(255,255,255,.02)"
      stroke="${P.sel === p.id ? '#3f8cff' : 'rgba(255,255,255,.12)'}" stroke-width="1.2" stroke-dasharray="5 4"/>
    ${inner}
    ${d.terms.map((t, i) => `<circle class="term ${P.pending && P.pending.id === p.id && P.pending.term === i ? 'pending' : ''}"
      data-part="${p.id}" data-term="${i}" cx="${t.x}" cy="${t.y}" r="6" fill="#1c2128" stroke="#8fa6bd" stroke-width="2"/>` +
      (t.range ? `<text x="${t.x + (t.x < 0 ? 9 : -9)}" y="${t.y + 4}" font-size="8.5" font-weight="700"
        fill="${p.props.range === t.range ? '#e0a33a' : '#7f8d9e'}" text-anchor="${t.x < 0 ? 'start' : 'end'}"
        font-family="Consolas,monospace">${t.range}${p.type === 'ammeter' ? 'A' : 'V'}</text>` : '')).join('')}
  </g>`;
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
/* =====================================================================
   画布内表格（NB 的"表格"控件）
   —— 表格是画布上的独立对象：可拖动、可增行增列、可隐藏列名、双击直接填数。
   它不属于电路（不参与 MNA），只做数据记录用。
   ===================================================================== */
const TB = { tables: [], sel: null, next: 1 };

function addTable(x = 150, y = 110) {
  const t = {
    id: TB.next++, x, y, cols: 3, rows: 4, head: true, rev: 0,
    names: ['物理量', '数值', '单位'],
    cells: Array.from({ length: 4 }, () => ['', '', ''])
  };
  TB.tables.push(t);
  TB.sel = t.id;
  return t;
}
const tbW = t => Math.max(190, t.cols * 88);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function tbInnerHTML(t) {
  let head = '';
  if (t.head) {
    head = `<thead><tr>${Array.from({ length: t.cols }, (_, c) =>
      `<th><input class="nbt-in nbt-h" data-hc="${c}" value="${esc(t.names[c] || '')}" placeholder="列名"></th>`).join('')}</tr></thead>`;
  }
  let body = '';
  for (let r = 0; r < t.rows; r++) {
    body += '<tr>' + Array.from({ length: t.cols }, (_, c) =>
      `<td><input class="nbt-in" data-r="${r}" data-c="${c}" value="${esc((t.cells[r] || [])[c] || '')}"></td>`).join('') + '</tr>';
  }
  return `${head}<tbody>${body}</tbody>`;
}

function buildTbEl(t) {
  const el = document.createElement('div');
  el.className = 'nbt';
  el.dataset.tid = t.id;
  el.style.width = tbW(t) + 'px';
  el.innerHTML = `
    <div class="nbt-head">
      <span class="nbt-ttl">表格 #${t.id}</span>
      <span class="nbt-btns">
        <button data-tb="row" title="加一行">＋行</button>
        <button data-tb="col" title="加一列">＋列</button>
        <button data-tb="head" title="显示 / 隐藏列名">列名</button>
        <button data-tb="rowdel" title="删掉最后一行">−行</button>
        <button data-tb="coldel" title="删掉最后一列">−列</button>
        <button data-tb="del" class="x" title="删除表格">✕</button>
      </span>
    </div>
    <div class="nbt-body"><table><tbody></tbody></table></div>`;
  el.querySelector('.nbt-body').innerHTML = `<table>${tbInnerHTML(t)}</table>`;
  el.dataset.rev = String(t.rev);

  /* 选中 / 删除 / 增删行列 */
  el.addEventListener('pointerdown', e => { TB.sel = t.id; syncTbLayer(); }, true);
  el.querySelector('.nbt-btns').addEventListener('click', e => {
    const b = e.target.closest('[data-tb]');
    if (!b) return;
    e.stopPropagation();
    const k = b.dataset.tb;
    if (k === 'row') {
      t.rows++; t.cells.push(Array.from({ length: t.cols }, () => ''));
    } else if (k === 'col') {
      t.cols++;
      if (t.names.length < t.cols) t.names.push('');
      t.cells.forEach(r => r.push(''));
      el.style.width = tbW(t) + 'px';
    } else if (k === 'head') {
      t.head = !t.head;
    } else if (k === 'rowdel') {
      if (t.rows > 1) { t.rows--; t.cells.pop(); }
    } else if (k === 'coldel') {
      if (t.cols > 1) {
        t.cols--; t.names.length = t.cols;
        t.cells.forEach(r => r.length = t.cols);
        el.style.width = tbW(t) + 'px';
      }
    } else if (k === 'del') {
      TB.tables = TB.tables.filter(x => x.id !== t.id);
      if (TB.sel === t.id) TB.sel = null;
      el.remove();
      return;
    }
    t.rev++;
    rebuildTbInner(el, t);
    syncTbLayer();
  });
  /* 单元格输入：直接写回数据，不重绘（保持焦点） */
  el.addEventListener('input', e => {
    const inp = e.target.closest('.nbt-in');
    if (!inp) return;
    if (inp.dataset.hc != null) t.names[+inp.dataset.hc] = inp.value;
    else {
      const r = +inp.dataset.r, c = +inp.dataset.c;
      t.cells[r] = t.cells[r] || [];
      t.cells[r][c] = inp.value;
    }
  });
  /* 拖表头移动表格 */
  const hd = el.querySelector('.nbt-head');
  hd.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const svg = document.getElementById('phy-svg');
    const m = svg && svg.getScreenCTM();
    const k = m ? m.a : 1;
    const sx = e.clientX, sy = e.clientY, ox = t.x, oy = t.y;
    hd.setPointerCapture(e.pointerId);
    const mv = ev => {
      t.x = clamp(ox + (ev.clientX - sx) / k, 0, 700 - 40);
      t.y = clamp(oy + (ev.clientY - sy) / k, 0, 560 - 40);
      syncTbLayer();
    };
    const up = () => { hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); };
    hd.addEventListener('pointermove', mv);
    hd.addEventListener('pointerup', up);
  });
  return el;
}

function rebuildTbInner(el, t) {
  el.querySelector('.nbt-body').innerHTML = `<table>${tbInnerHTML(t)}</table>`;
  el.dataset.rev = String(t.rev);
}

/* 把表格层对齐到 SVG 当前视图（世界坐标 → 屏幕像素），表格字号不随缩放变化 */
function syncTbLayer() {
  const layer = document.getElementById('phy-tblayer');
  const svg = document.getElementById('phy-svg');
  const stage = document.getElementById('phy-stage');
  if (!layer || !svg || !stage) return;
  const m = svg.getScreenCTM();
  if (!m) return;
  const r = stage.getBoundingClientRect();
  layer.querySelectorAll('.nbt').forEach(el => {
    if (!TB.tables.some(t => String(t.id) === el.dataset.tid)) el.remove();
  });
  TB.tables.forEach(t => {
    let el = layer.querySelector(`.nbt[data-tid="${t.id}"]`);
    if (!el) { el = buildTbEl(t); layer.appendChild(el); }
    if (el.dataset.rev !== String(t.rev)) rebuildTbInner(el, t);
    el.style.left = (m.a * t.x + m.e - r.left).toFixed(1) + 'px';
    el.style.top = (m.d * t.y + m.f - r.top).toFixed(1) + 'px';
    el.classList.toggle('sel', TB.sel === t.id);
  });
}

function renderPhy() {
  const svg = $('#phy-svg');
  const grid = P.mode === 'sym'
    ? `<defs><pattern id="phyGrid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0 H0 V26" fill="none" stroke="rgba(255,255,255,.055)" stroke-width="1"/></pattern></defs><rect width="700" height="560" fill="url(#phyGrid)"/>`
    : '';
  let wires = '';
  const labPts = [];
  const hopHits = [];
  /* 先把所有导线的形状链算一遍：跨线跳弧要知道别的线怎么走 */
  const wChains = P.wires.map(w => wireAnchors(w));
  P.wires.forEach((w, i) => {
    const abw = wireAB(w);
    if (!abw) return;
    const p1 = abw.a, p2 = abw.b;
    const hops = wireHopList(i, wChains);
    hops.forEach(h => { if (!hopHits.some(q => q.key === h.key)) hopHits.push({ key: h.key, x: h.x, y: h.y }); });
    const d = wirePathRich(w, p1, p2, hops);
    /* 读数标签放在这条线的实际路径中点（拐弯多的线也不会飘到别处去叠字） */
    const chL = wireChain(w, p1, p2);
    let acc = 0, total = 0;
    for (let k = 0; k < chL.length - 1; k++) total += Math.hypot(chL[k + 1].x - chL[k].x, chL[k + 1].y - chL[k].y);
    let mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    if (total > 0.5) {
      for (let k = 0; k < chL.length - 1; k++) {
        const segL = Math.hypot(chL[k + 1].x - chL[k].x, chL[k + 1].y - chL[k].y);
        if (acc + segL >= total / 2) {
          const f = segL ? (total / 2 - acc) / segL : 0;
          mid = { x: chL[k].x + (chL[k + 1].x - chL[k].x) * f, y: chL[k].y + (chL[k + 1].y - chL[k].y) * f };
          break;
        }
        acc += segL;
      }
    }
    mid = { x: mid.x, y: mid.y - 6 };
    /* 两根线的读数标签挤在一起就错开，别叠成一团 */
    let guard = 0;
    while (guard++ < 6 && labPts.some(q => Math.abs(q.x - mid.x) < 38 && Math.abs(q.y - mid.y) < 13)) mid = { x: mid.x + 4, y: mid.y - 14 };
    labPts.push(mid);
    const br = P.res && P.res.branch[+String(w.a).split(':')[0]];
    const I = br ? Math.abs(br.I) : 0;
    const flowing = P.showCurrent && I > 0.0008;
    /* 分支接头画一个小实心圆（T 接点），一眼看出这里是从线上引出的 */
    const dot = k => {
      if (!isJKey(k)) return '';
      const q = wireEndPos(k, w);
      return q ? `<circle class="wire-jn" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="3.6"/>` : '';
    };
    wires += `<g class="wire-g${P.selWire === i ? ' sel' : ''}${w.lock ? ' lock' : ''}" data-wire="${i}">
      <path class="wire-hit" d="${d}"/>
      <path class="wire" d="${d}"/>
      ${flowing ? `<path class="wire-flow" d="${d}" style="animation-duration:${clamp(0.9 - Math.min(I, 1) * 0.6, 0.22, 0.9).toFixed(2)}s"/>` : ''}
      ${dot(w.a)}${dot(w.b)}
      <text class="wire-read" x="${mid.x}" y="${mid.y}" opacity=".62"></text>
    </g>`;
  });
  /* 交叉处放一个看不见的圆热区：点一下就换成「另一条线鼓包跨过」 */
  const hopLayer = hopHits.length
    ? `<g class="hop-layer">${hopHits.map(h => `<circle class="hop-hit" data-hop="${h.key}" cx="${h.x}" cy="${h.y}" r="8"/>`).join('')}</g>`
    : '';
  /* 选中导线时画折点手柄：每段中点一个「＋」（点击插入折点），每个折点一个可拖圆柄 */
  let whandles = '';
  if (P.selWire != null && P.wires[P.selWire]) {
    const w0 = P.wires[P.selWire];
    const ab0 = wireAB(w0);
    if (ab0) {
      const c0 = wireChain(w0, ab0.a, ab0.b);
      whandles = '<g class="wh-layer">';
      for (let k = 0; k < c0.length - 1; k++) {
        const s = c0[k], e2 = c0[k + 1];
        whandles += `<g class="wh add" data-wi="${P.selWire}" data-seg="${k}" transform="translate(${((s.x + e2.x) / 2).toFixed(1)},${((s.y + e2.y) / 2).toFixed(1)})"><circle r="6"/><path d="M-3,0 H3 M0,-3 V3"/></g>`;
      }
      wirePtsAbs(w0, ab0.a, ab0.b).forEach((q, k) => {
        /* 选中的折点画大一号并加 psel 高亮：属性卡里就能只改它自己的圆角 */
        whandles += `<g class="wh mv${P.selPt === k ? ' psel' : ''}" data-wi="${P.selWire}" data-pt="${k}" data-cr="${wireCornerAt(w0, k)}" transform="translate(${q.x.toFixed(1)},${q.y.toFixed(1)})"><circle r="${P.selPt === k ? 8 : 6}"/></g>`;
      });
      whandles += '</g>';
    }
  }
  svg.innerHTML = grid + `<g class="gbox-layer">${P.groups.slice().sort((a, b) => groupLevel(b) - groupLevel(a)).map(g => {
    const b = groupBounds(g);
    if (!b) return '';
    const pad = groupPad(g), kids = groupChildren(g).length, all = groupAllParts(g);
    const mine = groupDesc(g).map(x => x.id);
    const on = (P.sel && P.parts.some(p => p.id === P.sel && mine.indexOf(p.gid) >= 0)) || (P.selMulti || []).some(id => { const q = P.parts.find(x => x.id === id); return q && mine.indexOf(q.gid) >= 0; });
    /* 越外层的组框留白越大；若框顶到画布上沿，标题就改放到框内顶部，避免几条标题叠在一起 */
    const top = b.y - pad;
    const tx = Math.max(6, b.x - pad), ty = top >= 24 ? top - 6 : top + 14;
    return `<g class="gbox${on ? ' sel' : ''}" data-gbox="${g.id}" data-lv="${groupDepth(g)}">
      <rect x="${(b.x - pad).toFixed(1)}" y="${top.toFixed(1)}" width="${(b.w + pad * 2).toFixed(1)}" height="${(b.h + pad * 2).toFixed(1)}" rx="14"/>
      ${groupParts(g).map(p => {
        const d = PARTS[p.type];
        return `<rect class="gm" x="${(p.x - 5).toFixed(1)}" y="${(p.y - 5).toFixed(1)}" width="${(d.w + 10).toFixed(1)}" height="${(d.h + 10).toFixed(1)}" rx="12"/>`;
      }).join('')}
      <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}">${esc(g.name)} · ${all.length} 件${kids ? ' / ' + kids + ' 组' : ''}</text></g>`;
  }).join('')}</g><g>${wires}</g>${hopLayer}<g>${P.parts.map(drawPart).join('')}</g>` + whandles + ctlSVG(P.parts, CTL_SZ_CORE) + measSVG();
  /* 通断挡导通时出声（渲染层每帧同步，断开立即静音） */
  syncBeep(!!(P.res && P.res.ohm && P.res.ohm.mode === 'cont' && P.res.ohm.beep));
  Array.from(svg.querySelectorAll('.wire-g')).forEach(g => {
    const i = +g.dataset.wire, w = P.wires[i];
    if (!w || !P.res) return;
    const t = g.querySelector('.wire-read');
    const pid = +w.a.split(':')[0], tidx = +w.a.split(':')[1];
    let I = wireCurrentOf(w);
    if (I != null) {
      const pa = P.parts.find(x => x.id === pid);
      /* 双掷开关：只有公共端与当前接通的那一掷有电流，悬空掷为 0 */
      if (pa && pa.type === 'spdt') {
        const sel = pa.props.pos ? 2 : 0;
        if (tidx !== 1 && tidx !== sel) I = 0;
      }
      t.textContent = I > 0.0005 ? fmtI(I) + 'A' : '';
    } else t.textContent = '';
  });
  renderMeters();
  unmirrorText(svg);
  syncTbLayer();
}

/* 镜像器材时，器材里的文字（电压值、闭合状态、接线柱编号）会被一起翻转，
   这里把它们绕自身锚点再翻回来，保证读数仍然正着看 */
function unmirrorText(root) {
  Array.prototype.forEach.call(root.querySelectorAll('.part-g'), g => {
    const p = P.parts.find(x => x.id === +g.dataset.id);
    if (!p || !p.mirror) return;
    Array.prototype.forEach.call(g.querySelectorAll('text'), t => {
      const x = +(t.getAttribute('x') || 0);
      t.setAttribute('transform', `translate(${(x * 2).toFixed(2)},0) scale(-1,1)`);
    });
  });
}

/* ---------- 器材分组：同组元件一起拖动 / 旋转 / 镜像 / 复制（支持多级嵌套） ---------- */
const groupOf = p => (p && p.gid ? (P.groups.find(g => g.id === p.gid) || null) : null);
/* 直接挂在本组名下的元件（不含子组的元件） */
const groupParts = g => (g ? P.parts.filter(p => p.gid === g.id) : []);
/* 子组：parent 指向本组的组 */
const groupChildren = g => (g ? P.groups.filter(x => (x.parent || 0) === g.id) : []);
const groupParentOf = g => (g && g.parent ? (P.groups.find(x => x.id === g.parent) || null) : null);
/* 本组 + 全部子孙组（深度优先，防环） */
const groupDesc = g => {
  const out = [];
  const walk = x => { if (!x || out.some(y => y.id === x.id)) return; out.push(x); groupChildren(x).forEach(walk); };
  walk(g);
  return out;
};
/* 本组元件 + 所有子孙组的元件：整组旋转 / 镜像 / 复制 / 删除都按这个集合 */
const groupAllParts = g => (g ? P.parts.filter(p => groupDesc(g).some(x => x.id === p.gid)) : []);
/* 从最外层数的层级：顶层组 = 1，套一层 = 2 */
const groupDepth = g => { let d = 1, cur = g, guard = 0; while (cur && cur.parent && guard++ < 12) { cur = P.groups.find(x => x.id === cur.parent); d++; } return d; };
/* 向下还有几层：叶子组 = 1（决定组框留白，外层框自然包住内层框） */
const groupLevel = g => {
  const kids = groupChildren(g);
  if (!kids.length) return 1;
  return 1 + Math.max.apply(null, kids.map(groupLevel));
};
const groupPath = g => { const ns = []; let cur = g, guard = 0; while (cur && guard++ < 12) { ns.unshift(cur.name); cur = groupParentOf(cur); } return ns.join(' / '); };
const groupPad = g => 8 + (groupLevel(g) - 1) * 15;
function groupBounds(g) {
  const ps = groupAllParts(g);
  if (!ps.length) return null;
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  ps.forEach(p => {
    const d = PARTS[p.type];
    x1 = Math.min(x1, p.x - 2); y1 = Math.min(y1, p.y - 2);
    x2 = Math.max(x2, p.x + d.w + 2); y2 = Math.max(y2, p.y + d.h + 2);
  });
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
function groupNew() {
  const g = { id: P.gid++, name: '组' + (P.groups.length + 1), parent: 0 };
  P.groups.push(g);
  return g;
}
/* 成员不足的分组自动解散：自己的元件 + 子组 合计 < 2 才算空壳。
   被解散时成员退回未分组、子组升级到它的上一层（不连坐子组）。 */
function groupPrune() {
  let changed = true, guard = 0;
  while (changed && guard++ < 20) {
    changed = false;
    P.groups.slice().forEach(g => {
      const own = P.parts.filter(p => p.gid === g.id);
      const kids = P.groups.filter(x => (x.parent || 0) === g.id);
      if (own.length + kids.length >= 2) return;
      own.forEach(p => { p.gid = 0; });
      kids.forEach(k => { k.parent = g.parent || 0; });
      P.groups = P.groups.filter(x => x.id !== g.id);
      changed = true;
    });
  }
  /* 父组已不存在的悬空子组，升级为顶层组 */
  P.groups.forEach(g => { if (g.parent && !P.groups.some(x => x.id === g.parent)) g.parent = 0; });
  P.groups = P.groups.filter(g => P.parts.some(p => p.gid === g.id) || P.groups.some(x => (x.parent || 0) === g.id));
}
const groupJoin = (g, p) => { p.gid = g.id; };
/* 解散组：整棵子树都解掉（子孙组一起消失），元件本身全部保留 */
function groupDisband(g) {
  if (!g) return;
  const all = groupDesc(g);
  const ids = all.map(x => x.id);
  P.parts.forEach(p => { if (ids.indexOf(p.gid) >= 0) p.gid = 0; });
  P.groups = P.groups.filter(x => ids.indexOf(x.id) < 0);
}
function groupLeave(p) { p.gid = 0; groupPrune(); }
/* 整组并入另一组：src 的成员改挂到 dst 名下，src 组消失（合并成一层，不做嵌套）。返回并入的元件数。 */
function groupMerge(src, dst) {
  if (!src || !dst || src.id === dst.id) return 0;
  const ps = groupParts(src);
  ps.forEach(p => { p.gid = dst.id; });
  /* src 若有子组，子组跟着升级到 dst 下面，避免悬空 */
  P.groups.forEach(x => { if ((x.parent || 0) === src.id) x.parent = dst.id; });
  P.groups = P.groups.filter(x => x.id !== src.id);
  return ps.length;
}
/* 把 src 整组套进 dst（真正的多级嵌套，src 变成 dst 的子组）。
   返回并入的元件数；dst 在 src 子树里（会成环）时返回 -1。 */
function groupNest(src, dst) {
  if (!src || !dst || src.id === dst.id) return 0;
  if (groupDesc(src).some(x => x.id === dst.id)) return -1;
  if ((src.parent || 0) === dst.id) return 0;
  src.parent = dst.id;
  return groupAllParts(src).length;
}
/* 把组从父组里提出来，变成顶层组 */
function groupUnnest(g) {
  if (!g || !g.parent) return false;
  g.parent = 0;
  groupPrune();
  return true;
}
/* 整组绕包围盒中心转 90°：每个成员中心跟着转，自身也转 90°（含子组元件） */
function groupRotate(g) {
  const b = groupBounds(g);
  if (!b) return;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  groupAllParts(g).forEach(p => {
    const d = PARTS[p.type];
    const px = p.x + d.w / 2, py = p.y + d.h / 2;
    const rx = cx + (py - cy), ry = cy - (px - cx);
    p.x = Math.round(rx - d.w / 2);
    p.y = Math.round(ry - d.h / 2);
    p.rot = (partRot(p) + 90) % 360;
  });
}
/* 整组左右镜像：成员中心绕组的竖直中线翻过去，成员自身也翻转 */
function groupMirror(g) {
  const b = groupBounds(g);
  if (!b) return;
  const cx = b.x + b.w / 2;
  groupAllParts(g).forEach(p => {
    const d = PARTS[p.type];
    const px = p.x + d.w / 2;
    p.x = Math.round(cx - (px - cx) - d.w / 2);
    p.mirror = p.mirror ? 0 : 1;
  });
}
/* 整组缩放：成员各自绕自身中心缩放，间距不变（避免互相挤压） */
function groupScale(g, delta) {
  groupAllParts(g).forEach(p => {
    p.scale = +clamp(partScale(p) + delta, 0.6, 1.8).toFixed(2);
  });
}
/* 组重命名：去空白、限长 10 字，重名时自动加序号 */
function groupRename(g, name) {
  if (!g) return null;
  const nm = String(name == null ? '' : name).trim().slice(0, 10);
  g.name = nm || g.name;
  return g.name;
}
/* 把一组器材（任意来源，可跨多个已有组）合成一个新组：成员先从旧组退出 */
function groupFromParts(list) {
  const ps = (list || []).filter(Boolean);
  if (ps.length < 2) return null;
  const g = groupNew();
  ps.forEach(p => {
    /* 原组还剩 ≥2 人时保留，否则由 groupPrune 收拾 */
    p.gid = g.id;
  });
  groupPrune();
  return P.groups.find(x => x.id === g.id) || g;
}

/* ---------- 多选（框选）与批量操作 ---------- */
/* 器材包围盒（含缩放，按未旋转的尺寸近似，够框选用） */
function partBox(p) {
  const d = PARTS[p.type];
  const s = partScale(p);
  const w = d.w * s, h = d.h * s;
  const cx = p.x + d.w / 2, cy = p.y + d.h / 2;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}
/* 框选：返回所有与框相交的器材（框坐标已在世界坐标系） */
function partsInBox(x1, y1, x2, y2) {
  const a = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
  return P.parts.filter(p => {
    const b = partBox(p);
    return !(b.x > a.x + a.w || b.x + b.w < a.x || b.y > a.y + a.h || b.y + b.h < a.y);
  });
}
function selList() {
  const ids = P.selMulti || [];
  return P.parts.filter(p => ids.includes(p.id));
}
function selBox(list) {
  const ps = (list && list.length ? list : selList()).filter(Boolean);
  if (!ps.length) return null;
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  ps.forEach(p => {
    const b = partBox(p);
    x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y);
    x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h);
  });
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
/* 批量绕包围盒中心旋转 90° */
function selRotate(list) {
  const ps = list && list.length ? list : selList();
  const b = selBox(ps);
  if (!b) return 0;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  ps.forEach(p => {
    const d = PARTS[p.type];
    const px = p.x + d.w / 2, py = p.y + d.h / 2;
    const rx = cx + (py - cy), ry = cy - (px - cx);
    p.x = Math.round(rx - d.w / 2);
    p.y = Math.round(ry - d.h / 2);
    p.rot = (partRot(p) + 90) % 360;
  });
  return ps.length;
}
/* 批量绕包围盒竖直中线左右镜像 */
function selMirror(list) {
  const ps = list && list.length ? list : selList();
  const b = selBox(ps);
  if (!b) return 0;
  const cx = b.x + b.w / 2;
  ps.forEach(p => {
    const d = PARTS[p.type];
    const px = p.x + d.w / 2;
    p.x = Math.round(cx - (px - cx) - d.w / 2);
    p.mirror = p.mirror ? 0 : 1;
  });
  return ps.length;
}
/* 批量删除：同时清掉两端都落在被删器材上的导线 */
function selDelete(list) {
  const ids = (list && list.length ? list : selList()).map(p => p.id);
  if (!ids.length) return 0;
  const before = P.parts.length;
  P.parts = P.parts.filter(p => !ids.includes(p.id));
  const deadW = [];
  P.wires.forEach((w, i) => {
    const a = +String(w.a).split(':')[0], b = +String(w.b).split(':')[0];
    if (ids.includes(a) || ids.includes(b)) deadW.push(i);
  });
  deadW.sort((x, y) => y - x).forEach(i => wireDrop(i));
  if (ids.includes(P.sel)) P.sel = null;
  P.selMulti = (P.selMulti || []).filter(id => !ids.includes(id));
  groupPrune();
  return before - P.parts.length;
}

/* =====================================================================
   测量工具：测距（两点）/ 测角（三点，顶点在中间那点）
   坐标是画布单位（像素），不是真实器材尺寸——NB 的 3D 器材有实际尺寸，
   这里的器材是示意图形，所以读数如实标注为"画布单位"。
   取点会自动吸附到最近接线柱（16 px 内），否则吸附 10 px 网格。
   ===================================================================== */
const MEAS = { mode: null, items: [], next: 1, pending: [] };
function measSnap(x, y) {
  let best = null, bd = 16 * 16;
  P.parts.forEach(p => {
    PARTS[p.type].terms.forEach((t, i) => {
      const q = termPos(p, i);
      const d = (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y);
      if (d < bd) { bd = d; best = { x: q.x, y: q.y, snap: 'term' }; }
    });
  });
  if (best) return best;
  return { x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10, snap: 'grid' };
}
function measNeed() { return MEAS.mode === 'angle' ? 3 : 2; }
/* 落一个测量点，点够数就生成一条测量记录，返回 {need, done} */
function measPush(pt) {
  if (!MEAS.mode) return { need: 0, done: false };
  MEAS.pending.push(pt);
  if (MEAS.pending.length < measNeed()) return { need: measNeed() - MEAS.pending.length, done: false };
  const pts = MEAS.pending.slice();
  MEAS.pending = [];
  MEAS.items.push({ id: MEAS.next++, kind: MEAS.mode, pts });
  return { need: 0, done: true, item: MEAS.items[MEAS.items.length - 1] };
}
function measValue(m) {
  if (m.kind === 'dist') {
    const [a, b] = m.pts;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return { text: `${d.toFixed(1)} 单位`, main: d };
  }
  const [a, b, c] = m.pts;   /* b 是顶点 */
  const v1 = { x: a.x - b.x, y: a.y - b.y }, v2 = { x: c.x - b.x, y: c.y - b.y };
  const l1 = Math.hypot(v1.x, v1.y) || 1, l2 = Math.hypot(v2.x, v2.y) || 1;
  let cos = (v1.x * v2.x + v1.y * v2.y) / (l1 * l2);
  cos = Math.max(-1, Math.min(1, cos));
  const deg = Math.acos(cos) * 180 / Math.PI;
  return { text: `${deg.toFixed(1)}°`, main: deg, l1, l2 };
}
function measSVG() {
  if (!MEAS.items.length && !MEAS.pending.length) return '';
  let s = '<g class="meas-layer">';
  MEAS.items.forEach((m, i) => {
    const v = measValue(m);
    if (m.kind === 'dist') {
      const [a, b] = m.pts;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      s += `<g class="meas-g" data-meas="${i}">
        <line class="meas-line" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>
        <circle class="meas-dot" cx="${a.x}" cy="${a.y}" r="3.4"/><circle class="meas-dot" cx="${b.x}" cy="${b.y}" r="3.4"/>
        <text class="meas-lab" x="${mx}" y="${my - 11}" text-anchor="middle">${v.text}</text>
        <g class="meas-del" data-mdel="${i}" transform="translate(${mx},${my + 12})">
          <circle r="6.5"/><text y="3.2" text-anchor="middle">×</text></g>
      </g>`;
    } else {
      const [a, b, c] = m.pts;
      const R = Math.min(34, Math.min(v.l1, v.l2) * 0.42);
      const a1 = Math.atan2(a.y - b.y, a.x - b.x), a2 = Math.atan2(c.y - b.y, c.x - b.x);
      const p1 = { x: b.x + Math.cos(a1) * R, y: b.y + Math.sin(a1) * R };
      const p2 = { x: b.x + Math.cos(a2) * R, y: b.y + Math.sin(a2) * R };
      const large = Math.abs(((a2 - a1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > Math.PI / 2 ? 1 : 0;
      const mid = a1 + ((a2 - a1 + Math.PI * 3) % (Math.PI * 2) - Math.PI) / 2;
      s += `<g class="meas-g" data-meas="${i}">
        <line class="meas-line dim" x1="${b.x}" y1="${b.y}" x2="${a.x}" y2="${a.y}"/>
        <line class="meas-line dim" x1="${b.x}" y1="${b.y}" x2="${c.x}" y2="${c.y}"/>
        <path class="meas-arc" d="M${p1.x.toFixed(1)},${p1.y.toFixed(1)} A${R.toFixed(1)},${R.toFixed(1)} 0 ${large} 1 ${p2.x.toFixed(1)},${p2.y.toFixed(1)}"/>
        <circle class="meas-dot" cx="${b.x}" cy="${b.y}" r="3.6"/>
        <text class="meas-lab" x="${(b.x + Math.cos(mid) * (R + 20)).toFixed(1)}" y="${(b.y + Math.sin(mid) * (R + 20) + 4).toFixed(1)}" text-anchor="middle">${v.text}</text>
        <g class="meas-del" data-mdel="${i}" transform="translate(${b.x},${b.y - R - 16})">
          <circle r="6.5"/><text y="3.2" text-anchor="middle">×</text></g>
      </g>`;
    }
  });
  MEAS.pending.forEach((pt, i) => {
    s += `<g class="meas-pend"><circle class="meas-dot pend" cx="${pt.x}" cy="${pt.y}" r="4"/>
      <text class="meas-lab" x="${pt.x + 8}" y="${pt.y - 8}">P${i + 1}</text></g>`;
  });
  return s + '</g>';
}
function measClear() { MEAS.items = []; MEAS.pending = []; MEAS.mode = null; }
function measSetMode(m) { MEAS.mode = m; MEAS.pending = []; }

function renderMeters() {
  const box = $('#phy-meters');
  const r = P.res || { branch: {} };
  const meters = P.parts.filter(p => p.type === 'ammeter' || p.type === 'voltmeter');
  const bulb = P.parts.find(p => isBulbType(p.type));
  let st = { cls: 'ok', txt: '电路正常工作' };
  if (r.short) st = { cls: 'err', txt: '短路！电源两端被导线直接连通' };
  else if (!P.parts.some(isSrc)) st = { cls: 'warn', txt: '电路中还没有电源' };
  else if (P.parts.length && !r.active) st = { cls: 'warn', txt: '电路未形成通路，请检查开关与连线' };
  else if (r.active) st = { cls: 'ok', txt: '电路已接通，正在工作' };
  if (!r.short && r.ok && r.bulb > 1.2) st = { cls: 'warn', txt: '灯泡两端电压超过额定值 2.5V，实际使用时灯丝会被烧坏' };

  let html = `<div class="status-bar ${st.cls}"><span class="d"></span>${st.txt}</div><div class="readout">`;
  const bat = P.parts.find(isSrc);
  html += `<div class="meter"><div class="lb">${bat && bat.type === 'acsource' ? '交流有效值 U~' : '电动势 E'}</div><div class="vl">${(bat ? srcE(bat) : 0).toFixed(1)}<small>V</small></div></div>`;
  html += `<div class="meter ${r.battI > 2 || r.short ? 'alert' : ''}"><div class="lb">电源输出电流</div>
    <div class="vl">${r.short ? '<span style="font-size:13px">短路</span>' : fmtI(r.battI || 0) + '<small>A</small>'}</div></div>`;
  if (bat) {
    const rint = bat.props.r || 0;
    const Uterm = r.short ? 0 : (r.battU || srcE(bat));
    html += `<div class="meter ${rint > 0 && Math.abs(srcE(bat) - Uterm) > 0.05 ? 'ok' : ''}">
      <div class="lb">路端电压 U = E − Ir</div><div class="vl">${Uterm.toFixed(2)}<small>V</small>
      <span style="font-size:10px;color:#8b9cae;font-family:inherit;font-weight:600;margin-left:6px">r=${rint.toFixed(1)}Ω</span></div></div>`;
  }
  meters.forEach(p => {
    const br = r.branch[p.id] || { I: 0, U: 0 };
    const isA = p.type === 'ammeter';
    const v = isA ? Math.abs(br.I) : br.U;
    const over = v > p.props.range;
    html += `<div class="meter ${over ? 'alert' : ''}"><div class="lb">${PARTS[p.type].name}（${p.props.range}${isA ? 'A' : 'V'}）</div>
      <div class="vl">${over ? '超量程' : (isA ? fmtI(v) : v.toFixed(2))}<small>${isA ? 'A' : 'V'}</small></div></div>`;
  });
  if (bulb) {
    const b = clamp(r.bulb || 0, 0, 1.35);
    const br = r.branch[bulb.id] || { U: 0, P: 0 };
    html += `<div class="meter ${b > 1.2 ? 'alert' : (b > 0.15 ? 'ok' : '')}" style="grid-column:span 2">
      <div class="lb">小灯泡亮度</div><div class="vl">${Math.round(b * 100)}<small>%</small>
      <span style="font-size:10px;color:#8b9cae;font-family:inherit;font-weight:600;margin-left:6px">U=${br.U.toFixed(2)}V · P=${br.P.toFixed(2)}W</span></div></div>`;
  }
  html += `</div>`;
  if (!meters.length && P.parts.length && !r.short) {
    html += `<div class="hint-box">在元件库里取用<b>电流表</b>或<b>电压表</b>接入电路，即可看到读数。</div>`;
  }
  box.innerHTML = html;
}

/* 视图变换：zoom + 平移中心（画布坐标 700×560） */
const phyPan = { x: 350, y: 280 };
function setPhyView(z, cx, cy) {
  const W = 700, H = 560;
  const nz = Math.min(3, Math.max(0.6, z));
  const w = W / nz, h = H / nz;
  phyZoom = nz;
  phyPan.x = Math.min(W - w / 2, Math.max(w / 2, cx));
  phyPan.y = Math.min(H - h / 2, Math.max(h / 2, cy));
  $('#phy-svg').setAttribute('viewBox',
    `${(phyPan.x - w / 2).toFixed(2)} ${(phyPan.y - h / 2).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
  $('#phy-zoom').textContent = Math.round(nz * 100) + '%';
  syncTbLayer();
}
function setPhyZoom(z) { setPhyView(z, 350, 280); }


export { BULB_C_F, BULB_K_F, BULB_P_RATED, BULB_R, BULB_RATED, DT, OHM_MID, OHM_SCALE, P, PARTS, drawPart, drawSymPart, gauss, key, bulbR, isBulbType, ohmMeasure, ohmResOf, phyPan, phyZoom, renderMeters, renderPhy, setPhyView, setPhyZoom, solveCircuit, termPos, wirePath, partRot, partScale, partMirror, partTf, unmirrorText, partSize, MEAS, measSnap, measPush, measClear, measSetMode, measValue, measNeed, measSVG, groupOf, groupParts, groupAllParts, groupChildren, groupParentOf, groupDesc, groupDepth, groupLevel, groupPath, groupPad, groupBounds, groupNew, groupPrune, groupJoin, groupDisband, groupLeave, groupRotate, groupMirror, groupScale, groupRename, groupMerge, groupNest, groupUnnest, groupFromParts, partBox, partsInBox, wirePathOf, wireChain, wireAB, wireEndPos, isJKey, jMake, jParse, wireDrop, wireBranchAt, wirePtsAbs, wireInsertPoint, wireMovePoint, wireSnapPoint, wireDelPoint, wireClearPoints, wireAutoRoute, wireAutoRouteAll, wireLock, wireCornerAt, wireSetCornerAt, wireHopList, wireHopKey, wireHopSpotKey, wireHopOwner, wireHopToggle, wireHopPairs, wireCrossList, wireHopR, wireHopSide, wirePathRich, wirePathHops, wirePathMix, wireSameNet, wireSegX, wireAnchors, wireLenOf, wireCurrentOf, selList, selBox, selRotate, selMirror, selDelete, TB, addTable, syncTbLayer };
