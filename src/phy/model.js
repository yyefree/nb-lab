/* phy/model.js — 器材参数表、几何变换与电路求解（MNA + 多用电表欧姆挡）
   纯计算层：不碰 DOM、不画图。编排在 core，绘制在 draw，导线几何在 wire。 */
import { clamp, fmtI } from '../core/util.js';
import { P, key } from './state.js';
/* =====================================================================
   物理电学
===================================================================== */
/* 控件层（ctl.js）只要器材包围盒尺寸，用回调传进去避免 ctl↔model 互相依赖 */
const CTL_SZ_CORE = p => { const d = PARTS[p.type] || { w: 60, h: 40 }; return { w: d.w, h: d.h }; };
function partSize(p) { return CTL_SZ_CORE(p); }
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

export { PARTS, BULB_P_RATED, BULB_C_F, BULB_K_F, srcE, isSrc, isBulbType, bulbR, partRot, partScale, partTf, termPos, partSize, CTL_SZ_CORE, isJKey, jMake, jParse, wireDrop, OHM_MID, OHM_SCALE, ohmMeasure, solveCircuit };
