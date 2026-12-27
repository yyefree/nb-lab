/* mech/core.js — 力学实验台（v5.84 第一批）
   与电学「自由接线」不同，力学用「参数化实验装置」：右侧调参数（质量、摩擦因数、浸入体积…），
   画布按模型实时重绘装置与力的矢量，读数由公式给出，操作按钮推进实验动作（调零/挂码/浸入/拉动…）。
   本批覆盖 5 个模型：弹簧测力计（胡克定律）、杠杆平衡、滑轮组、浮力（阿基米德）、摩擦力。 */

const G0 = 10;                        /* 取 g = 10 N/kg，跟教材一致 */
export const M = {
  model: 'hook',                             /* hook | lever | pulley | buoy | friction */
  p: {},                                     /* 参数（各模型自己的键） */
  act: {},                                   /* 已完成的动作标记 */
  rows: [],                                  /* 数据记录 */
  t: 0
};

/* ---------------- 模型定义：参数 schema + 动作 ---------------- */
export const MECH = {
  hook: {
    name: '弹簧测力计', tag: '八年级下 · 力',
    desc: '用弹簧测力计测重力：给测力计调零，挂上砝码，读出拉力大小，验证 F = mg 与胡克定律。',
    params: [
      { k: 'm', label: '砝码质量', unit: 'kg', min: 0.1, max: 2, step: 0.1, def: 0.5 },
      { k: 'stiff', label: '弹簧劲度 k', unit: 'N/m', min: 20, max: 100, step: 5, def: 50 }
    ],
    ops: [
      { id: 'zero', label: '调零' },
      { id: 'hang', label: '挂上砝码' },
      { id: 'rec', label: '记录读数', rec: true }
    ]
  },
  lever: {
    name: '杠杆平衡', tag: '八年级下 · 简单机械',
    desc: '在杠杆两边挂钩码，改变力臂，找出杠杆平衡条件 F₁L₁ = F₂L₂。',
    params: [
      { k: 'n1', label: '左侧钩码', unit: '个', min: 1, max: 5, step: 1, def: 2 },
      { k: 'l1', label: '左力臂', unit: '格', min: 1, max: 8, step: 1, def: 3 },
      { k: 'n2', label: '右侧钩码', unit: '个', min: 1, max: 6, step: 1, def: 3 },
      { k: 'l2', label: '右力臂', unit: '格', min: 1, max: 8, step: 1, def: 2 }
    ],
    ops: [
      { id: 'place', label: '挂上两侧钩码' },
      { id: 'judge', label: '判断是否平衡' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  pulley: {
    name: '滑轮组', tag: '八年级下 · 简单机械',
    desc: '同一重物用 1 / 2 / 3 段绳承担，比较拉力大小：F = G / n（理想滑轮组）。',
    params: [
      { k: 'm', label: '重物质量', unit: 'kg', min: 0.2, max: 3, step: 0.2, def: 1 },
      { k: 'n', label: '承重绳段数', unit: '段', min: 1, max: 3, step: 1, def: 2 }
    ],
    ops: [
      { id: 'rig', label: '绕好绳' },
      { id: 'lift', label: '缓慢提升' },
      { id: 'rec', label: '记录拉力', rec: true }
    ]
  },
  buoy: {
    name: '浮力', tag: '八年级下 · 浮力',
    desc: '用弹簧测力计挂着物体慢慢浸入水中，示数变小；F浮 = G − F示 = ρ液 g V排。',
    params: [
      { k: 'm', label: '物体质量', unit: 'kg', min: 0.1, max: 1, step: 0.1, def: 0.3 },
      { k: 'vol', label: '物体体积', unit: 'cm³', min: 50, max: 500, step: 50, def: 200 },
      { k: 'rho', label: '液体密度', unit: 'g/cm³', min: 0.8, max: 1.4, step: 0.1, def: 1 },
      { k: 'sub', label: '浸入体积比例', unit: '%', min: 0, max: 100, step: 10, def: 0 }
    ],
    ops: [
      { id: 'hang', label: '悬挂物体' },
      { id: 'in', label: '浸入液体' },
      { id: 'deep', label: '再浸深一点' },
      { id: 'rec', label: '记录读数', rec: true }
    ]
  },
  friction: {
    name: '摩擦力', tag: '八年级下 · 运动和力',
    desc: '用弹簧测力计水平匀速拉动木块，示数等于滑动摩擦力；改变压力或接触面粗糙程度再比较。',
    params: [
      { k: 'm', label: '木块质量', unit: 'kg', min: 0.2, max: 2, step: 0.1, def: 0.5 },
      { k: 'mu', label: '动摩擦因数 μ', unit: '', min: 0.1, max: 0.8, step: 0.05, def: 0.3 },
      { k: 'F', label: '拉力', unit: 'N', min: 0, max: 10, step: 0.2, def: 0 }
    ],
    ops: [
      { id: 'place', label: '放上木块' },
      { id: 'pull', label: '水平匀速拉动' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  /* ---------- v5.85 第二批：斜面 / 压强 / 液体压强 ---------- */
  incline: {
    name: '斜面与机械效率', tag: '八年级下 · 简单机械',
    desc: '沿斜面把物体匀速拉上去：W有 = Gh、W总 = FL、η = W有/W总，斜面越陡效率越高，但都不省功。',
    params: [
      { k: 'm', label: '物体质量', unit: 'kg', min: 0.2, max: 2, step: 0.1, def: 1 },
      { k: 'h', label: '斜面高 h', unit: 'm', min: 0.2, max: 0.8, step: 0.05, def: 0.4 },
      { k: 'L', label: '斜面长 L', unit: 'm', min: 0.8, max: 2, step: 0.1, def: 1.2 },
      { k: 'F', label: '沿斜面拉力 F', unit: 'N', min: 0, max: 20, step: 0.2, def: 4 }
    ],
    ops: [
      { id: 'place', label: '把物体放上斜面' },
      { id: 'pull', label: '沿斜面匀速拉上顶端' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  pressure: {
    name: '固体压强', tag: '八年级下 · 压强',
    desc: '同一物体正放与侧放，压力不变但受力面积变小，压强变大：p = F/S。',
    params: [
      { k: 'm', label: '物体质量', unit: 'kg', min: 0.5, max: 10, step: 0.5, def: 2 },
      { k: 'S', label: '受力面积 S', unit: 'cm²', min: 10, max: 200, step: 10, def: 50 }
    ],
    ops: [
      { id: 'place', label: '把物体放到沙面上' },
      { id: 'press', label: '读出压痕深度' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  liquid: {
    name: '液体压强', tag: '八年级下 · 压强',
    desc: '用压强计测液体内部压强：同一深度各方向相等，深度越深、密度越大压强越大，p = ρgh。',
    params: [
      { k: 'rho', label: '液体密度', unit: 'g/cm³', min: 0.8, max: 1.4, step: 0.1, def: 1 },
      { k: 'h', label: '探头深度 h', unit: 'm', min: 0.05, max: 0.5, step: 0.05, def: 0.2 }
    ],
    ops: [
      { id: 'lower', label: '把探头放入液体' },
      { id: 'side', label: '转动探头朝向' },
      { id: 'rec', label: '记录读数', rec: true }
    ]
  },
  /* ---------- v5.86 第三批：功和功率 / 机械能 / 连通器 ---------- */
  work: {
    name: '功和功率', tag: '八年级下 · 功和机械能',
    desc: '把物体匀速提升 h：W = Gh，用时 t 越短功率越大，P = W/t。',
    params: [
      { k: 'm', label: '物体质量', unit: 'kg', min: 1, max: 20, step: 1, def: 5 },
      { k: 'h', label: '提升高度 h', unit: 'm', min: 0.5, max: 5, step: 0.5, def: 2 },
      { k: 't', label: '所用时间 t', unit: 's', min: 0.5, max: 20, step: 0.5, def: 4 }
    ],
    ops: [
      { id: 'lift', label: '匀速提升物体' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  energy: {
    name: '机械能', tag: '八年级下 · 功和机械能',
    desc: '小球从高处滚下：重力势能 Ep = mgh 转成动能 Ek = ½mv²，有阻力时机械能减少。',
    params: [
      { k: 'm', label: '小球质量', unit: 'kg', min: 0.2, max: 3, step: 0.2, def: 1 },
      { k: 'h', label: '起始高度 h', unit: 'm', min: 0.2, max: 1.6, step: 0.1, def: 0.8 },
      { k: 'loss', label: '阻力损失比例', unit: '%', min: 0, max: 60, step: 5, def: 0 }
    ],
    ops: [
      { id: 'release', label: '释放小球' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  connect: {
    name: '连通器', tag: '八年级下 · 压强',
    desc: '三个粗细、形状不同的容器底部连通，静止时各容器液面总在同一水平面上。',
    params: [
      { k: 'rho', label: '液体密度', unit: 'g/cm³', min: 0.8, max: 1.4, step: 0.1, def: 1 },
      { k: 'h', label: '液面高度 h', unit: 'm', min: 0.1, max: 0.5, step: 0.05, def: 0.3 }
    ],
    ops: [
      { id: 'pour', label: '向左侧容器倒水' },
      { id: 'settle', label: '静止后看各液面' },
      { id: 'rec', label: '记录读数', rec: true }
    ]
  }
};

/* ---------------- 参数与状态 ---------------- */
function mechDefaults(model) {
  const spec = MECH[model] || MECH.hook;
  const p = {};
  spec.params.forEach(o => { p[o.k] = o.def; });
  return p;
}
export function mechSet(model, patch) {
  if (!MECH[model]) return false;
  M.model = model;
  M.p = Object.assign(mechDefaults(model), patch || {});
  M.act = {};
  RENDER(); return true;
}
export function mechParam(k, v) {
  if (!(k in M.p)) return;
  /* 必须先在本模型的参数表里找：不同模型的同名参数（如 m）上下限不同，
     若先全局搜会把压力模型的 m 按测力计模型的 max=2 截断 */
  const cur = MECH[M.model] || MECH.hook;
  const o = cur.params.find(x => x.k === k);
  let val = Number(v);
  if (!isFinite(val)) return;
  if (o) val = Math.min(o.max, Math.max(o.min, val));
  M.p[k] = val;
  RENDER();
}
export function mechAct(id) {
  const spec = MECH[M.model];
  const op = spec.ops.find(o => o.id === id);
  if (!op) return null;
  if (op.rec) return mechRecord();
  M.act[id] = (M.act[id] || 0) + 1;
  /* 动作之间的联动：浸入必须已悬挂；再浸深必须在液体内 */
  if (id === 'in' && !M.act.hang) { M.act.hang = 1; }
  if (id === 'deep' && !M.act.in) { M.act.in = 1; M.act.hang = 1; }
  if (id === 'pull' && !M.act.place) { M.act.place = 1; }
  if (id === 'lift' && !M.act.rig) { M.act.rig = 1; }
  if (id === 'judge' && !M.act.place) { M.act.place = 1; }
  RENDER();
  return true;
}
export function mechReset(model) { mechSet(model || M.model, {}); M.rows = []; }

/* ---------------- 物理计算与读数 ---------------- */
const r2 = v => Math.round(v * 100) / 100;
export function mechCalc() {
  const p = M.p, a = M.act, m = M.model;
  if (m === 'hook') {
    const G = (p.m || 0) * G0;
    const x = (G / (p.stiff || 50)) * 100;                 /* cm */
    const zero = a.zero ? 0 : 0.2;                          /* 没调零，示数偏大 0.2N */
    return { G: r2(G), ext: r2(x), shown: a.hang ? r2(G + zero) : 0, zeroErr: !a.zero };
  }
  if (m === 'lever') {
    const F1 = (p.n1 || 0) * 0.5, F2 = (p.n2 || 0) * 0.5;
    const t1 = F1 * (p.l1 || 0), t2 = F2 * (p.l2 || 0);
    return { F1: r2(F1), F2: r2(F2), t1: r2(t1), t2: r2(t2), bal: Math.abs(t1 - t2) < 1e-6 };
  }
  if (m === 'pulley') {
    const G = (p.m || 0) * G0, n = p.n || 1;
    return { G: r2(G), n, F: r2(G / n), s: 1 };
  }
  if (m === 'buoy') {
    const G = (p.m || 0) * G0;
    const vol = (p.vol || 0) / 1e6;                         /* cm³ → m³ */
    const ratio = a.deep ? 1 : (a.in ? Math.min(1, (p.sub || 0) / 100 || 0.5) : 0);
    const sub = vol * ratio;
    const Ff = (p.rho || 1) * 1000 * G0 * sub;              /* ρ g V排，ρ 用 kg/m³ */
    return { G: r2(G), subRatio: Math.round(ratio * 100), Ff: r2(Ff), shown: r2(a.hang ? Math.max(0, G - Ff) : 0) };
  }
  if (m === 'friction') {
    const N = (p.m || 0) * G0, f = (p.mu || 0) * N;
    const F = p.F || 0;
    const moving = F >= f - 1e-9 && F > 0;
    return { N: r2(N), f: r2(f), F: r2(F), moving, shown: a.pull ? r2(Math.min(F, f)) : 0 };
  }
  if (m === 'incline') {
    const G = (p.m || 0) * G0;
    const h = p.h || 0, L = p.L || 1;
    const F = p.F || 0;
    const Wh = G * h;                                        /* 有用功 */
    const Wt = F * L;                                        /* 总功 */
    const Wf = Math.max(0, Wt - Wh);                         /* 额外功 */
    const need = G * h / L;                                  /* 理想（无摩擦）拉力 */
    const eta = Wt > 0 ? Math.min(100, Wh / Wt * 100) : 0;
    const f = L > 0 ? Wf / L : 0;                            /* 折算成斜面上的摩擦阻力 */
    const pullable = F > need + 1e-9;                        /* 拉力必须大于 mg sinθ 才拉得动 */
    const slope = Math.round(Math.asin(Math.min(1, h / L)) * 180 / Math.PI);
    return {
      G: r2(G), h: r2(h), L: r2(L), F: r2(F), Wh: r2(Wh), Wt: r2(Wt), Wf: r2(Wf),
      need: r2(need), eta: r2(eta), f: r2(f), pullable, slope,
      /* 拉得动时总功取 FL（含摩擦）；拉不动时物体不动，功都为 0 */
      ok: a.pull ? pullable : false
    };
  }
  if (m === 'pressure') {
    const N = (p.m || 0) * G0;
    const S = Math.max(1, (p.S || 0)) / 1e4;                 /* cm² → m² */
    const pa = N / S;
    return { N: r2(N), S: r2(p.S), p: Math.round(pa), kPa: r2(pa / 1000), deep: r2(pa / 1000 * 0.8) };
  }
  if (m === 'liquid') {
    const rho = (p.rho || 1) * 1000, h = p.h || 0;
    const pa = rho * G0 * h;
    return { rho: r2(p.rho), h: r2(h), p: Math.round(pa), kPa: r2(pa / 1000), side: a.side ? 1 : 0 };
  }
  if (m === 'work') {
    const G = (p.m || 0) * G0, h = p.h || 0, t = Math.max(0.1, p.t || 1);
    const W = G * h, P = W / t;
    return { G: r2(G), h: r2(h), t: r2(t), W: r2(W), P: r2(P), kW: r2(P / 1000) };
  }
  if (m === 'energy') {
    const m0 = p.m || 0, h = p.h || 0, loss = (p.loss || 0) / 100;
    const Ep = m0 * G0 * h;                       /* 起始重力势能 */
    const Ek = Ep * (1 - loss);                   /* 到底部的动能（含阻力损失） */
    const v = Math.sqrt(2 * Ek / Math.max(0.01, m0));
    const lost = Ep - Ek;
    return { m: r2(m0), h: r2(h), Ep: r2(Ep), Ek: r2(Ek), lost: r2(lost), v: r2(v), lossPct: r2(p.loss || 0) };
  }
  /* connect */
  const rhoC = (p.rho || 1) * 1000, hC = p.h || 0;
  return { rho: r2(p.rho), h: r2(hC), p: Math.round(rhoC * G0 * hC), kPa: r2(rhoC * G0 * hC / 1000), settled: !!a.settle };
  return {};
}

/* 读数卡（右侧显示） */
export function mechReadout() {
  const c = mechCalc(), m = M.model;
  if (m === 'hook') return [
    { label: '砝码重力 G', v: c.G, u: 'N' },
    { label: '弹簧伸长 x', v: c.ext, u: 'cm' },
    { label: '测力计示数', v: c.shown, u: 'N', hi: true },
    /* v5.98：把「没调零 → 示数偏大 0.2 N」明写出来，避免 5.20 N 被当成算错 */
    { label: '调零状态', v: c.zeroErr ? '未调零（偏大 0.2 N）' : '已调零', u: '' }
  ];
  if (m === 'lever') return [
    { label: '左 F₁L₁', v: c.t1, u: 'N·格' },
    { label: '右 F₂L₂', v: c.t2, u: 'N·格' },
    { label: c.bal ? '平衡' : '不平衡', v: c.bal ? '✓' : '✗', u: '', hi: true }
  ];
  if (m === 'pulley') return [
    { label: '物重 G', v: c.G, u: 'N' },
    { label: '绳段数 n', v: c.n, u: '段' },
    { label: '拉力 F = G/n', v: c.F, u: 'N', hi: true }
  ];
  if (m === 'buoy') return [
    { label: '物重 G', v: c.G, u: 'N' },
    { label: '浮力 F浮', v: c.Ff, u: 'N' },
    { label: '测力计示数', v: c.shown, u: 'N', hi: true }
  ];
  const r2out = readout2(c, m);
  if (r2out) return r2out;
  return [
    { label: '压力 N', v: c.N, u: 'N' },
    { label: '滑动摩擦 f', v: c.f, u: 'N' },
    { label: '测力计示数', v: c.shown, u: 'N', hi: true }
  ];
}

/* v5.85 读数：斜面 / 固体压强 / 液体压强 */
function readout2(c, m) {
  if (m === 'incline') return [
    { label: '有用功 W有 = Gh', v: c.Wh, u: 'J' },
    { label: '总功 W总 = FL', v: c.Wt, u: 'J' },
    { label: '机械效率 η', v: c.eta, u: '%', hi: true }
  ];
  if (m === 'pressure') return [
    { label: '压力 F = G', v: c.N, u: 'N' },
    { label: '受力面积 S', v: c.S, u: 'cm²' },
    { label: '压强 p = F/S', v: c.kPa, u: 'kPa', hi: true }
  ];
  if (m === 'liquid') return [
    { label: '液体密度 ρ', v: c.rho, u: 'g/cm³' },
    { label: '深度 h', v: c.h, u: 'm' },
    { label: '压强 p = ρgh', v: c.kPa, u: 'kPa', hi: true }
  ];
  if (m === 'work') return [
    { label: '物重 G = mg', v: c.G, u: 'N' },
    { label: '做功 W = Gh', v: c.W, u: 'J' },
    { label: '功率 P = W/t', v: c.P, u: 'W', hi: true }
  ];
  if (m === 'energy') return [
    { label: '重力势能 Ep', v: c.Ep, u: 'J' },
    { label: '到底动能 Ek', v: c.Ek, u: 'J' },
    { label: '到底速度 v', v: c.v, u: 'm/s', hi: true }
  ];
  if (m === 'connect') return [
    { label: '液体密度 ρ', v: c.rho, u: 'g/cm³' },
    { label: '各容器液面高 h', v: c.h, u: 'm' },
    { label: '底部压强 p = ρgh', v: c.kPa, u: 'kPa', hi: true }
  ];
  return null;
}

/* ---------------- 数据记录 ---------------- */
export function mechRecord() {
  const c = mechCalc(), m = M.model;
  const row = { model: m, name: MECH[m].name, t: Date.now() };
  if (m === 'hook') Object.assign(row, { m: M.p.m, G: c.G, x: c.ext, F: c.shown });
  else if (m === 'lever') Object.assign(row, { n1: M.p.n1, l1: M.p.l1, n2: M.p.n2, l2: M.p.l2, t1: c.t1, t2: c.t2, bal: c.bal });
  else if (m === 'pulley') Object.assign(row, { m: M.p.m, n: c.n, G: c.G, F: c.F });
  else if (m === 'buoy') Object.assign(row, { m: M.p.m, rho: M.p.rho, sub: c.subRatio, G: c.G, Ff: c.Ff, F: c.shown });
  else if (m === 'friction') Object.assign(row, { m: M.p.m, mu: M.p.mu, N: c.N, f: c.f, F: c.shown });
  else if (m === 'incline') Object.assign(row, { m: M.p.m, h: c.h, L: c.L, F: c.F, Wh: c.Wh, Wt: c.Wt, eta: c.eta, slope: c.slope });
  else if (m === 'pressure') Object.assign(row, { m: M.p.m, N: c.N, S: c.S, p: c.kPa });
  else if (m === 'liquid') Object.assign(row, { rho: c.rho, h: c.h, p: c.kPa, side: c.side });
  else if (m === 'work') Object.assign(row, { m: M.p.m, h: c.h, t: c.t, G: c.G, W: c.W, P: c.P });
  else if (m === 'energy') Object.assign(row, { m: c.m, h: c.h, Ep: c.Ep, Ek: c.Ek, v: c.v, lost: c.lost });
  else Object.assign(row, { rho: c.rho, h: c.h, p: c.kPa });
  M.rows.push(row);
  if (M.rows.length > 30) M.rows.shift();
  RENDER();
  return row;
}
export function mechClearRows() { M.rows = []; RENDER(); }
export function mechCSV() {
  const rows = M.rows;
  if (!rows.length) return '';
  const head = ['序号', '实验', '参数摘要', '读数'];
  const lines = rows.map((r, i) => {
    let ps = '', rs = '';
    if (r.model === 'hook') { ps = 'm=' + r.m + 'kg'; rs = 'G=' + r.G + 'N,x=' + r.x + 'cm,示数=' + r.F + 'N'; }
    else if (r.model === 'lever') { ps = r.n1 + '个×' + r.l1 + '格 / ' + r.n2 + '个×' + r.l2 + '格'; rs = 'F1L1=' + r.t1 + ',F2L2=' + r.t2 + ',' + (r.bal ? '平衡' : '不平衡'); }
    else if (r.model === 'pulley') { ps = 'm=' + r.m + 'kg,n=' + r.n; rs = 'G=' + r.G + 'N,F=' + r.F + 'N'; }
    else if (r.model === 'buoy') { ps = 'm=' + r.m + 'kg,ρ=' + r.rho + ',V排=' + r.sub + '%'; rs = 'G=' + r.G + ',F浮=' + r.Ff + ',示数=' + r.F; }
    else if (r.model === 'friction') { ps = 'm=' + r.m + 'kg,μ=' + r.mu; rs = 'N=' + r.N + 'N,f=' + r.f + 'N,示数=' + r.F + 'N'; }
    else if (r.model === 'incline') { ps = 'm=' + r.m + 'kg,h=' + r.h + 'm,L=' + r.L + 'm,F=' + r.F + 'N'; rs = 'W有=' + r.Wh + 'J,W总=' + r.Wt + 'J,η=' + r.eta + '%'; }
    else if (r.model === 'pressure') { ps = 'm=' + r.m + 'kg,S=' + r.S + 'cm²'; rs = 'F=' + r.N + 'N,p=' + r.p + 'kPa'; }
    else if (r.model === 'liquid') { ps = 'ρ=' + r.rho + 'g/cm³,h=' + r.h + 'm'; rs = 'p=' + r.p + 'kPa'; }
    else if (r.model === 'work') { ps = 'm=' + r.m + 'kg,h=' + r.h + 'm,t=' + r.t + 's'; rs = 'W=' + r.W + 'J,P=' + r.P + 'W'; }
    else if (r.model === 'energy') { ps = 'm=' + r.m + 'kg,h=' + r.h + 'm'; rs = 'Ep=' + r.Ep + 'J,Ek=' + r.Ek + 'J,v=' + r.v + 'm/s'; }
    else { ps = 'ρ=' + r.rho + 'g/cm³,h=' + r.h + 'm'; rs = '各容器液面 ' + r.h + 'm,p=' + r.p + 'kPa'; }
    return [i + 1, r.name, ps, rs];
  });
  return [head].concat(lines).map(a => a.join(',')).join('\n');
}

/* ---------------- 画布渲染 ---------------- */
let RENDER = () => { };
export function mechSetRenderer(fn) { RENDER = fn || (() => { }); }

const NS = s => String(s == null ? '' : s);
const ARROW = (x1, y1, x2, y2, color, w) => {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const hx = x2 - ux * 10, hy = y2 - uy * 10;
  return `<line x1="${x1}" y1="${y1}" x2="${hx}" y2="${hy}" stroke="${color}" stroke-width="${w || 2.5}" stroke-linecap="round"/>` +
    `<polygon points="${x2},${y2} ${x2 - ux * 12 - uy * 5},${y2 - uy * 12 + ux * 5} ${x2 - ux * 12 + uy * 5},${y2 - uy * 12 - ux * 5}" fill="${color}"/>`;
};

/* 弹簧测力计本体（x,y 为顶端中心） */
function scaleBody(x, y, reading, maxN, label) {
  const h = 150, w = 34;
  const t = Math.max(0, Math.min(1, reading / (maxN || 5)));
  const ny = y + 26 + t * (h - 46);
  return `<g class="m-scale">
    <rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="9" fill="#f7fbff" stroke="#4a6b8a" stroke-width="1.6"/>
    <rect x="${x - w / 2 + 4}" y="${y + 20}" width="${w - 8}" height="${h - 44}" rx="5" fill="#eaf2fb" stroke="#c6d8ea"/>
    ${[0, 1, 2, 3, 4, 5].map(i => `<line x1="${x - 6}" y1="${y + 32 + i * (h - 68) / 5}" x2="${x + 10}" y2="${y + 32 + i * (h - 68) / 5}" stroke="#94aec7" stroke-width="1"/>`).join('')}
    <line x1="${x - 14}" y1="${ny}" x2="${x + 14}" y2="${ny}" stroke="#e05555" stroke-width="2.4"/>
    <circle cx="${x}" cy="${y + 12}" r="4" fill="#4a6b8a"/>
    <text x="${x - 24}" y="${y + 98}" text-anchor="end" font-size="11" fill="#5c7288">${NS(label || '弹簧测力计')} ${reading.toFixed(2)} N</text>
  </g>`;
}

function hookScene(c) {
  const x = 300, y = 96;
  let s = scaleBody(x, y, c.shown, 5, '示数');
  s += `<line x1="${x}" y1="${y - 26}" x2="${x}" y2="${y}" stroke="#8aa6bf" stroke-width="2"/>`;
  s += `<rect x="${x - 60}" y="${y - 34}" width="120" height="8" rx="4" fill="#c9d8e6"/>`;
  if (M.act.hang) {
    const wy = y + 150 + 22;
    s += `<line x1="${x}" y1="${y + 150}" x2="${x}" y2="${wy}" stroke="#8aa6bf" stroke-width="1.6"/>`;
    s += `<rect x="${x - 22}" y="${wy}" width="44" height="34" rx="4" fill="#b8c6d4" stroke="#6d8296"/>`;
    s += `<text x="${x}" y="${wy + 22}" text-anchor="middle" font-size="11" fill="#3c4d5e">${M.p.m} kg</text>`;
    s += ARROW(x + 62, wy + 12, x + 62, wy + 12 + Math.min(90, c.G * 14), '#2f6fed');
    s += `<text x="${x + 68}" y="${wy + 26}" font-size="11" fill="#2f6fed">G = ${c.G} N</text>`;
  } else {
    s += `<text x="${x}" y="${y + 190}" text-anchor="middle" font-size="12" fill="#9aa8bc">点操作栏「挂上砝码」</text>`;
  }
  s += `<text class="mch-cap" x="24" y="36" font-size="12" fill="#7b8ba4">弹簧劲度 k = ${M.p.stiff} N/m · 伸长 x = F/k</text>`;
  return s;
}

function leverScene(c) {
  const cx = 310, cy = 210, unit = 26;                      /* 1 格 = 26px */
  const tilt = Math.max(-14, Math.min(14, (c.t2 - c.t1) * 3));   /* 右重则右侧下沉 */
  const ang = tilt * Math.PI / 180;
  const L = 8 * unit;
  const lx = cx - L, rx = cx + L;
  const yL = cy + Math.sin(ang) * L * -1 * 0 + (tilt > 0 ? -Math.sin(ang) * L : -Math.sin(ang) * L);
  const yR = cy + Math.sin(ang) * L;
  let s = `<polygon points="${cx},${cy + 6} ${cx - 22},${cy + 96} ${cx + 22},${cy + 96}" fill="#cfdae6" stroke="#8fa4b8"/>`;
  s += `<line x1="${lx}" y1="${yL}" x2="${rx}" y2="${yR}" stroke="#8b6f4e" stroke-width="7" stroke-linecap="round"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="7" fill="#6d8296"/>`;
  /* 刻度 */
  for (let i = -8; i <= 8; i++) {
    if (!i) continue;
    const px = cx + i * unit, py = cy + Math.sin(ang) * (i * unit);
    s += `<line x1="${px}" y1="${py - 6}" x2="${px}" y2="${py + 6}" stroke="#a98c68" stroke-width="1"/>`;
  }
  /* 钩码 */
  const hang = (n, l, side) => {
    if (!n || !M.act.place) return '';
    let out = '';
    const bx = cx + side * l * unit, by = cy + Math.sin(ang) * (side * l * unit);
    for (let i = 0; i < n; i++) {
      out += `<rect x="${bx - 11}" y="${by + 8 + i * 20}" width="22" height="17" rx="3" fill="#a9b8c7" stroke="#6d8296"/>`;
    }
    return out;
  };
  s += hang(M.p.n1, M.p.l1, -1) + hang(M.p.n2, M.p.l2, 1);
  s += `<text x="${cx}" y="${cy + 122}" text-anchor="middle" font-size="12" fill="${c.bal ? '#1f9d55' : '#c47f00'}">` +
    (M.act.place ? (c.bal ? '杠杆平衡 ✓  F₁L₁ = F₂L₂' : '不平衡：' + (c.t1 > c.t2 ? '左边下沉' : '右边下沉')) : '点操作栏「挂上两侧钩码」') + '</text>';
  s += `<text class="mch-cap" x="24" y="36" font-size="12" fill="#7b8ba4">每个钩码 0.5 N · 1 格 = ${unit}px（示意图）</text>`;
  return s;
}

function pulleyScene(c) {
  const cx = 310, top = 92;
  const n = c.n;
  let s = `<rect x="${cx - 96}" y="${top - 14}" width="192" height="10" rx="4" fill="#c9d8e6"/>`;
  if (n === 1) {
    /* 定滑轮：绳一端挂重物，另一端人手拉，F = G */
    s += `<circle cx="${cx}" cy="${top + 34}" r="22" fill="#eaf2fb" stroke="#4a6b8a" stroke-width="2"/>`;
    s += `<line x1="${cx}" y1="${top + 12}" x2="${cx}" y2="${top}" stroke="#8aa6bf" stroke-width="2"/>`;
    s += `<path d="M${cx - 22},${top + 34} V${top + 190}" stroke="#8b6f4e" stroke-width="2"/>`;
    s += `<rect x="${cx - 34}" y="${top + 190}" width="24" height="30" rx="3" fill="#b8c6d4" stroke="#6d8296"/>`;
    s += `<path d="M${cx + 22},${top + 34} V${top + 150}" stroke="#8b6f4e" stroke-width="2"/>`;
    s += `<text x="${cx + 30}" y="${top + 160}" font-size="12" fill="#2f6fed">F = ${c.F} N</text>`;
  } else {
    /* 动滑轮 / 滑轮组：n 段绳承重 */
    s += `<circle cx="${cx}" cy="${top + 26}" r="18" fill="#eaf2fb" stroke="#4a6b8a" stroke-width="2"/>`;
    const my = top + 118;
    s += `<circle cx="${cx}" cy="${my}" r="24" fill="#eaf2fb" stroke="#4a6b8a" stroke-width="2"/>`;
    for (let i = 0; i < n; i++) {
      const off = n === 2 ? (i === 0 ? -20 : 20) : (i - 1) * 20;
      s += `<line x1="${cx + off}" y1="${top + 44}" x2="${cx + off}" y2="${my - 22}" stroke="#8b6f4e" stroke-width="2"/>`;
    }
    s += `<line x1="${cx}" y1="${my + 24}" x2="${cx}" y2="${my + 56}" stroke="#8b6f4e" stroke-width="2"/>`;
    s += `<rect x="${cx - 26}" y="${my + 56}" width="52" height="38" rx="4" fill="#b8c6d4" stroke="#6d8296"/>`;
    s += `<text x="${cx}" y="${my + 80}" text-anchor="middle" font-size="11" fill="#3c4d5e">${M.p.m} kg</text>`;
    s += ARROW(cx + 80, my + 74, cx + 80, my + 74 + Math.min(90, c.G * 10), '#2f6fed');
    s += `<text x="${cx + 86}" y="${my + 88}" font-size="11" fill="#2f6fed">G = ${c.G} N</text>`;
    s += ARROW(cx + 118, my - 50, cx + 118, my - 50 - Math.min(90, c.F * 10 + 10), '#c47f00');
    s += `<text x="${cx + 124}" y="${my - 38}" font-size="11" fill="#c47f00">F = ${c.F} N</text>`;
  }
  s += `<text x="${cx}" y="${top + 250}" text-anchor="middle" font-size="12" fill="#566a86">${n} 段绳承重 · F = G / n = ${c.F} N</text>`;
  s += `<text class="mch-cap" x="24" y="36" font-size="12" fill="#7b8ba4">理想滑轮组（不计滑轮重与摩擦）</text>`;
  return s;
}

function buoyScene(c) {
  const cx = 300, sx = 300, sy = 60;
  const beakerX = 190, beakerY = 262, beakerW = 220, beakerH = 168;
  const ratio = c.subRatio / 100;
  const blockW = 74, blockH = 64;
  let s = scaleBody(sx, sy, c.shown, 5, '示数');
  s += `<rect x="${sx - 58}" y="${sy - 30}" width="116" height="8" rx="4" fill="#c9d8e6"/>`;
  /* 烧杯与液面 */
  const liqH = beakerH * 0.62;
  const surfY = beakerY + beakerH - liqH;
  s += `<rect x="${beakerX}" y="${beakerY}" width="${beakerW}" height="${beakerH}" rx="6" fill="#f4fbff" stroke="#7fa8c9" stroke-width="2"/>`;
  s += `<rect x="${beakerX + 3}" y="${surfY}" width="${beakerW - 6}" height="${liqH - 3}" fill="#bfe3f7" opacity=".85"/>`;
  s += `<line x1="${beakerX + 3}" y1="${surfY}" x2="${beakerX + beakerW - 3}" y2="${surfY}" stroke="#6fb0d8" stroke-width="2"/>`;
  s += `<text x="${beakerX + 8}" y="${beakerY + 20}" text-anchor="start" font-size="11" fill="#4d7f9e">ρ = ${M.p.rho} g/cm³</text>`;
  /* 物体：浸入比例决定它沉下去多少（画在液体之后，避免被烧杯底覆盖） */
  if (M.act.hang) {
    const by2 = surfY - blockH * ratio + (ratio > 0 ? 0 : -8);
    s += `<line x1="${sx}" y1="${sy + 150}" x2="${sx}" y2="${by2}" stroke="#8aa6bf" stroke-width="1.4"/>`;
    s += `<rect x="${sx - blockW / 2}" y="${by2}" width="${blockW}" height="${blockH}" rx="4" fill="#c2b49b" stroke="#8b6f4e" stroke-width="1.6" opacity=".96"/>`;
    if (ratio > 0) {
      /* 液面以下的部分加一层水色，直观看出浸入多少 */
      const cut = Math.min(blockH, blockH * ratio);
      s += `<rect x="${sx - blockW / 2}" y="${by2 + blockH - cut}" width="${blockW}" height="${cut}" rx="3" fill="#8cc9e8" opacity=".45"/>`;
    }
    s += `<text x="${sx}" y="${by2 + blockH / 2 + 4}" text-anchor="middle" font-size="11" fill="#5b4630">${M.p.vol} cm³</text>`;
  }
  if (ratio > 0) {
    s += ARROW(sx + 62, surfY + 26, sx + 62, surfY + 26 - Math.min(70, c.Ff * 16 + 10), '#1f9d55');
    s += `<text x="${sx + 68}" y="${surfY + 22}" font-size="11" fill="#1f9d55">F浮 = ${c.Ff} N</text>`;
  }
  s += `<text x="${cx}" y="${beakerY + beakerH + 26}" text-anchor="middle" font-size="12" fill="#566a86">` +
    (M.act.in ? ('浸入 ' + c.subRatio + '% · 示数 = G − F浮 = ' + c.shown + ' N') : '点操作栏「浸入液体」') + '</text>';
  return s;
}

function frictionScene(c) {
  const by = 380;                                           /* 地面 y */
  const bx = 150, bw = 132, bh = 62;
  let s = `<line x1="60" y1="${by}" x2="560" y2="${by}" stroke="#8aa6bf" stroke-width="3"/>`;
  for (let x = 70; x < 560; x += 22) s += `<line x1="${x}" y1="${by}" x2="${x - 10}" y2="${by + 10}" stroke="#c9d8e6" stroke-width="1.4"/>`;
  if (M.act.place) {
    s += `<rect x="${bx}" y="${by - bh}" width="${bw}" height="${bh}" rx="5" fill="#c2b49b" stroke="#8b6f4e" stroke-width="1.6"/>`;
    s += `<text x="${bx + bw / 2}" y="${by - bh / 2 + 4}" text-anchor="middle" font-size="11" fill="#5b4630">${M.p.m} kg</text>`;
    /* 弹簧测力计水平拉 */
    s += `<rect x="${bx + bw + 12}" y="${by - bh - 6}" width="26" height="120" rx="8" fill="#f7fbff" stroke="#4a6b8a"/>`;
    s += `<line x1="${bx + bw}" y1="${by - bh / 2}" x2="${bx + bw + 12}" y2="${by - bh / 2}" stroke="#8b6f4e" stroke-width="2"/>`;
    s += ARROW(bx + bw / 2, by + 26, bx + bw / 2 + Math.min(150, c.F * 14), by + 26, '#2f6fed');
    s += `<text x="${bx + bw / 2 + 4}" y="${by + 44}" font-size="11" fill="#2f6fed">F = ${c.F} N</text>`;
    s += ARROW(bx + bw / 2, by + 62, bx + bw / 2 - Math.min(120, c.f * 14), by + 62, '#e05555');
    s += `<text x="${bx + bw / 2 - 8}" y="${by + 80}" text-anchor="end" font-size="11" fill="#e05555">f = ${c.f} N</text>`;
    s += `<text x="${bx}" y="${by - bh - 14}" font-size="11" fill="#7b8ba4">N = mg = ${c.N} N（μ = ${M.p.mu}）</text>`;
  } else {
    s += `<text x="310" y="${by - 40}" text-anchor="middle" font-size="12" fill="#9aa8bc">点操作栏「放上木块」</text>`;
  }
  s += `<text x="310" y="${by + 118}" text-anchor="middle" font-size="12" fill="${c.moving ? '#1f9d55' : '#c47f00'}">` +
    (M.act.pull ? (c.F >= c.f ? '匀速拉动：F = f = ' + c.f + ' N' : '拉不动：F ' + c.F + ' N < f ' + c.f + ' N') : '点操作栏「水平匀速拉动」') + '</text>';
  return s;
}

/* ---------- v5.85 场景：斜面 / 固体压强 / 液体压强 ---------- */
function inclineScene(c) {
  /* 直角三角形斜面（高在右侧）：底边 280，高随 h/L 变化 */
  const bx = 140, by = 420, base = 280;
  const ratio = Math.max(0.12, Math.min(0.9, (c.h || 0.4) / (c.L || 1)));
  const topY = by - base * ratio;
  const ang = Math.atan(ratio);
  const deg = -Math.round(ang * 180 / Math.PI);
  let s = `<polygon points="${bx},${by} ${bx + base},${by} ${bx + base},${topY}" fill="#dfe9f4" stroke="#7fa8c9" stroke-width="2"/>`;
  s += `<line x1="${bx - 24}" y1="${by}" x2="${bx + base + 34}" y2="${by}" stroke="#8aa6bf" stroke-width="3"/>`;
  s += `<line x1="${bx + base + 16}" y1="${by}" x2="${bx + base + 16}" y2="${topY}" stroke="#94aec7" stroke-dasharray="4 3"/>`;
  s += `<text x="${bx + base + 22}" y="${(by + topY) / 2}" font-size="11" fill="#5c7288">h = ${c.h} m</text>`;
  s += `<text x="${bx + base / 2}" y="${by + 20}" text-anchor="middle" font-size="11" fill="#5c7288">L = ${c.L} m · 倾角 ${c.slope}°</text>`;
  /* 物体：底面贴在斜面上，拉动后停在中上部 */
  const t = M.act.pull && c.pullable ? 0.64 : 0.16;
  const px = bx + base * t;
  const py = by - base * ratio * t + 2;
  s += `<g transform="translate(${px},${py}) rotate(${deg})">`
    + `<rect x="-30" y="-34" width="60" height="34" rx="4" fill="#c2b49b" stroke="#8b6f4e" stroke-width="1.6"/>`
    + `<text x="0" y="-11" text-anchor="middle" font-size="11" fill="#5b4630">${M.p.m} kg</text></g>`;
  /* 拉力沿斜面向上（画在物体上方，不压住质量标注） */
  const ux = Math.cos(ang), uy = -Math.sin(ang);
  const len = Math.min(110, 26 + (c.F || 0) * 6);
  const fx = px + 6, fy = py - 60;
  s += ARROW(fx + 34, fy, fx + 34 + ux * len, fy + uy * len, '#2f6fed');
  s += `<text x="${fx + 28}" y="${fy + 4}" text-anchor="end" font-size="11" fill="#2f6fed">F = ${c.F} N</text>`;
  /* 右下角：有用功 / 总功柱状对比 */
  const barX = 486, barBase = 470, barMax = 140;
  const maxV = Math.max(c.Wt, c.Wh, 0.001);
  const hh = v => Math.max(3, v / maxV * barMax);
  s += `<line x1="${barX - 8}" y1="${barBase}" x2="${barX + 82}" y2="${barBase}" stroke="#c9d8e6"/>`;
  s += `<rect x="${barX}" y="${barBase - hh(c.Wh)}" width="30" height="${hh(c.Wh)}" fill="#7fc98f" stroke="#3f9d5a"/>`;
  s += `<text x="${barX + 15}" y="${barBase + 16}" text-anchor="middle" font-size="10.5" fill="#3f9d5a">W有</text>`;
  s += `<rect x="${barX + 48}" y="${barBase - hh(c.Wt)}" width="30" height="${hh(c.Wt)}" fill="#9fc2ea" stroke="#3f7fd0"/>`;
  s += `<text x="${barX + 63}" y="${barBase + 16}" text-anchor="middle" font-size="10.5" fill="#3f7fd0">W总</text>`;
  s += `<text x="${barX + 39}" y="${barBase - barMax - 16}" text-anchor="middle" font-size="11.5" fill="#5c7288">η = ${c.eta}%</text>`;
  s += `<text x="310" y="${by + 52}" text-anchor="middle" font-size="12" fill="${c.ok ? '#1f9d55' : (M.act.pull ? '#c47f00' : '#9aa8bc')}">` +
    (M.act.pull
      ? (c.pullable
        ? ('拉上顶端：W有 = Gh = ' + c.Wh + ' J，W总 = FL = ' + c.Wt + ' J，η = ' + c.eta + '%')
        : ('拉不动：F = ' + c.F + ' N 小于需要的 ' + c.need + ' N（mg·h/L）'))
      : '点操作栏「沿斜面匀速拉上顶端」') + '</text>';
  s += `<text class="mch-cap" x="24" y="36" font-size="12" fill="#7b8ba4">斜面不省功：W总 = W有 + W额，η = W有/W总</text>`;
  return s;
}

function pressureScene(c) {
  const gx = 90, gy = 340, gw = 440;
  /* 沙面 */
  let s = `<rect x="${gx}" y="${gy}" width="${gw}" height="80" fill="#efe3cf" stroke="#c8b394"/>`;
  for (let x = gx + 16; x < gx + gw - 8; x += 26) s += `<circle cx="${x}" cy="${gy + 14}" r="1.6" fill="#c8b394"/>`;
  const side = Math.min(1.1, Math.max(0.45, Math.sqrt((c.S || 50) / 120)));   /* 受力面积 → 视觉宽度 */
  const bw = 60 + side * 90, bh = 80;
  const cx2 = gx + gw / 2;
  const sink = Math.min(40, (c.kPa || 0) * 5 + 6);                             /* 压强越大陷得越深 */
  const byTop = gy - bh + sink;
  s += `<rect x="${cx2 - bw / 2}" y="${byTop}" width="${bw}" height="${bh}" rx="5" fill="#c2b49b" stroke="#8b6f4e" stroke-width="1.8"/>`;
  /* 块陷进沙里的部分用沙色盖住，形成压痕 */
  s += `<rect x="${cx2 - bw / 2 + 1}" y="${gy}" width="${bw - 2}" height="${80}" fill="#efe3cf" opacity=".92"/>`;
  s += `<line x1="${cx2 - bw / 2}" y1="${gy}" x2="${cx2 + bw / 2}" y2="${gy}" stroke="#c8b394"/>`;
  /* 质量写在块左侧、压力箭头在右侧，避免互相遮挡 */
  s += `<text x="${cx2 - bw / 2 + 10}" y="${byTop + 22}" font-size="12" fill="#5b4630">${M.p.m} kg</text>`;
  s += ARROW(cx2 + bw / 2 - 18, byTop - 46, cx2 + bw / 2 - 18, byTop + 30, '#2f6fed');
  s += `<text x="${cx2 + bw / 2 - 12}" y="${byTop - 52}" font-size="11" fill="#2f6fed">F = G = ${c.N} N</text>`;
  s += `<line x1="${cx2 - bw / 2}" y1="${gy + 92}" x2="${cx2 + bw / 2}" y2="${gy + 92}" stroke="#7b8ba4"/>`;
  s += `<text x="${cx2}" y="${gy + 108}" text-anchor="middle" font-size="11" fill="#7b8ba4">S = ${c.S} cm²</text>`;
  s += `<text x="310" y="${gy + 128}" text-anchor="middle" font-size="13" fill="#2f6fed">p = F / S = ${c.kPa} kPa</text>`;
  s += `<text x="310" y="${gy + 152}" text-anchor="middle" font-size="12" fill="#566a86">压痕深度 ${c.deep} cm（示意：压强越大陷得越深）</text>`;
  s += `<text class="mch-cap" x="24" y="36" font-size="12" fill="#7b8ba4">压力一定时，受力面积越小压强越大（p = F/S）</text>`;
  return s;
}

function liquidScene(c) {
  const bx = 170, byy = 180, bw = 230, bh = 270;
  const surfY = byy + 26;
  let s = `<rect x="${bx}" y="${byy}" width="${bw}" height="${bh}" rx="8" fill="#ffffff" stroke="#7fa8c9" stroke-width="2"/>`;
  s += `<rect x="${bx + 3}" y="${surfY}" width="${bw - 6}" height="${byy + bh - surfY - 3}" fill="#a9d6f0"/>`;
  s += `<line x1="${bx + 3}" y1="${surfY}" x2="${bx + bw - 3}" y2="${surfY}" stroke="#6fb0d8" stroke-width="2"/>`;
  s += `<text x="${bx + 8}" y="${surfY - 8}" font-size="11" fill="#4d7f9e">ρ = ${c.rho} g/cm³</text>`;
  /* 深度刻度 */
  for (let i = 1; i <= 5; i++) {
    const y = surfY + i * (bh - 60) / 5;
    s += `<line x1="${bx + 3}" y1="${y}" x2="${bx + 16}" y2="${y}" stroke="#a9c6db"/>`;
  }
  const dp = Math.min(bh - 70, (c.h || 0.2) / 0.5 * (bh - 80));
  const py = surfY + dp;
  /* U 形压强计 */
  const mx = bx + bw + 60, my = byy + 60;
  const dh = Math.min(60, (c.kPa || 0) * 6 + 4);
  s += `<path d="M ${mx} ${my} v 90 a 16 16 0 0 0 32 0 v -90" fill="none" stroke="#7fa8c9" stroke-width="3"/>`;
  s += `<line x1="${mx}" y1="${my + 90 - dh}" x2="${mx}" y2="${my + 90}" stroke="#8cc9e8" stroke-width="5" opacity=".9"/>`;
  s += `<line x1="${mx + 32}" y1="${my + 90 - dh * 0.7}" x2="${mx + 32}" y2="${my + 90}" stroke="#8cc9e8" stroke-width="5" opacity=".9"/>`;
  s += `<text x="${mx + 40}" y="${my + 30}" font-size="11" fill="#4d7f9e">液面差 ${c.kPa} kPa</text>`;
  s += `<line x1="${mx}" y1="${my}" x2="${bx + bw - 20}" y2="${py}" stroke="#8aa6bf" stroke-width="2"/>`;
  /* 探头 */
  s += `<circle cx="${bx + bw - 20}" cy="${py}" r="8" fill="#f7fbff" stroke="#4a6b8a" stroke-width="2"/>`;
  if (M.act.side) s += ARROW(bx + bw - 20, py, bx + bw - 60, py, '#e0557a', 2);
  else s += ARROW(bx + bw - 20, py, bx + bw - 20, py + 30, '#e0557a', 2);
  s += `<text x="${bx + 26}" y="${py + 4}" font-size="11" fill="#4d7f9e">h = ${c.h} m</text>`;
  s += `<text x="310" y="${byy + bh + 40}" text-anchor="middle" font-size="13" fill="#2f6fed">p = ρgh = ${c.kPa} kPa</text>`;
  s += `<text x="310" y="${byy + bh + 64}" text-anchor="middle" font-size="12" fill="#566a86">` +
    (M.act.lower ? (M.act.side ? '同一深度各方向压强相等' : '深度越深，压强越大') : '点操作栏「把探头放入液体」') + '</text>';
  s += `<text class="mch-cap" x="24" y="36" font-size="12" fill="#7b8ba4">液体压强只与液体密度和深度有关：p = ρgh</text>`;
  return s;
}

/* ---------- v5.86 场景：功和功率 / 机械能 / 连通器 ---------- */
function workScene(c) {
  const groundY = 440, topY = 170, bx = 360;
  const done = !!M.act.lift;
  const boxY = done ? topY - 46 : groundY - 46;
  let s = `<line x1="60" y1="${groundY}" x2="560" y2="${groundY}" stroke="#8aa6bf" stroke-width="3"/>`;
  /* 高度标尺 + 目标高度虚线 */
  s += `<line x1="120" y1="${groundY}" x2="120" y2="${topY}" stroke="#94aec7" stroke-dasharray="4 3"/>`;
  s += `<line x1="112" y1="${topY}" x2="430" y2="${topY}" stroke="#e05555" stroke-dasharray="5 4"/>`;
  s += `<text x="118" y="${topY - 8}" font-size="11" fill="#e05555">目标高度</text>`;
  s += `<text x="126" y="${(groundY + topY) / 2}" font-size="11.5" fill="#5c7288">h = ${c.h} m</text>`;
  /* 物体 */
  s += `<rect x="${bx - 34}" y="${boxY}" width="68" height="46" rx="5" fill="#c2b49b" stroke="#8b6f4e" stroke-width="1.8"/>`;
  s += `<text x="${bx}" y="${boxY + 28}" text-anchor="middle" font-size="12" fill="#5b4630">${M.p.m} kg</text>`;
  if (done) {
    s += ARROW(bx, boxY - 8, bx, boxY - 56, '#2f6fed');
    s += `<text x="${bx + 12}" y="${boxY - 24}" font-size="11" fill="#2f6fed">F = G = ${c.G} N</text>`;
    s += `<text x="${bx + 26}" y="${boxY + 74}" font-size="11" fill="#7b8ba4">用时 ${c.t} s</text>`;
  } else {
    s += `<text x="${bx}" y="${boxY - 14}" text-anchor="middle" font-size="12" fill="#9aa8bc">点操作栏「匀速提升物体」</text>`;
  }
  /* 右下：W 与 P 两个读数块 */
  const rx = 430, ry = 250;
  s += `<rect x="${rx}" y="${ry}" width="120" height="52" rx="8" fill="#eef4fb" stroke="#9fc2ea"/>`;
  s += `<text x="${rx + 60}" y="${ry + 22}" text-anchor="middle" font-size="11" fill="#5c7288">做功 W = Gh</text>`;
  s += `<text x="${rx + 60}" y="${ry + 42}" text-anchor="middle" font-size="15" fill="#2f6fed">${c.W} J</text>`;
  s += `<rect x="${rx}" y="${ry + 64}" width="120" height="52" rx="8" fill="#eef9f0" stroke="#7fc98f"/>`;
  s += `<text x="${rx + 60}" y="${ry + 86}" text-anchor="middle" font-size="11" fill="#4f7a5c">功率 P = W/t</text>`;
  s += `<text x="${rx + 60}" y="${ry + 106}" text-anchor="middle" font-size="15" fill="#1f9d55">${c.P} W</text>`;
  s += `<text x="310" y="${groundY + 40}" text-anchor="middle" font-size="12" fill="#566a86">` +
    (done ? ('提升 ' + c.h + ' m：W = ' + c.G + '×' + c.h + ' = ' + c.W + ' J，P = ' + c.W + '÷' + c.t + ' = ' + c.P + ' W')
      : '做功要有力、还要在力的方向上移动距离') + '</text>';
  s += `<text class="mch-cap" x="24" y="36" font-size="12" fill="#7b8ba4">W = Fs；P = W/t，功率表示做功快慢</text>`;
  return s;
}

function energyScene(c) {
  const bx = 100, by = 400, base = 240;
  const ratio = Math.max(0.15, Math.min(0.85, (c.h || 0.8) / 1.6));
  const topY = by - base * ratio;
  const done = !!M.act.release;
  let s = `<polygon points="${bx},${by} ${bx + base},${by} ${bx},${topY}" fill="#dfe9f4" stroke="#7fa8c9" stroke-width="2"/>`;
  s += `<line x1="${bx - 30}" y1="${by}" x2="${bx + base + 70}" y2="${by}" stroke="#8aa6bf" stroke-width="3"/>`;
  s += `<line x1="${bx - 16}" y1="${by}" x2="${bx - 16}" y2="${topY}" stroke="#94aec7" stroke-dasharray="4 3"/>`;
  s += `<text x="${bx - 22}" y="${(by + topY) / 2}" text-anchor="end" font-size="11" fill="#5c7288">h = ${c.h} m</text>`;
  /* 小球：起始在顶端，释放后滚到地面右端 */
  const ballR = 13;
  const cx2 = done ? bx + base + 34 : bx + 16;
  const cy2 = done ? by - ballR : topY - ballR + 2;
  s += `<circle cx="${cx2}" cy="${cy2}" r="${ballR}" fill="#e8a13a" stroke="#b9772a" stroke-width="1.6"/>`;
  s += `<text x="${cx2}" y="${cy2 + 4}" text-anchor="middle" font-size="10" fill="#7a4d12">m</text>`;
  if (done) {
    s += ARROW(cx2 + ballR + 4, cy2, cx2 + ballR + 40, cy2, '#2f6fed');
    s += `<text x="${cx2 - 6}" y="${cy2 - 22}" font-size="11" fill="#2f6fed">v = ${c.v} m/s</text>`;
  }
  /* 能量柱：Ep（蓝）与 Ek（绿） */
  const barX = 470, barBase = 390, barMax = 140;
  const maxE = Math.max(c.Ep, 0.001);
  const hh = v => Math.max(3, v / maxE * barMax);
  s += `<line x1="${barX - 8}" y1="${barBase}" x2="${barX + 96}" y2="${barBase}" stroke="#c9d8e6"/>`;
  const epNow = done ? 0 : c.Ep, ekNow = done ? c.Ek : 0;
  s += `<rect x="${barX}" y="${barBase - hh(epNow)}" width="34" height="${hh(epNow)}" fill="#9fc2ea" stroke="#3f7fd0"/>`;
  s += `<text x="${barX + 17}" y="${barBase + 16}" text-anchor="middle" font-size="10.5" fill="#3f7fd0">Ep</text>`;
  s += `<rect x="${barX + 52}" y="${barBase - hh(ekNow)}" width="34" height="${hh(ekNow)}" fill="#7fc98f" stroke="#3f9d5a"/>`;
  s += `<text x="${barX + 69}" y="${barBase + 16}" text-anchor="middle" font-size="10.5" fill="#3f9d5a">Ek</text>`;
  s += `<text x="${barX + 43}" y="${barBase - barMax - 14}" text-anchor="middle" font-size="11" fill="#5c7288">` +
    (done ? 'Ek = ' + c.Ek + ' J' : 'Ep = ' + c.Ep + ' J') + '</text>';
  s += `<text x="${bx + base / 2 - 30}" y="${by + 42}" text-anchor="middle" font-size="12" fill="${done ? (c.lost > 0 ? '#c47f00' : '#1f9d55') : '#9aa8bc'}">` +
    (done
      ? (c.lost > 0
        ? ('有阻力：损失 ' + c.lost + ' J，机械能不守恒（Ek = ' + c.Ek + ' J）')
        : ('无阻力：Ep 全部转成 Ek，机械能守恒（½mv² = mgh）'))
      : '点操作栏「释放小球」') + '</text>';
  s += `<text class="mch-cap" x="24" y="36" font-size="12" fill="#7b8ba4">Ep = mgh；Ek = ½mv²；只有动能与势能相互转化时机械能守恒</text>`;
  return s;
}

function connectScene(c) {
  /* 三个粗细不同、高低不同的容器，底部用一根横管连通 */
  const baseY = 430, pipeTop = 400;
  const cups = [
    { x: 130, w: 74, top: 140 },
    { x: 250, w: 110, top: 120 },
    { x: 410, w: 56, top: 150 }
  ];
  const pipeX = cups[0].x + 8, pipeW = cups[2].x + cups[2].w - 8 - pipeX;
  const levelH = Math.min(200, 40 + (c.h || 0.3) * 400);
  const lvY = baseY - 24 - levelH;
  const filled = !!M.act.pour, same = !!M.act.settle;
  let s = '';
  /* 管与容器外壳（先画外框，再灌液体） */
  s += `<rect x="${pipeX}" y="${pipeTop}" width="${pipeW}" height="${baseY - pipeTop}" fill="#ffffff" stroke="#7fa8c9" stroke-width="2"/>`;
  cups.forEach(cp => {
    s += `<rect x="${cp.x}" y="${cp.top}" width="${cp.w}" height="${baseY - cp.top}" rx="4" fill="#ffffff" stroke="#7fa8c9" stroke-width="2"/>`;
  });
  if (filled) {
    /* 液面：静止时三容器同高；未静止时左高右低，示意仍在流动 */
    cups.forEach((cp, i) => {
      const yTop = same ? lvY : Math.max(cp.top + 6, lvY - 26 + i * 26);
      s += `<rect x="${cp.x + 2}" y="${yTop}" width="${cp.w - 4}" height="${baseY - yTop - 2}" fill="#a9d6f0"/>`;
      s += `<line x1="${cp.x + 2}" y1="${yTop}" x2="${cp.x + cp.w - 2}" y2="${yTop}" stroke="#5d9dc4" stroke-width="2"/>`;
    });
    const pipeLvY = same ? lvY : lvY + 40;
    s += `<rect x="${pipeX + 2}" y="${Math.max(pipeTop + 2, pipeLvY)}" width="${pipeW - 4}" height="${baseY - Math.max(pipeTop + 2, pipeLvY) - 2}" fill="#a9d6f0"/>`;
    if (same) {
      s += `<line x1="${cups[0].x - 30}" y1="${lvY}" x2="${cups[2].x + cups[2].w + 30}" y2="${lvY}" stroke="#e05555" stroke-dasharray="6 4" stroke-width="1.6"/>`;
      s += `<text x="${cups[0].x - 34}" y="${lvY + 4}" text-anchor="end" font-size="11" fill="#e05555">同一水平面</text>`;
      s += `<text x="${cups[1].x + cups[1].w / 2}" y="${lvY - 12}" text-anchor="middle" font-size="11" fill="#4d7f9e">h = ${c.h} m</text>`;
    }
  }
  s += `<text x="310" y="${baseY + 54}" text-anchor="middle" font-size="12" fill="${same ? '#1f9d55' : (filled ? '#c47f00' : '#9aa8bc')}">` +
    (!filled ? '点操作栏「向左侧容器倒水」'
      : (same
        ? ('静止后三个容器液面总相平：底部压强都是 ρgh = ' + c.kPa + ' kPa')
        : '水还在流动，各容器液面尚未稳定')) + '</text>';
  s += `<text class="mch-cap" x="24" y="36" font-size="12" fill="#7b8ba4">连通器：同种液体、静止时各容器液面相平（茶壶、锅炉水位计、船闸）</text>`;
  return s;
}

export function mechSVG() {
  const c = mechCalc();
  const scene = M.model === 'hook' ? hookScene(c)
    : M.model === 'lever' ? leverScene(c)
      : M.model === 'pulley' ? pulleyScene(c)
        : M.model === 'buoy' ? buoyScene(c)
          : M.model === 'friction' ? frictionScene(c)
            : M.model === 'incline' ? inclineScene(c)
              : M.model === 'pressure' ? pressureScene(c)
                : M.model === 'liquid' ? liquidScene(c)
                  : M.model === 'work' ? workScene(c)
                    : M.model === 'energy' ? energyScene(c)
                      : connectScene(c);
  return `<rect x="0" y="0" width="620" height="520" fill="none"/>` + scene;
}
