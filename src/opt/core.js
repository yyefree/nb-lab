/* opt/core.js — 光与热实验台（v5.87 光现象 + 透镜；v5.97 追加影子/色散/凹透镜/全反射 + 四个热学模型）
   与力学同样是「参数化实验装置」：右侧调参数（入射角、焦距、物距…），
   画布按模型实时重绘光路，读数由几何/公式给出，操作按钮推进实验动作（发光/观察/记录）。
   本批覆盖 5 个模型：光的反射、平面镜成像、光的折射、凸透镜成像、小孔成像。 */

export const O = {
  model: 'reflect',
  p: {},
  act: {},
  rows: [],
  t: 0
};

/* ---------------- 模型定义 ---------------- */
export const OPT = {
  reflect: {
    name: '光的反射', tag: '八年级上 · 光现象',
    desc: '一条入射光线射到平面镜上被反射：反射光线、入射光线分居法线两侧，反射角等于入射角。',
    params: [
      { k: 'inc', label: '入射角 i', unit: '°', min: 0, max: 80, step: 5, def: 40 }
    ],
    ops: [
      { id: 'emit', label: '发出一条入射光线' },
      { id: 'rec', label: '记录角度', rec: true }
    ]
  },
  mirror: {
    name: '平面镜成像', tag: '八年级上 · 光现象',
    desc: '蜡烛立在平面镜前：像与物到镜面距离相等、大小相等，是正立的虚像，镜后的像并不真实存在。',
    params: [
      { k: 'd', label: '物到镜面距离', unit: 'm', min: 0.2, max: 1.5, step: 0.1, def: 0.5 },
      { k: 'h', label: '物体高度', unit: 'm', min: 0.1, max: 0.5, step: 0.05, def: 0.3 }
    ],
    ops: [
      { id: 'place', label: '把蜡烛立在镜前' },
      { id: 'look', label: '从镜前观察虚像' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  refract: {
    name: '光的折射', tag: '八年级上 · 光现象',
    desc: '光从空气斜射入水或玻璃时传播方向发生偏折：折射角小于入射角，入射角越大折射角也越大。',
    params: [
      { k: 'inc', label: '入射角 i', unit: '°', min: 0, max: 80, step: 5, def: 45 },
      { k: 'n', label: '介质折射率 n', unit: '', min: 1.3, max: 1.9, step: 0.05, def: 1.33 }
    ],
    ops: [
      { id: 'shine', label: '让光射到分界面' },
      { id: 'rec', label: '记录角度', rec: true }
    ]
  },
  lens: {
    name: '凸透镜成像', tag: '八年级上 · 透镜及其应用',
    desc: '移动蜡烛改变物距 u：u > 2f 成倒立缩小的实像，f < u < 2f 成倒立放大的实像，u < f 成正立放大的虚像。',
    params: [
      { k: 'f', label: '焦距 f', unit: 'cm', min: 5, max: 20, step: 1, def: 10 },
      { k: 'u', label: '物距 u', unit: 'cm', min: 4, max: 60, step: 1, def: 30 }
    ],
    ops: [
      { id: 'place', label: '放好蜡烛、透镜与光屏' },
      { id: 'adjust', label: '移动光屏找到清晰的像' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  pinhole: {
    name: '小孔成像', tag: '八年级上 · 光现象',
    desc: '光在同种均匀介质中沿直线传播：烛焰的光穿过小孔在光屏上形成倒立的实像，像高 = 物高 × 像距/物距。',
    params: [
      { k: 'H', label: '烛焰高度 H', unit: 'cm', min: 2, max: 8, step: 0.5, def: 4 },
      { k: 'u', label: '物到小孔距离 u', unit: 'cm', min: 5, max: 40, step: 1, def: 15 },
      { k: 'v', label: '光屏到小孔距离 v', unit: 'cm', min: 5, max: 40, step: 1, def: 15 }
    ],
    ops: [
      { id: 'light', label: '点燃蜡烛' },
      { id: 'observe', label: '看光屏上的像' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  /* ---- v5.97 新增：光（影子 / 色散 / 凹透镜 / 全反射）---- */
  shadow: {
    name: '光的直线传播与影子', tag: '八年级上 · 光现象',
    desc: '点光源发出的光沿直线传播，被不透明物体挡住的部分在后面形成影子：物体越大、光源越近、光屏越远，影子越大。',
    params: [
      { k: 'H', label: '物体高度 H', unit: 'cm', min: 2, max: 10, step: 0.5, def: 4 },
      { k: 'u', label: '光源到物体距离 u', unit: 'cm', min: 10, max: 50, step: 1, def: 20 },
      { k: 'v', label: '物体到光屏距离 v', unit: 'cm', min: 10, max: 60, step: 1, def: 20 }
    ],
    ops: [
      { id: 'light', label: '打开点光源' },
      { id: 'screen', label: '在物体后放光屏' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  disperse: {
    name: '光的色散', tag: '八年级上 · 光现象',
    desc: '白光斜射入三棱镜后分解成红、橙、黄、绿、蓝、靛、紫七色光：玻璃对紫光的折射率最大，紫光偏折最厉害。',
    params: [
      { k: 'inc', label: '入射角 i', unit: '°', min: 20, max: 70, step: 5, def: 50 }
    ],
    ops: [
      { id: 'shine', label: '让白光射入三棱镜' },
      { id: 'screen', label: '看光屏上的彩色光带' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  concave: {
    name: '凹透镜成像', tag: '八年级上 · 透镜及其应用',
    desc: '凹透镜对光有发散作用：无论物体放在哪里，都成正立、缩小的虚像，且像与物在同侧——近视眼镜就是凹透镜。',
    params: [
      { k: 'f', label: '焦距 f（凹透镜）', unit: 'cm', min: 5, max: 20, step: 1, def: 10 },
      { k: 'u', label: '物距 u', unit: 'cm', min: 4, max: 60, step: 1, def: 20 }
    ],
    ops: [
      { id: 'place', label: '放好蜡烛与凹透镜' },
      { id: 'look', label: '透过凹透镜看像' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  totrefl: {
    name: '全反射与临界角', tag: '八年级上 · 光现象',
    desc: '光从水或玻璃射向空气时，入射角大于临界角 C，折射光完全消失，光全部被反射回原介质——光导纤维就靠它。',
    params: [
      { k: 'inc', label: '入射角 i', unit: '°', min: 0, max: 85, step: 5, def: 30 },
      { k: 'n', label: '介质折射率 n', unit: '', min: 1.3, max: 2.0, step: 0.05, def: 1.5 }
    ],
    ops: [
      { id: 'shine', label: '让光从介质射向空气' },
      { id: 'rec', label: '记录角度', rec: true }
    ]
  },
  /* ---- v5.97 新增：热（温度计 / 熔化 / 沸腾 / 热平衡）---- */
  thermo: {
    name: '温度计的使用', tag: '八年级上 · 物态变化',
    desc: '温度计靠液体热胀冷缩工作：读数时视线要与液柱上表面相平，且不能把温度计当搅拌棒、不能离开被测液体读数。',
    params: [
      { k: 't', label: '被测液体温度', unit: '℃', min: -20, max: 110, step: 1, def: 20 }
    ],
    ops: [
      { id: 'insert', label: '把温度计插入液体' },
      { id: 'read', label: '平视读出温度' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  melt: {
    name: '晶体熔化时温度不变', tag: '八年级上 · 物态变化',
    desc: '海波（硫代硫酸钠）是晶体，熔点 48 ℃：加热到熔点后继续吸热，温度却停在 48 ℃ 不变，直到全部熔化完才继续升温。',
    params: [
      { k: 'tt', label: '加热时间 t', unit: 'min', min: 0, max: 12, step: 0.5, def: 0 }
    ],
    ops: [
      { id: 'heat', label: '开始加热' },
      { id: 'observe', label: '观察温度与状态' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  boil: {
    name: '水沸腾时温度不变', tag: '八年级上 · 物态变化',
    desc: '水沸腾时不断吸热，温度却保持在沸点 100 ℃ 不变；沸腾在液体内部和表面同时发生，比蒸发剧烈得多。',
    params: [
      { k: 'tt', label: '加热时间 t', unit: 'min', min: 0, max: 12, step: 0.5, def: 0 },
      { k: 'p', label: '液面气压', unit: '标准大气压', min: 0.8, max: 1.2, step: 0.05, def: 1 }
    ],
    ops: [
      { id: 'heat', label: '给水加热' },
      { id: 'observe', label: '观察气泡与温度' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  heatmix: {
    name: '热平衡：冷热水混合', tag: '九年级上 · 内能',
    desc: '高温物体放出的热量等于低温物体吸收的热量（不计损失）：同种液体混合后的末温由质量与初温共同决定。',
    params: [
      { k: 'm1', label: '热水质量 m₁', unit: 'g', min: 50, max: 300, step: 10, def: 100 },
      { k: 't1', label: '热水初温 t₁', unit: '℃', min: 30, max: 90, step: 1, def: 80 },
      { k: 'm2', label: '冷水质量 m₂', unit: 'g', min: 50, max: 300, step: 10, def: 100 },
      { k: 't2', label: '冷水初温 t₂', unit: '℃', min: 0, max: 30, step: 1, def: 20 }
    ],
    ops: [
      { id: 'mix', label: '把冷水倒入热水' },
      { id: 'read', label: '读混合后的末温' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  }
};

/* ---------------- 参数与状态 ---------------- */
function optDefaults(model) {
  const spec = OPT[model] || OPT.reflect;
  const p = {};
  spec.params.forEach(o => { p[o.k] = o.def; });
  return p;
}
export function optSet(model, patch) {
  if (!OPT[model]) return false;
  O.model = model;
  O.p = Object.assign(optDefaults(model), patch || {});
  O.act = {};
  ORENDER(); return true;
}
export function optParam(k, v) {
  if (!(k in O.p)) return;
  const cur = OPT[O.model] || OPT.reflect;
  const o = cur.params.find(x => x.k === k);
  let val = Number(v);
  if (!isFinite(val)) return;
  if (o) val = Math.min(o.max, Math.max(o.min, val));
  O.p[k] = val;
  ORENDER();
}
export function optAct(id) {
  const spec = OPT[O.model];
  const op = spec.ops.find(o => o.id === id);
  if (!op) return null;
  if (op.rec) return optRecord();
  O.act[id] = (O.act[id] || 0) + 1;
  /* 动作联动：观察虚像前必须先把蜡烛立起来；看像前必须已发光 */
  if (id === 'look' && !O.act.place) O.act.place = 1;
  if (id === 'adjust' && !O.act.place) O.act.place = 1;
  if (id === 'observe' && !O.act.light) O.act.light = 1;
  /* v5.98：熔化 / 沸腾的「加热」按钮要真正推进加热时间 t（每次 +0.5 min，与滑条步长一致），
     原来只点亮酒精灯、t 一直停在 0，学生连点十几次温度也不动，被判成按钮失效 */
  if (id === 'heat' && (O.model === 'melt' || O.model === 'boil')) {
    const sp = spec.params.find(x => x.k === 'tt');
    const step = sp ? sp.step : 0.5, mx = sp ? sp.max : 12;
    const cur = Number(O.p.tt) || 0;
    O.p.tt = Math.min(mx, Math.max(0, Math.round((cur + step) * 100) / 100));
  }
  ORENDER();
  return true;
}
export function optReset(model) { optSet(model || O.model, {}); O.rows = []; }

/* ---------------- 计算与读数 ---------------- */
const q2 = v => Math.round(v * 100) / 100;
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

/* 凸透镜成像公式：1/f = 1/u + 1/v → v = uf/(u−f) */
function lensImage(f, u) {
  if (!(f > 0) || !(u > 0)) return { v: 0, mag: 0, real: false, none: true, inv: false, big: false };
  if (Math.abs(u - f) < 1e-6) return { v: Infinity, mag: Infinity, real: false, none: true, inv: false, big: false };
  const v = u * f / (u - f);
  const mag = Math.abs(v / u);
  const real = v > 0;
  return { v: q2(v), mag: q2(mag), real, none: false, inv: real, big: mag > 1.02, small: mag < 0.98 };
}

export function optCalc() {
  const p = O.p, a = O.act, m = O.model;
  if (m === 'reflect') {
    const inc = p.inc || 0;
    return { inc: q2(inc), ref: q2(inc), sum: q2(inc * 2), norm: inc === 0 };
  }
  if (m === 'mirror') {
    const d = p.d || 0, h = p.h || 0;
    return { d: q2(d), dh: q2(d), h: q2(h), hh: q2(h), equal: true };
  }
  if (m === 'refract') {
    const inc = p.inc || 0, n = p.n || 1.33;
    const s = Math.sin(rad(inc)) / n;
    const r = deg(Math.asin(Math.min(1, s)));
    return { inc: q2(inc), ref: q2(r), n: q2(n), dev: q2(inc - r), smaller: r < inc || inc === 0 };
  }
  if (m === 'lens') {
    const f = p.f || 10, u = p.u || 30;
    const im = lensImage(f, u);
    const kind = im.none ? '不成像' :
      (im.real ? '倒立' + (im.big ? '放大' : (im.small ? '缩小' : '等大')) + '的实像'
        : '正立放大的虚像');
    return {
      f: q2(f), u: q2(u), v: im.none ? 0 : Math.abs(im.v), mag: im.none ? 0 : im.mag,
      real: im.real, none: im.none, kind,
      zone: u > 2 * f ? 'u > 2f' : (Math.abs(u - 2 * f) < 0.5 ? 'u = 2f' : (u > f ? 'f < u < 2f' : 'u < f'))
    };
  }
  /* ---- v5.97 光：影子 / 色散 / 凹透镜 / 全反射 ---- */
  if (m === 'shadow') {
    const H = p.H || 4, u = p.u || 20, v = p.v || 20;
    const L = q2(H * (u + v) / Math.max(0.1, u));
    return { H: q2(H), u: q2(u), v: q2(v), L, ratio: q2(L / Math.max(0.1, H)) };
  }
  if (m === 'disperse') {
    const inc = p.inc || 50;
    const s = Math.sin(rad(inc));
    const rR = deg(Math.asin(Math.min(1, s / 1.51)));   /* 红光：玻璃折射率最小 */
    const rV = deg(Math.asin(Math.min(1, s / 1.53)));   /* 紫光：折射率最大 */
    return { inc: q2(inc), rred: q2(rR), rviolet: q2(rV), spread: q2(rR - rV) };  /* spread = 紫光比红光多偏折的角度 */
  }
  if (m === 'concave') {
    const f = p.f || 10, u = p.u || 20;
    const v = f * u / (u + f);                 /* 凹透镜：f 取负 → |v| = fu/(u+f)，恒为虚像 */
    return { f: q2(f), u: q2(u), v: q2(v), mag: q2(v / Math.max(0.1, u)), kind: '正立缩小的虚像', virtual: true };
  }
  if (m === 'totrefl') {
    const inc = p.inc || 30, n = p.n || 1.5;
    const cc = deg(Math.asin(Math.min(1, 1 / n)));        /* 临界角 C = arcsin(1/n) */
    const tot = inc > cc + 0.2;
    const s = Math.sin(rad(inc)) * n;
    const refr = tot ? null : q2(deg(Math.asin(Math.min(1, s))));
    return { inc: q2(inc), n: q2(n), crit: q2(cc), tot, refr, note: tot ? '全反射：无折射光' : '折射 + 反射同时存在' };
  }
  /* ---- v5.97 热：温度计 / 熔化 / 沸腾 / 热平衡 ---- */
  if (m === 'thermo') {
    const t = p.t === undefined ? 20 : p.t;
    return { t: q2(t), ratio: q2((t + 20) / 130), range: [-20, 110] };
  }
  if (m === 'melt') {
    const tt = p.tt || 0;
    let t, state, heat;
    if (tt < 2) { t = 20 + 14 * tt; state = '固态（升温）'; heat = '吸热，温度升高'; }
    else if (tt <= 8) { t = 48; state = '固液共存（熔化中）'; heat = '继续吸热，温度保持 48 ℃ 不变'; }
    else { t = 48 + 8 * (tt - 8); state = '液态（升温）'; heat = '吸热，温度升高'; }
    return { tt: q2(tt), t: q2(t), state, heat, meltPoint: 48, plateau: tt >= 2 && tt <= 8 };
  }
  if (m === 'boil') {
    const tt = p.tt || 0, pa = p.p === undefined ? 1 : p.p;
    const bp = q2(100 + (pa - 1) * 100);       /* 气压每高 0.1 atm 沸点约升 10 ℃ 的粗略教学模型 */
    const t = Math.min(bp, 20 + 10 * tt);
    const boiling = t >= bp - 0.01;
    return { tt: q2(tt), t: q2(t), bp, boiling, state: boiling ? '沸腾（温度不变）' : '升温' };
  }
  if (m === 'pinhole') {
    const H = p.H || 4, u = p.u || 15, v = p.v || 15;
    const hi = H * v / Math.max(0.1, u);
    return { H: q2(H), u: q2(u), v: q2(v), hi: q2(hi), ratio: q2(v / Math.max(0.1, u)), inverted: true };
  }
  /* heatmix（兜底：其余模型都在上面显式判断过） */
  const m1 = p.m1 || 100, t1 = p.t1 === undefined ? 80 : p.t1, m2 = p.m2 || 100, t2 = p.t2 === undefined ? 20 : p.t2;
  const tmix = (m1 * t1 + m2 * t2) / Math.max(1, m1 + m2);
  const q1 = q2(m1 * 4.2 * (t1 - tmix) / 1000);   /* 热水放热 Q放 = cmΔt（kJ） */
  const q2v = q2(m2 * 4.2 * (tmix - t2) / 1000);  /* 冷水吸热 */
  return { m1: q2(m1), t1: q2(t1), m2: q2(m2), t2: q2(t2), tmix: q2(tmix), qout: q1, qin: q2v };
}

export function optReadout() {
  const c = optCalc(), m = O.model;
  if (m === 'reflect') return [
    { label: '入射角 i', v: c.inc, u: '°' },
    { label: '反射角 r', v: c.ref, u: '°' },
    { label: 'i 与 r 的关系', v: c.inc === 0 ? '沿法线返回' : 'r = i', u: '', hi: true }
  ];
  if (m === 'mirror') return [
    { label: '物到镜面 d', v: c.d, u: 'm' },
    { label: '像到镜面 d′', v: c.dh, u: 'm' },
    { label: '像高 h′（虚像）', v: c.hh, u: 'm', hi: true }
  ];
  if (m === 'refract') return [
    { label: '入射角 i', v: c.inc, u: '°' },
    { label: '折射角 r', v: c.ref, u: '°' },
    { label: 'r < i（偏折）', v: c.smaller ? '✓' : '✗', u: '', hi: true }
  ];
  if (m === 'lens') return [
    { label: '物距 u', v: c.u, u: 'cm' },
    { label: '像距 v', v: c.v, u: 'cm' },
    { label: '像的性质', v: c.kind, u: '', hi: true }
  ];
  /* ---- v5.97 新增模型的读数卡 ---- */
  if (m === 'shadow') return [
    { label: '物体高度 H', v: c.H, u: 'cm' },
    { label: '光源距 u / 屏距 v', v: c.u + ' / ' + c.v, u: 'cm' },
    { label: '影长 L（= H(u+v)/u）', v: c.L, u: 'cm', hi: true }
  ];
  if (m === 'disperse') return [
    { label: '入射角 i', v: c.inc, u: '°' },
    { label: '红光折射角', v: c.rred, u: '°' },
    { label: '紫光折射角', v: c.rviolet, u: '°' },
    { label: '紫光比红光多偏折', v: c.spread, u: '°', hi: true }
  ];
  if (m === 'concave') return [
    { label: '焦距 f', v: c.f, u: 'cm' },
    { label: '物距 u / 像距 v', v: c.u + ' / ' + c.v, u: 'cm' },
    { label: '放大率（< 1）', v: c.mag, u: '' },
    { label: '像的性质', v: c.kind, u: '', hi: true }
  ];
  if (m === 'totrefl') return [
    { label: '入射角 i', v: c.inc, u: '°' },
    { label: '临界角 C（arcsin 1/n）', v: c.crit, u: '°' },
    { label: '折射角', v: c.tot ? '无（全反射）' : c.refr, u: c.tot ? '' : '°' },
    { label: '现象', v: c.note, u: '', hi: true }
  ];
  if (m === 'thermo') return [
    { label: '液柱高度占比', v: Math.round(c.ratio * 100), u: '%' },
    { label: '量程', v: c.range[0] + ' ~ ' + c.range[1], u: '℃' },
    { label: '平视读数', v: c.t, u: '℃', hi: true }
  ];
  if (m === 'melt') return [
    { label: '加热时间 t', v: c.tt, u: 'min' },
    { label: '温度', v: c.t, u: '℃' },
    { label: '状态', v: c.state, u: '' },
    { label: '吸放热情况', v: c.heat, u: '', hi: true }
  ];
  if (m === 'boil') return [
    { label: '加热时间 t', v: c.tt, u: 'min' },
    { label: '温度', v: c.t, u: '℃' },
    { label: '沸点（当前气压）', v: c.bp, u: '℃' },
    { label: '状态', v: c.state, u: '', hi: true }
  ];
  if (m === 'heatmix') return [
    { label: '热水 m₁ / t₁', v: c.m1 + ' g / ' + c.t1, u: '℃' },
    { label: '冷水 m₂ / t₂', v: c.m2 + ' g / ' + c.t2, u: '℃' },
    { label: '热水放热 Q放', v: c.qout, u: 'kJ' },
    { label: '冷水吸热 Q吸', v: c.qin, u: 'kJ' },
    { label: '混合末温 t', v: c.tmix, u: '℃', hi: true }
  ];
  return [
    { label: '物高 H', v: c.H, u: 'cm' },
    { label: '物距 u / 像距 v', v: c.u + ' / ' + c.v, u: 'cm' },
    { label: '像高 h′（倒立实像）', v: c.hi, u: 'cm', hi: true }
  ];
}

/* ---------------- 数据记录 ---------------- */
export function optRecord() {
  const c = optCalc();
  const name = (OPT[O.model] || {}).name || '';
  O.rows.push(Object.assign({ model: O.model, name, at: Date.now() }, c));
  ORENDER();
  return { name };
}
export function optClearRows() { O.rows = []; ORENDER(); }
export function optCSV() {
  if (!O.rows.length) return '';
  const head = '序号,实验,读数\n';
  return '\ufeff' + head + O.rows.map((r, i) => (i + 1) + ',' + r.name + ',' + optRowText(r).replace(/,/g, '，')).join('\n');
}
export function optRowText(r) {
  if (r.model === 'reflect') return 'i=' + r.inc + '° · r=' + r.ref + '°';
  if (r.model === 'mirror') return 'd=' + r.d + 'm · d′=' + r.dh + 'm · h=h′=' + r.hh + 'm';
  if (r.model === 'refract') return 'i=' + r.inc + '° · r=' + r.ref + '° · n=' + r.n;
  if (r.model === 'lens') return 'u=' + r.u + 'cm · v=' + r.v + 'cm · ' + r.kind;
  /* v5.97 新增模型 */
  if (r.model === 'shadow') return 'H=' + r.H + 'cm · u=' + r.u + 'cm · v=' + r.v + 'cm · 影长=' + r.L + 'cm';
  if (r.model === 'disperse') return 'i=' + r.inc + '° · 红光=' + r.rred + '° · 紫光=' + r.rviolet + '°';
  if (r.model === 'concave') return 'u=' + r.u + 'cm · f=' + r.f + 'cm · 虚像距=' + r.v + 'cm · 放大' + r.mag + '倍';
  if (r.model === 'totrefl') return 'i=' + r.inc + '° · 临界角=' + r.crit + '° · ' + (r.tot ? '全反射' : '有折射');
  if (r.model === 'thermo') return '读数=' + r.t + '℃';
  if (r.model === 'melt') return 't=' + r.tt + 'min · ' + r.t + '℃ · ' + r.state;
  if (r.model === 'boil') return 't=' + r.tt + 'min · ' + r.t + '℃ · ' + r.state;
  if (r.model === 'heatmix') return 'm₁=' + r.m1 + 'g@' + r.t1 + '℃ + m₂=' + r.m2 + 'g@' + r.t2 + '℃ → ' + r.tmix + '℃';
  return 'H=' + r.H + 'cm · u=' + r.u + 'cm · v=' + r.v + 'cm · h′=' + r.hi + 'cm';
}

/* ---------------- 画布（620×520） ---------------- */
let ORENDER = () => { };
export function optSetRenderer(fn) { ORENDER = fn || (() => { }); }

const oText = (x, y, s, o) => {
  o = o || {};
  return '<text x="' + x + '" y="' + y + '" fill="' + (o.fill || '#5b6c86') + '" font-size="' + (o.size || 13) +
    '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + (o.weight ? ' font-weight="' + o.weight + '"' : '') +
    (o.style ? ' style="' + o.style + '"' : '') + '>' + s + '</text>';
};
const oArrow = (x1, y1, x2, y2, color, w) =>
  '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color +
  '" stroke-width="' + (w || 2.5) + '" stroke-linecap="round" marker-end="url(#ah-' + color.replace('#', '') + ')"/>';
const ODEFS = ['#e8543f', '#2f8f4e', '#3f8cff', '#8a5cf6', '#e0a020'].map(c =>
  '<marker id="ah-' + c.replace('#', '') + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">' +
  '<path d="M0 0 L10 5 L0 10 z" fill="' + c + '"/></marker>').join('');

function svgOpen() {
  return '<defs>' + ODEFS + '</defs>' +
    '<rect x="0" y="0" width="620" height="520" fill="none"/>';
}
/* 法线：虚线 + 直角符号 */
function oNormal(x, y1, y2) {
  return '<line x1="' + x + '" y1="' + y1 + '" x2="' + x + '" y2="' + y2 + '" stroke="#9aa8bb"' +
    ' stroke-width="1.6" stroke-dasharray="7 6"/>';
}

function reflectScene() {
  const c = optCalc();
  const ox = 310, oy = 386, L = 240;
  const i = c.inc, ic = '#e8543f', rc = '#2f8f4e';
  const dx = Math.sin(rad(i)) * L, dy = Math.cos(rad(i)) * L;
  const si = Math.sin(rad(i)), ci = Math.cos(rad(i));
  let s = svgOpen();
  /* 镜面 + 背面斜线 */
  s += '<rect x="90" y="' + oy + '" width="440" height="14" fill="#cfe0f2" stroke="#8aa4c4"/>';
  for (let x = 96; x < 528; x += 14) {
    s += '<line x1="' + x + '" y1="' + (oy + 14) + '" x2="' + (x - 10) + '" y2="' + (oy + 26) + '" stroke="#b3c6dd" stroke-width="2"/>';
  }
  s += oNormal(ox, oy - L - 30, oy);
  s += oText(ox + 8, oy - L - 26, '法线', { size: 11.5, fill: '#8493a8' });
  s += oText(ox + 14, oy - 8, 'O', { size: 12, fill: '#5b6c86' });
  /* 入射光线（左上来） */
  s += oArrow(ox - dx, oy - dy, ox - 8 * si, oy - 8 * ci, ic, 2.6);
  /* 反射光线（右上走） */
  s += oArrow(ox + 8 * si, oy - 8 * ci, ox + dx, oy - dy, rc, 2.6);
  /* 角弧与标注 */
  if (i > 3) {
    const r1 = 58, r2 = 80;
    const a1 = -Math.PI / 2 - rad(i), a2 = -Math.PI / 2 + rad(i);
    s += '<path d="M' + (ox + r1 * Math.cos(a1)) + ' ' + (oy + r1 * Math.sin(a1)) + ' A' + r1 + ' ' + r1 + ' 0 0 0 ' + (ox + r1 * Math.cos(a2)) + ' ' + (oy + r1 * Math.sin(a2)) + '" fill="none" stroke="' + ic + '" stroke-width="1.4" opacity=".8"/>';
    s += '<path d="M' + (ox + r2 * Math.cos(a1)) + ' ' + (oy + r2 * Math.sin(a1)) + ' A' + r2 + ' ' + r2 + ' 0 0 1 ' + (ox + r2 * Math.cos(a2)) + ' ' + (oy + r2 * Math.sin(a2)) + '" fill="none" stroke="' + rc + '" stroke-width="1.4" opacity=".8"/>';
  }
  /* 标签沿各自光线外移，避免压在光线上 */
  const di = 0.70 * L;
  s += oText(ox - di * si - 22 * ci, oy - di * ci + 22 * si + 5, 'i = ' + c.inc + '°', { fill: ic, size: 13, anchor: 'end', weight: 600 });
  s += oText(ox + di * si + 22 * ci, oy - di * ci + 22 * si + 5, 'r = ' + c.ref + '°', { fill: rc, size: 13, weight: 600 });
  s += oText(310, 470, '反射角 r 总等于入射角 i，两条光线分居法线两侧、和法线在同一平面内', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  if (c.inc === 0) s += oText(310, 120, '垂直入射：入射角 0°，反射光线沿法线原路返回', { anchor: 'middle', size: 12.5, fill: '#8a5cf6' });
  return s;
}

function mirrorScene() {
  const c = optCalc();
  const mx = 310, top = 122, bot = 378;
  const SC = 110;                                  /* px / m */
  const hpx = Math.max(46, c.h * 240);
  const baseY = 378;
  const ox = Math.max(52, mx - c.d * SC), ix = mx + c.d * SC;
  const flameY = baseY - hpx;
  let s = svgOpen();
  /* 台面 */
  s += '<line x1="60" y1="' + baseY + '" x2="560" y2="' + baseY + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 镜面（立在台面上） */
  s += '<rect x="' + (mx - 5) + '" y="' + top + '" width="10" height="' + (bot - top) + '" fill="#dfeaf6" stroke="#8aa4c4"/>';
  for (let y = top + 4; y < bot - 4; y += 13) {
    s += '<line x1="' + (mx + 5) + '" y1="' + y + '" x2="' + (mx + 15) + '" y2="' + (y + 10) + '" stroke="#b3c6dd" stroke-width="1.8"/>';
  }
  s += oText(mx, top - 14, '平面镜', { anchor: 'middle', size: 12, fill: '#5b6c86' });
  if (!O.act.place) {
    s += oText(310, 250, '点操作栏「把蜡烛立在镜前」开始实验', { anchor: 'middle', size: 13, fill: '#8493a8' });
    return s;
  }
  /* 实物蜡烛 */
  s += '<rect x="' + (ox - 10) + '" y="' + flameY + '" width="20" height="' + hpx + '" rx="5" fill="#f6e4b8" stroke="#c9a86a"/>';
  s += '<path d="M' + ox + ' ' + (flameY - 22) + ' q8 10 0 20 q-8 -10 0 -20" fill="#f2a13c"/>';
  /* 虚像（镜后，虚线） */
  s += '<g opacity="' + (O.act.look ? '.95' : '.45') + '">' +
    '<rect x="' + (ix - 10) + '" y="' + flameY + '" width="20" height="' + hpx + '" rx="5" fill="none" stroke="#8a5cf6" stroke-width="1.8" stroke-dasharray="6 5"/>' +
    '<path d="M' + ix + ' ' + (flameY - 22) + ' q8 10 0 20 q-8 -10 0 -20" fill="none" stroke="#8a5cf6" stroke-width="1.6" stroke-dasharray="4 4"/></g>';
  /* 观察者与一条成像光路 */
  if (O.act.look) {
    const ex = Math.max(56, ox - 96), ey = Math.max(132, flameY - 96);
    const my = flameY + hpx * 0.55;
    s += '<line x1="' + (ox + 8) + '" y1="' + (flameY + 2) + '" x2="' + (mx - 6) + '" y2="' + my + '" stroke="#e8543f" stroke-width="1.8"/>';
    s += oArrow(mx - 4, my, ex + 10, ey + 9, '#e8543f', 1.8);
    s += '<line x1="' + (mx + 6) + '" y1="' + my + '" x2="' + ix + '" y2="' + (flameY + 2) + '" stroke="#e8543f" stroke-width="1.3" stroke-dasharray="5 4" opacity=".6"/>';
    s += '<circle cx="' + ex + '" cy="' + ey + '" r="7" fill="#fff" stroke="#3f8cff" stroke-width="2"/>';
    s += oText(ex, ey - 13, '眼睛', { anchor: 'middle', size: 11.5, fill: '#3f8cff' });
    s += oText(ix + 16, flameY + hpx * 0.8, '沿虚像方向射来', { size: 10.5, fill: '#b8923f' });
  }
  /* 物 / 像 标签 */
  s += oText(ox - 14, flameY - 4, '物', { anchor: 'end', size: 12.5, fill: '#8a6a30', weight: 600 });
  s += oText(ix, flameY - 34, '像（虚像）', { anchor: 'middle', size: 12.5, fill: '#8a5cf6', weight: 600 });
  /* 距离标注：左右各一条箭头，读数合并成一行，避免两个标签挤在一起 */
  const dy = baseY + 30;
  s += '<line x1="' + ox + '" y1="' + dy + '" x2="' + (mx - 2) + '" y2="' + dy + '" stroke="#3f8cff" stroke-width="1.6" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + (mx + 2) + '" y1="' + dy + '" x2="' + ix + '" y2="' + dy + '" stroke="#8a5cf6" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#ah-8a5cf6)" marker-start="url(#ah-8a5cf6)"/>';
  s += oText(310, dy + 22, 'd = ' + c.d + ' m　d′ = ' + c.dh + ' m（物像到镜面等距）', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  s += oText(310, 486, '像与物大小相等（h′ = ' + c.hh + ' m），是正立的虚像，不能用光屏承接', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  return s;
}

function refractScene() {
  const c = optCalc();
  const ox = 310, oy = 258, L = 210;
  const i = c.inc, r = c.ref;
  let s = svgOpen();
  /* 上方空气 / 下方介质 */
  s += '<rect x="54" y="' + oy + '" width="512" height="' + (452 - oy) + '" fill="#dceafb"/>';
  s += '<rect x="54" y="' + oy + '" width="512" height="' + (452 - oy) + '" fill="none" stroke="#a8c4e0"/>';
  s += '<line x1="34" y1="' + oy + '" x2="586" y2="' + oy + '" stroke="#7fa6cf" stroke-width="2.2"/>';
  s += oText(70, oy - 14, '空气', { size: 12.5, fill: '#7b8ba4', weight: 600 });
  s += oText(70, oy + 28, O.p.n >= 1.5 ? '玻璃' : '水', { size: 12.5, fill: '#3f6f9f', weight: 600 });
  s += oNormal(ox, oy - L - 26, oy + L);
  s += oText(ox + 8, oy - L - 30, '法线', { size: 11.5, fill: '#8493a8' });
  s += oText(ox - 15, oy - 10, 'O', { size: 12, fill: '#5b6c86' });
  const syn = Math.sin(rad(i)), cosn = Math.cos(rad(i));
  /* 入射光 */
  s += oArrow(ox - syn * L, oy - cosn * L, ox - 8 * syn, oy - 8 * cosn, '#e8543f', 2.6);
  /* 反射光（次要，虚线） */
  s += '<line x1="' + (ox + 8 * syn) + '" y1="' + (oy - 8 * cosn) + '" x2="' + (ox + syn * L) + '" y2="' + (oy - cosn * L) +
    '" stroke="#c9a86a" stroke-width="1.6" stroke-dasharray="8 6"/>';
  const di = 0.62 * L, dr = 0.62 * L;
  s += oText(ox + syn * L + 8, oy - cosn * L + 14, '反射光（次要）', { size: 11, fill: '#b8923f' });
  /* 折射光 */
  const sr = Math.sin(rad(r)), cr = Math.cos(rad(r));
  s += oArrow(ox + 8 * sr, oy + 8 * cr, ox + sr * L, oy + cr * L, '#2f8f4e', 2.6);
  /* 角度标签：沿光线外移，避开光路 */
  s += oText(ox - di * syn - 24 * cosn, oy - di * cosn + 24 * syn + 4, 'i = ' + c.inc + '°', { fill: '#e8543f', size: 13, anchor: 'end', weight: 600 });
  s += oText(ox + dr * sr + 22 * cr, oy + dr * cr + 22 * sr + 4, 'r = ' + c.ref + '°', { fill: '#2f8f4e', size: 13, weight: 600 });
  s += oText(310, 484, 'r < i：光从空气斜射入水/玻璃时，折射光线向法线偏折（垂直入射时不偏折）', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  if (c.inc === 0) s += oText(310, 120, '垂直入射：i = r = 0°，光的传播方向不变', { anchor: 'middle', size: 12.5, fill: '#8a5cf6' });
  return s;
}

function lensScene() {
  const c = optCalc();
  const ax = 286;                                  /* 主光轴 y */
  const f = c.f, u = c.u;
  const isReal = c.real && !c.none;
  const isVirt = !c.real && !c.none;
  /* 自适应比例：把「物—透镜—像」全跨度塞进画布 */
  const leftCm = isReal || c.none ? u : u + Math.abs(c.v);
  const rightCm = isReal ? Math.abs(c.v) : Math.max(2 * f, u * 0.6);
  const sc = Math.min(6.2, 420 / Math.max(leftCm + 8, rightCm + 8));
  const lx = 34 + leftCm * sc + 12;
  const fpx = f * sc;
  const objX = lx - u * sc;
  const objH = 56;
  const tipY = ax - objH;
  let s = svgOpen();
  /* 主光轴 */
  s += '<line x1="26" y1="' + ax + '" x2="600" y2="' + ax + '" stroke="#b7c4d4" stroke-width="1.6"/>';
  s += oText(596, ax + 19, '主光轴', { size: 11, fill: '#a3b2c4', anchor: 'end' });
  /* 凸透镜 */
  s += '<path d="M' + lx + ' ' + (ax - 98) + ' q 26 98 0 196 q -26 -98 0 -196 z" fill="rgba(63,140,255,.14)" stroke="#3f8cff" stroke-width="2"/>';
  s += oText(lx, ax - 110, '凸透镜', { anchor: 'middle', size: 12, fill: '#3f8cff', weight: 600 });
  s += oText(lx, ax + 5, 'O', { size: 11.5, fill: '#3f8cff' });
  /* 焦点 / 二倍焦距 */
  [['F', -1], ['F′', 1]].forEach(function (pair) {
    const nm = pair[0], sg = pair[1];
    s += '<line x1="' + (lx + sg * fpx) + '" y1="' + (ax - 9) + '" x2="' + (lx + sg * fpx) + '" y2="' + (ax + 9) + '" stroke="#5b6c86" stroke-width="2"/>';
    s += oText(lx + sg * fpx, ax + 23, nm, { anchor: 'middle', size: 11.5, fill: '#5b6c86', weight: 600 });
    s += '<line x1="' + (lx + sg * 2 * fpx) + '" y1="' + (ax - 6) + '" x2="' + (lx + sg * 2 * fpx) + '" y2="' + (ax + 6) + '" stroke="#9aa8bb" stroke-width="1.5"/>';
    s += oText(lx + sg * 2 * fpx, ax + 23, '2' + nm, { anchor: 'middle', size: 10.5, fill: '#9aa8bb' });
  });
  if (!O.act.place) {
    s += oText(310, 150, '点操作栏「放好蜡烛、透镜与光屏」开始实验', { anchor: 'middle', size: 13, fill: '#8493a8' });
    return s;
  }
  /* 物（红色箭头） */
  s += oArrow(objX, ax, objX, tipY, '#e8543f', 3);
  s += oText(objX - 10, tipY - 6, '物', { anchor: 'end', size: 12, fill: '#e8543f', weight: 600 });
  /* ① 平行于主光轴 → 折射后过焦点 F′ */
  s += '<line x1="' + objX + '" y1="' + tipY + '" x2="' + lx + '" y2="' + tipY + '" stroke="#2f8f4e" stroke-width="1.8"/>';
  /* ② 过光心 → 方向不变 */
  s += '<line x1="' + objX + '" y1="' + tipY + '" x2="' + lx + '" y2="' + ax + '" stroke="#8a5cf6" stroke-width="1.6"/>';
  if (isReal) {
    const imgX = lx + c.v * sc;
    const imgH = Math.min(160, objH * c.mag);
    const iy = ax + imgH;
    s += oArrow(lx, tipY, imgX, iy, '#2f8f4e', 1.8);
    s += oArrow(lx, ax, imgX, iy, '#8a5cf6', 1.6);
    s += oArrow(imgX, ax, imgX, iy, '#e0a020', 3);
    s += oText(imgX + 12, iy + 26, '实像（倒立）', { size: 11.5, fill: '#b8923f', weight: 600 });
  } else if (c.none) {
    s += oArrow(lx, tipY, 588, tipY, '#2f8f4e', 1.6);
    s += oArrow(lx, ax, 588, ax + (ax - tipY) * 0 + 0, '#8a5cf6', 1.2);
    s += oText(lx + 150, tipY - 20, 'u = f：出射光线平行，不成像', { size: 12.5, fill: '#8a5cf6' });
  } else {
    /* 虚像：出射光线向右发散，反向延长线在物同侧交于虚像 */
    const imgX = lx - Math.abs(c.v) * sc;
    const imgH = Math.min(170, objH * c.mag);
    const iy = ax - imgH;
    s += oArrow(lx, tipY, 588, tipY - (tipY - ax) * 0.55, '#2f8f4e', 1.7);
    s += oArrow(lx, ax, 588, ax + 34, '#8a5cf6', 1.5);
    s += '<line x1="' + lx + '" y1="' + tipY + '" x2="' + imgX + '" y2="' + iy + '" stroke="#2f8f4e" stroke-width="1.3" stroke-dasharray="6 5" opacity=".8"/>';
    s += '<line x1="' + lx + '" y1="' + ax + '" x2="' + imgX + '" y2="' + iy + '" stroke="#8a5cf6" stroke-width="1.3" stroke-dasharray="6 5" opacity=".8"/>';
    s += '<line x1="' + imgX + '" y1="' + ax + '" x2="' + imgX + '" y2="' + iy + '" stroke="#e0a020" stroke-width="3" stroke-dasharray="8 5"/>';
    s += oText(imgX, iy - 12, '虚像（正立放大）', { anchor: 'middle', size: 11.5, fill: '#b8923f', weight: 600 });
  }
  /* 物距 / 像距标注：放在轴下方两条不同高度，避免与 F 标记相撞 */
  const uy = ax + 112;
  s += '<line x1="' + (objX + 6) + '" y1="' + uy + '" x2="' + (lx - 6) + '" y2="' + uy + '" stroke="#3f8cff" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + objX + '" y1="' + (ax + 16) + '" x2="' + objX + '" y2="' + (uy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += '<line x1="' + lx + '" y1="' + (ax + 16) + '" x2="' + lx + '" y2="' + (uy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += oText((objX + lx) / 2, uy + 18, 'u = ' + c.u + ' cm', { anchor: 'middle', size: 12, fill: '#3f8cff' });
  if (!c.none) {
    const imgX2 = isReal ? lx + c.v * sc : lx - Math.abs(c.v) * sc;
    const vy = isReal ? uy : uy + 44;
    s += '<line x1="' + lx + '" y1="' + vy + '" x2="' + imgX2 + '" y2="' + vy + '" stroke="#b8923f" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-e0a020)" marker-start="url(#ah-e0a020)"/>';
    s += oText((lx + imgX2) / 2, vy + 18, 'v = ' + Math.abs(c.v) + ' cm', { anchor: 'middle', size: 12, fill: '#b8923f' });
  }
  s += oText(310, 486, c.zone + '：' + c.kind + (c.none ? '' : '，放大率 ' + c.mag + ' 倍'), { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  return s;
}

function pinholeScene() {
  const c = optCalc();
  const tableY = 452, cy = 250;                    /* 台面 y / 小孔中心 y */
  const bx = 300;                                  /* 挡板 x */
  const upx = Math.max(70, Math.min(180, c.u * 5.2));
  const vpx = Math.max(80, Math.min(200, c.v * 5.2));
  const cx = bx - upx, sx = bx + vpx;
  const Hpx = Math.max(22, c.H * 8);               /* 物高（像素） */
  const hpx = Math.max(16, Math.min(150, Hpx * (c.v / Math.max(1, c.u))));
  const objTip = tableY - Hpx - 18;                /* 物（火焰尖） */
  let s = svgOpen();
  /* 台面 */
  s += '<line x1="28" y1="' + tableY + '" x2="592" y2="' + tableY + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 挡板与小孔 */
  s += '<rect x="' + (bx - 6) + '" y="128" width="12" height="' + (tableY - 128) + '" fill="#dbe6f2" stroke="#8aa4c4"/>';
  s += '<rect x="' + (bx - 9) + '" y="' + (cy - 6) + '" width="18" height="12" fill="#fff" stroke="#3f8cff" stroke-width="1.6"/>';
  s += oText(bx, 118, '带小孔的挡板', { anchor: 'middle', size: 12, fill: '#5b6c86' });
  /* 光屏 */
  s += '<rect x="' + (sx - 5) + '" y="150" width="10" height="' + (tableY - 150) + '" fill="#fdf6e6" stroke="#c9a86a"/>';
  s += oText(sx, 140, '光屏', { anchor: 'middle', size: 12, fill: '#8a6a30', weight: 600 });
  /* 蜡烛 */
  s += '<rect x="' + (cx - 14) + '" y="' + (tableY - 54) + '" width="28" height="54" rx="4" fill="#f6e4b8" stroke="#c9a86a"/>';
  s += '<path d="M' + cx + ' ' + (tableY - 54) + ' q9 12 0 24 q-9 -12 0 -24" fill="#f2a13c"/>';
  /* 物高标注 */
  s += '<line x1="' + (cx - 30) + '" y1="' + objTip + '" x2="' + (cx - 30) + '" y2="' + tableY + '" stroke="#e8543f" stroke-width="1.4" marker-end="url(#ah-e8543f)" marker-start="url(#ah-e8543f)"/>';
  s += oText(cx - 36, (objTip + tableY) / 2, 'H', { anchor: 'end', size: 11.5, fill: '#e8543f', weight: 600 });
  if (!O.act.light) {
    s += oText(cx, objTip - 16, '点操作栏「点燃蜡烛」', { anchor: 'middle', size: 12, fill: '#8493a8' });
  } else {
    /* 光路：物的上下端点经小孔到达光屏，上下颠倒 */
    const yA = objTip, yB = tableY;
    const imgTop = cy - (yB - cy) * (vpx / upx) * (hpx / Math.max(1, (yB - objTip) * vpx / upx)) - hpx / 2;
    const top = cy - hpx / 2, bot = cy + hpx / 2;
    s += '<line x1="' + cx + '" y1="' + yA + '" x2="' + (bx - 1) + '" y2="' + cy + '" stroke="#e8543f" stroke-width="1.8"/>';
    s += oArrow(bx + 1, cy, sx - 6, bot, '#e8543f', 1.8);
    s += '<line x1="' + (cx + 4) + '" y1="' + yB + '" x2="' + (bx - 1) + '" y2="' + cy + '" stroke="#e0a020" stroke-width="1.8"/>';
    s += oArrow(bx + 1, cy, sx - 6, top, '#e0a020', 1.8);
    if (O.act.observe) {
      s += '<rect x="' + (sx - 12) + '" y="' + top + '" width="8" height="' + hpx + '" fill="rgba(138,92,246,.28)" stroke="#8a5cf6"/>';
      s += oText(sx - 20, top - 10, '倒立的像 h′ = ' + c.hi + ' cm', { anchor: 'end', size: 12, fill: '#8a5cf6', weight: 600 });
    } else {
      s += oText(sx - 14, cy - hpx / 2 - 12, '点「看光屏上的像」', { anchor: 'end', size: 12, fill: '#8493a8' });
    }
  }
  /* 物距 / 像距：带箭头的尺寸线 */
  const dy = 486;
  s += '<line x1="' + cx + '" y1="' + dy + '" x2="' + (bx - 4) + '" y2="' + dy + '" stroke="#3f8cff" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + (bx + 4) + '" y1="' + dy + '" x2="' + sx + '" y2="' + dy + '" stroke="#3f8cff" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + cx + '" y1="' + (tableY + 6) + '" x2="' + cx + '" y2="' + (dy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += '<line x1="' + bx + '" y1="' + (tableY + 6) + '" x2="' + bx + '" y2="' + (dy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += '<line x1="' + sx + '" y1="' + (tableY + 6) + '" x2="' + sx + '" y2="' + (dy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += oText((cx + bx) / 2, dy + 18, 'u = ' + c.u + ' cm', { anchor: 'middle', size: 12, fill: '#3f8cff' });
  s += oText((bx + sx) / 2, dy + 18, 'v = ' + c.v + ' cm', { anchor: 'middle', size: 12, fill: '#3f8cff' });
  s += oText(310, 516, '像高 h′ = H · v / u = ' + c.H + ' × ' + c.v + ' / ' + c.u + ' = ' + c.hi + ' cm（倒立实像，像的形状与孔的形状无关）', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 光：影子 ================= */
function shadowScene() {
  const c = optCalc();
  const floor = 452;
  const ox = 232;                                    /* 物体位置固定，影子按 L 伸展 */
  const Hpx = Math.max(34, c.H * 15);
  const oyT = floor - Hpx;
  const Lpx = Math.max(24, Math.min(320, c.L * 14));  /* 影长按计算值等比画在地面 */
  const tipX = Math.min(596, ox + Lpx);
  const lx = 70;
  /* 光源放在「过物体顶端与影尖的直线」上，保证画面几何与 L 一致 */
  const ly = Math.max(140, Math.min(floor - 40, oyT + (floor - oyT) * (lx - ox) / (tipX - ox)));
  let s = svgOpen();
  s += '<line x1="30" y1="' + floor + '" x2="596" y2="' + floor + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 点光源 */
  s += '<circle cx="' + lx + '" cy="' + ly + '" r="9" fill="#f2c14e" stroke="#d9a520" stroke-width="2"/>';
  for (let a = 0; a < 8; a++) {
    const ang = a * Math.PI / 4;
    s += '<line x1="' + (lx + Math.cos(ang) * 13) + '" y1="' + (ly + Math.sin(ang) * 13) + '" x2="' + (lx + Math.cos(ang) * 20) + '" y2="' + (ly + Math.sin(ang) * 20) + '" stroke="#e8b93a" stroke-width="1.8"/>';
  }
  s += oText(lx, ly - 28, '点光源', { anchor: 'middle', size: 11.5, fill: '#a58323', weight: 600 });
  s += oText(lx + 6, ly + 30, 'u = ' + c.u + ' cm', { size: 11, fill: '#a58323' });
  /* 不透明物体 */
  s += '<rect x="' + (ox - 9) + '" y="' + oyT + '" width="18" height="' + Hpx + '" fill="#8aa4c4" stroke="#5b6c86" stroke-width="1.6"/>';
  s += oText(ox, oyT - 12, '不透明物体 H = ' + c.H + ' cm', { anchor: 'middle', size: 11.5, fill: '#5b6c86', weight: 600 });
  if (!O.act.light) {
    s += oText(310, 170, '点操作栏「打开点光源」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    return s;
  }
  /* 边界光线：光源 → 物体顶端 → 影尖（一条直线，体现光的直线传播） */
  s += oArrow(lx + 8, ly + 2, ox - 11, oyT + 3, '#e0a020', 1.7);
  s += oArrow(ox + 10, oyT + 3, tipX - 2, floor - 2, '#2f8f4e', 1.7);
  s += '<line x1="' + (lx + 9) + '" y1="' + (ly + 6) + '" x2="' + (ox - 11) + '" y2="' + (floor - 2) + '" stroke="#e0a020" stroke-width="1.7"/>';
  /* 地面影子 */
  s += '<line x1="' + (ox + 9) + '" y1="' + (floor - 3) + '" x2="' + tipX + '" y2="' + (floor - 3) + '" stroke="rgba(90,108,134,.55)" stroke-width="9" stroke-linecap="round"/>';
  s += oText(tipX + 4, floor - 18, '影尖', { size: 11, fill: '#8493a8' });
  if (O.act.screen) {
    s += '<line x1="' + ox + '" y1="' + (floor + 18) + '" x2="' + tipX + '" y2="' + (floor + 18) + '" stroke="#5b6c86" stroke-width="1.2"/>';
    s += '<line x1="' + ox + '" y1="' + (floor + 12) + '" x2="' + ox + '" y2="' + (floor + 24) + '" stroke="#5b6c86" stroke-width="1.2"/>';
    s += '<line x1="' + tipX + '" y1="' + (floor + 12) + '" x2="' + tipX + '" y2="' + (floor + 24) + '" stroke="#5b6c86" stroke-width="1.2"/>';
    s += oText((ox + tipX) / 2, floor + 38, '影长 L = ' + c.L + ' cm', { anchor: 'middle', size: 12, fill: '#5b6c86', weight: 600 });
  } else {
    s += oText(310, 170, '点「在物体后放光屏」量出影长', { anchor: 'middle', size: 12, fill: '#8493a8' });
  }
  s += oText(310, 150, 'L = H · (u + v) / u = ' + c.H + ' × (' + c.u + '+' + c.v + ') / ' + c.u + ' = ' + c.L + ' cm（光沿直线传播）', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 光：色散 ================= */
function disperseScene() {
  const c = optCalc();
  const bx = 210, by = 250, R = 96;                 /* 三棱镜中心与边长 */
  const v0 = [bx - R, by + 55], v1 = [bx + R, by + 55], v2 = [bx, by - 85];
  let s = svgOpen();
  /* 三棱镜 */
  s += '<path d="M' + v0[0] + ' ' + v0[1] + ' L' + v1[0] + ' ' + v1[1] + ' L' + v2[0] + ' ' + v2[1] + ' Z" fill="rgba(63,140,255,.12)" stroke="#3f8cff" stroke-width="2"/>';
  s += oText(bx, by + 80, '三棱镜（玻璃）', { anchor: 'middle', size: 12, fill: '#3f8cff', weight: 600 });
  /* 入射白光 */
  const inY = by - 30;
  s += oArrow(30, inY, v0[0] + 16, inY + 6, '#e8543f', 2.4);
  s += oText(34, inY - 10, '白光 i = ' + c.inc + '°', { size: 11.5, fill: '#e8543f', weight: 600 });
  if (!O.act.shine) {
    s += oText(310, 150, '点操作栏「让白光射入三棱镜」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    return s;
  }
  /* 七色扇形：紫光偏折最大 → 出射方向最低 */
  const COLORS = ['#e8543f', '#e8933f', '#e8c93f', '#2f8f4e', '#3f8cff', '#3f5cbf', '#8a5cf6'];
  const sx0 = v1[0] - 2, sy0 = v1[1] - 4;
  for (let i = 0; i < 7; i++) {
    const t = i / 6;                                  /* 0=红 1=紫 */
    const dy = (18 + t * 66) * (c.inc / 50);
    s += '<line x1="' + sx0 + '" y1="' + sy0 + '" x2="' + 592 + '" y2="' + (sy0 + dy) + '" stroke="' + COLORS[i] + '" stroke-width="2.4" stroke-linecap="round"/>';
  }
  if (O.act.screen) {
    s += '<rect x="' + (500) + '" y="' + (sy0 + 4) + '" width="86" height="' + (80 * (c.inc / 50)) + '" fill="rgba(255,255,255,.65)" stroke="#c9a86a" stroke-dasharray="5 4"/>';
    s += oText(496, sy0 + 118, '光屏：红在最上、紫在最下', { size: 11, fill: '#8a6a30', anchor: 'end' });
  }
  s += oText(310, 496, '红光 r = ' + c.rred + '°，紫光 r = ' + c.rviolet + '°：紫光折射率大、偏折更厉害（色散）', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 光：凹透镜 ================= */
function concaveScene() {
  const c = optCalc();
  const ax = 320, lx = 372, sc = 5.5;                 /* 主光轴 y / 透镜 x / 每 cm 像素 */
  let s = svgOpen();
  s += '<line x1="26" y1="' + ax + '" x2="600" y2="' + ax + '" stroke="#b7c4d4" stroke-width="1.6"/>';
  s += oText(32, ax + 18, '主光轴', { size: 11, fill: '#a3b2c4' });
  /* 凹透镜：中间薄、两边厚（两条内凹弧 + 上下边） */
  s += '<path d="M' + (lx - 16) + ' ' + (ax - 96) + ' Q ' + (lx + 4) + ' ' + ax + ' ' + (lx - 16) + ' ' + (ax + 96) +
    ' L ' + (lx + 16) + ' ' + (ax + 96) + ' Q ' + (lx - 4) + ' ' + ax + ' ' + (lx + 16) + ' ' + (ax - 96) + ' Z" fill="rgba(63,140,255,.14)" stroke="#3f8cff" stroke-width="2"/>';
  s += oText(lx, ax - 108, '凹透镜', { anchor: 'middle', size: 12, fill: '#3f8cff', weight: 600 });
  if (!O.act.place) {
    s += oText(310, 150, '点操作栏「放好蜡烛与凹透镜」开始实验', { anchor: 'middle', size: 13, fill: '#8493a8' });
    return s;
  }
  const Hpx = 92, objX = Math.max(56, lx - c.u * sc), tipY = ax - Hpx;
  /* 物体 */
  s += oArrow(objX, ax, objX, tipY, '#e8543f', 3);
  s += oText(objX, tipY - 10, '物', { anchor: 'middle', size: 12, fill: '#e8543f', weight: 600 });
  /* 近焦点 F（与物同侧） */
  const fx = lx - c.f * sc;
  s += '<circle cx="' + fx + '" cy="' + ax + '" r="3.5" fill="#a3b2c4"/>';
  s += oText(fx, ax + 18, 'F', { anchor: 'middle', size: 11, fill: '#a3b2c4' });
  /* ① 平行于主光轴的光线：折射后发散，反向延长过 F */
  s += '<line x1="' + objX + '" y1="' + tipY + '" x2="' + lx + '" y2="' + tipY + '" stroke="#2f8f4e" stroke-width="1.8"/>';
  s += oArrow(lx, tipY, 592, tipY - 52, '#2f8f4e', 1.7);
  s += '<line x1="' + lx + '" y1="' + tipY + '" x2="' + fx + '" y2="' + ax + '" stroke="#2f8f4e" stroke-width="1.2" stroke-dasharray="6 5" opacity=".8"/>';
  s += '<line x1="' + fx + '" y1="' + ax + '" x2="' + (fx - 46) + '" y2="' + (ax + 22) + '" stroke="#2f8f4e" stroke-width="1.2" stroke-dasharray="6 5" opacity=".55"/>';
  /* ② 过光心的光线：方向不变 */
  s += '<line x1="' + objX + '" y1="' + tipY + '" x2="' + lx + '" y2="' + ax + '" stroke="#8a5cf6" stroke-width="1.7"/>';
  s += '<line x1="' + lx + '" y1="' + ax + '" x2="' + 592 + '" y2="' + (ax + 44) + '" stroke="#8a5cf6" stroke-width="1.7"/>';
  /* 虚像：与物同侧、正立缩小 */
  if (O.act.look) {
    const imgX = Math.max(60, lx - c.v * sc), imgH = Math.min(80, Hpx * c.mag), iy = ax - imgH;
    s += '<line x1="' + imgX + '" y1="' + ax + '" x2="' + imgX + '" y2="' + iy + '" stroke="#e0a020" stroke-width="3" stroke-dasharray="8 5"/>';
    s += '<circle cx="' + imgX + '" cy="' + iy + '" r="3.5" fill="#e0a020"/>';
    s += oText(imgX + 10, iy + 4, '虚像（正立缩小）', { size: 11.5, fill: '#b8923f', weight: 600 });
    s += oText(imgX, ax + 34, 'v = ' + c.v + ' cm', { anchor: 'middle', size: 11, fill: '#b8923f' });
  } else {
    s += oText(lx - 150, ax + 60, '点「透过凹透镜看像」', { size: 12, fill: '#8493a8' });
  }
  s += oText(310, 496, 'u = ' + c.u + ' cm，f = ' + c.f + ' cm → 虚像距 ' + c.v + ' cm，放大率 ' + c.mag + '（永远正立缩小）', { anchor: 'middle', size: 12, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 光：全反射 ================= */
function totScene() {
  const c = optCalc();
  const ox = 300, oy = 300, IF = 470;                /* 分界面原点与宽度 */
  let s = svgOpen();
  /* 介质（下方蓝色水体）与空气（上方） */
  s += '<rect x="20" y="' + oy + '" width="580" height="' + (520 - oy - 10) + '" fill="rgba(63,140,255,.10)"/>';
  s += '<line x1="20" y1="' + oy + '" x2="600" y2="' + oy + '" stroke="#8aa4c4" stroke-width="2.5"/>';
  s += oText(30, oy - 12, '空气', { size: 11.5, fill: '#8493a8' });
  s += oText(30, oy + 26, '水 / 玻璃（n = ' + c.n + '）', { size: 11.5, fill: '#3f8cff', weight: 600 });
  s += oNormal(ox, oy - 130, oy + 130);
  s += oText(ox + 8, oy - 134, '法线', { size: 11, fill: '#8493a8' });
  const L = 190, si = Math.sin(rad(c.inc)), ci = Math.cos(rad(c.inc));
  /* 入射光：从介质内左下射向 O */
  s += oArrow(ox - si * L, oy + ci * L, ox - 6, oy - 2, '#e8543f', 2.2);
  s += oText(ox - si * L + 6, oy + ci * L + 16, 'i = ' + c.inc + '°', { size: 11.5, fill: '#e8543f', weight: 600 });
  if (!O.act.shine) {
    s += oText(310, 150, '点操作栏「让光从介质射向空气」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    return s;
  }
  /* 反射光：介质内右上方向 */
  s += oArrow(ox + 6, oy + 2, ox + si * L, oy + ci * L, '#2f8f4e', c.tot ? 2.8 : 1.8);
  if (!c.tot) {
    const sr = Math.sin(rad(c.refr || 0)), cr = Math.cos(rad(c.refr || 0));
    s += oArrow(ox + 4, oy - 2, ox + sr * L, oy - cr * L, '#3f8cff', 1.8);
    s += oText(ox + sr * L + 8, oy - cr * L, 'r = ' + c.refr + '°', { size: 11.5, fill: '#3f8cff' });
  } else {
    s += oText(310, 150, '入射角 ' + c.inc + '° > 临界角 ' + c.crit + '°：全反射，没有折射光', { anchor: 'middle', size: 12.5, fill: '#2f8f4e', weight: 600 });
  }
  s += oText(310, 500, '临界角 C = arcsin(1/n) = ' + c.crit + '°　' + c.note, { anchor: 'middle', size: 12, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 热：温度计 ================= */
function thermoScene() {
  const c = optCalc();
  const bx = 240, bw = 170, by = 452;                /* 烧杯 */
  const tx = 470;                                     /* 温度计 x */
  const tTop = 120, tBot = 400;                       /* 温度计玻璃管上下端 */
  const ratio = Math.max(0, Math.min(1, c.ratio));
  const colTop = tBot - (tBot - tTop) * ratio;
  let s = svgOpen();
  s += '<line x1="40" y1="' + by + '" x2="580" y2="' + by + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 烧杯与液体 */
  s += '<path d="M' + bx + ' ' + (by - 150) + ' L' + bx + ' ' + by + ' L' + (bx + bw) + ' ' + by + ' L' + (bx + bw) + ' ' + (by - 150) + '" fill="none" stroke="#8aa4c4" stroke-width="2.5"/>';
  s += '<rect x="' + (bx + 3) + '" y="' + (by - 104) + '" width="' + (bw - 6) + '" height="101" fill="rgba(63,140,255,.22)"/>';
  s += oText(bx + bw / 2, by + 22, '烧杯中的液体', { anchor: 'middle', size: 11.5, fill: '#5b6c86' });
  /* 温度计 */
  s += '<rect x="' + (tx - 9) + '" y="' + tTop + '" width="18" height="' + (tBot - tTop) + '" rx="9" fill="#f7fafd" stroke="#8aa4c4" stroke-width="1.8"/>';
  s += '<circle cx="' + tx + '" cy="' + (tBot + 12) + '" r="13" fill="#e8543f" stroke="#c23a28" stroke-width="1.6"/>';
  s += '<rect x="' + (tx - 4) + '" y="' + colTop + '" width="8" height="' + (tBot - colTop) + '" rx="4" fill="#e8543f"/>';
  /* 刻度：-20 ~ 110 每 10 ℃ 一条 */
  for (let v = -20; v <= 110; v += 10) {
    const y = tBot - (tBot - tTop) * ((v + 20) / 130);
    s += '<line x1="' + (tx + 12) + '" y1="' + y + '" x2="' + (tx + (v % 50 === 0 ? 26 : 19)) + '" y2="' + y + '" stroke="#b7c4d4" stroke-width="1.3"/>';
    if (v % 50 === 0) s += oText(tx + 30, y + 4, v, { size: 10.5, fill: '#8493a8' });
  }
  if (!O.act.insert) {
    s += oText(310, 96, '点操作栏「把温度计插入液体」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    return s;
  }
  if (O.act.read) {
    s += '<line x1="250" y1="' + colTop + '" x2="' + (tx - 12) + '" y2="' + colTop + '" stroke="#2f8f4e" stroke-width="1.5" stroke-dasharray="6 5" marker-end="url(#ah-2f8f4e)"/>';
    s += oText(246, colTop - 8, '视线与液柱上表面相平', { anchor: 'end', size: 11.5, fill: '#2f8f4e', weight: 600 });
    s += oText(tx, 100, '读数 ' + c.t + ' ℃', { anchor: 'middle', size: 14, fill: '#e8543f', weight: 700 });
  } else {
    s += oText(tx, 100, '点「平视读出温度」', { anchor: 'middle', size: 12, fill: '#8493a8' });
  }
  s += oText(310, 500, '量程 −20 ~ 110 ℃，分度值 1 ℃：液体热胀冷缩使液柱升降，读数 = ' + c.t + ' ℃', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* 温度-时间曲线小图（melt / boil 共用） */
function curveMini(points, curTt, curT, label) {
  const x0 = 60, y0 = 420, w = 250, h = 150;         /* 左下角与宽高 */
  const mapX = t => x0 + (t / 12) * w;
  const mapY = T => y0 - (T / 120) * h;
  let s = '';
  s += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + (x0 + w) + '" y2="' + y0 + '" stroke="#b7c4d4" stroke-width="1.4"/>';
  s += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + x0 + '" y2="' + (y0 - h) + '" stroke="#b7c4d4" stroke-width="1.4"/>';
  s += oText(x0 + w / 2, y0 + 20, '加热时间 / min', { anchor: 'middle', size: 10.5, fill: '#8493a8' });
  s += oText(x0 - 8, y0 - h / 2, 'T/℃', { anchor: 'end', size: 10.5, fill: '#8493a8' });
  s += '<polyline points="' + points.map(p => mapX(p[0]) + ',' + mapY(p[1])).join(' ') + '" fill="none" stroke="#3f8cff" stroke-width="2.2"/>';
  s += '<circle cx="' + mapX(curTt) + '" cy="' + mapY(curT) + '" r="5" fill="#e8543f"/>';
  s += oText(x0 + 4, y0 - h - 8, label, { size: 11, fill: '#5b6c86', weight: 600 });
  return s;
}

/* ================= v5.97 热：晶体熔化 ================= */
function meltScene() {
  const c = optCalc();
  const cx = 452, by = 430;                          /* 试管右移，给左侧温度—时间图像让位 */
  let s = svgOpen();
  s += '<line x1="250" y1="' + by + '" x2="596" y2="' + by + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 酒精灯 */
  s += '<rect x="' + (cx - 34) + '" y="' + (by - 46) + '" width="68" height="46" rx="6" fill="#dbe6f2" stroke="#8aa4c4"/>';
  if (O.act.heat) {
    s += '<path d="M' + cx + ' ' + (by - 46) + ' q 16 -26 0 -46 q -16 20 0 46" fill="#f2a13c"/>';
    s += oText(cx + 44, by - 54, '持续加热', { size: 11, fill: '#c1791f' });
  }
  /* 试管与海波 */
  s += '<path d="M' + (cx - 26) + ' 150 L' + (cx - 26) + ' ' + (by - 90) + ' q 26 26 52 0 L' + (cx + 26) + ' 150 Z" fill="#f7fafd" stroke="#8aa4c4" stroke-width="2.2"/>';
  const fill = c.tt < 2 ? '#eef2f7' : (c.tt <= 8 ? '#e6eef8' : '#cfe0f2');
  s += '<path d="M' + (cx - 23) + ' 200 L' + (cx - 23) + ' ' + (by - 96) + ' q 23 22 46 0 L' + (cx + 23) + ' 200 Z" fill="' + fill + '" stroke="#b7c4d4"/>';
  /* 标签统一放左侧、右对齐，避免盖住图像 */
  s += oText(cx - 34, 214, '海波（晶体）· 熔点 48 ℃', { anchor: 'end', size: 11.5, fill: '#5b6c86' });
  if (O.act.observe) {
    s += oText(cx - 34, 244, c.state, { anchor: 'end', size: 12.5, fill: c.plateau ? '#e8543f' : '#2f8f4e', weight: 700 });
    s += oText(cx - 34, 266, 'T = ' + c.t + ' ℃', { anchor: 'end', size: 12.5, fill: '#e8543f', weight: 700 });
  } else {
    s += oText(cx - 34, 244, '点「观察温度与状态」', { anchor: 'end', size: 11.5, fill: '#8493a8' });
  }
  /* 曲线 */
  s += curveMini([[0, 20], [2, 48], [8, 48], [12, 80]], c.tt, c.t, '温度—时间图像');
  s += oText(310, 500, c.plateau ? '熔化过程：继续吸热但温度停在 48 ℃ 不变（固液共存）' : c.heat, { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 热：水沸腾 ================= */
function boilScene() {
  const c = optCalc();
  const bx = 356, bw = 150, by = 424;                /* 烧杯右移，左下给温度—时间图像 */
  const midx = bx + bw / 2;
  let s = svgOpen();
  s += '<line x1="250" y1="' + by + '" x2="596" y2="' + by + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 加热源 */
  s += '<rect x="' + (midx - 34) + '" y="' + (by - 10) + '" width="68" height="10" rx="3" fill="#dbe6f2" stroke="#8aa4c4"/>';
  if (O.act.heat) s += '<path d="M' + midx + ' ' + (by + 34) + ' q 14 -22 0 -38 q -14 18 0 38" fill="#f2a13c"/>';
  /* 烧杯 + 水 */
  s += '<path d="M' + bx + ' ' + (by - 132) + ' L' + bx + ' ' + by + ' L' + (bx + bw) + ' ' + by + ' L' + (bx + bw) + ' ' + (by - 132) + '" fill="none" stroke="#8aa4c4" stroke-width="2.5"/>';
  s += '<rect x="' + (bx + 3) + '" y="' + (by - 86) + '" width="' + (bw - 6) + '" height="83" fill="rgba(63,140,255,.22)"/>';
  /* 气泡：沸腾时多且上升 */
  if (O.act.heat) {
    const n = c.boiling ? 16 : 6;
    for (let i = 0; i < n; i++) {
      const px = bx + 16 + (i * 31) % (bw - 30);
      const py = by - 16 - ((i * 29 + (c.tt * 22)) % 70);
      const r = c.boiling ? 3 + (i % 3) : 2;
      s += '<circle cx="' + px + '" cy="' + py + '" r="' + r + '" fill="rgba(255,255,255,.85)" stroke="#8fc3ea"/>';
    }
  }
  /* 温度计 + 读数 */
  const tx = 556, colTop = 396 - 236 * Math.min(1, c.t / 120);
  s += '<rect x="' + (tx - 8) + '" y="160" width="16" height="236" rx="8" fill="#f7fafd" stroke="#8aa4c4" stroke-width="1.6"/>';
  s += '<circle cx="' + tx + '" cy="402" r="10" fill="#e8543f" stroke="#c23a28" stroke-width="1.4"/>';
  s += '<rect x="' + (tx - 3) + '" y="' + colTop + '" width="6" height="' + (396 - colTop) + '" rx="3" fill="#e8543f"/>';
  s += oText(tx, 148, c.t + ' ℃', { anchor: 'middle', size: 13, fill: '#e8543f', weight: 700 });
  s += oText(tx - 14, 190, '温度计', { anchor: 'end', size: 11, fill: '#8493a8' });
  if (O.act.observe) {
    s += oText(tx - 14, 420, c.state, { anchor: 'end', size: 12, fill: c.boiling ? '#e8543f' : '#2f8f4e', weight: 700 });
    s += oText(tx - 14, 442, '沸点 ' + c.bp + ' ℃', { anchor: 'end', size: 11.5, fill: '#8493a8' });
  } else {
    s += oText(tx - 14, 420, '点「观察气泡与温度」', { anchor: 'end', size: 11, fill: '#8493a8' });
  }
  /* 曲线 */
  s += curveMini([[0, 20], [8, Math.min(100, c.bp)], [12, Math.min(100, c.bp)]], c.tt, c.t, '温度—时间图像');
  s += oText(310, 500, c.boiling ? '沸腾时继续吸热，温度保持 ' + c.bp + ' ℃ 不变' : '加热升温中', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

/* ================= v5.97 热：冷热水混合 ================= */
function heatScene() {
  const c = optCalc();
  let s = svgOpen();
  const mk = (x, y, col, label, sub) => {
    let g = '<path d="M' + x + ' ' + y + ' L' + x + ' ' + (y + 110) + ' L' + (x + 120) + ' ' + (y + 110) + ' L' + (x + 120) + ' ' + y + '" fill="none" stroke="#8aa4c4" stroke-width="2.2"/>';
    g += '<rect x="' + (x + 3) + '" y="' + (y + 30) + '" width="114" height="77" fill="' + col + '"/>';
    g += oText(x + 60, y - 8, label, { anchor: 'middle', size: 11.5, fill: '#5b6c86', weight: 600 });
    g += oText(x + 60, y + 132, sub, { anchor: 'middle', size: 11, fill: '#8493a8' });
    return g;
  };
  s += '<line x1="40" y1="' + 452 + '" x2="580" y2="' + 452 + '" stroke="#c3d1e0" stroke-width="3"/>';
  s += mk(70, 300, 'rgba(232,84,63,.22)', '热水', c.m1 + ' g · ' + c.t1 + ' ℃');
  s += mk(250, 300, 'rgba(63,140,255,.22)', '冷水', c.m2 + ' g · ' + c.t2 + ' ℃');
  if (!O.act.mix) {
    s += oArrow(200, 360, 244, 360, '#8a5cf6', 2.2);
    s += oText(222, 344, '倒入', { anchor: 'middle', size: 11, fill: '#8a5cf6' });
    s += oText(310, 170, '点操作栏「把冷水倒入热水」', { anchor: 'middle', size: 12.5, fill: '#8493a8' });
    return s;
  }
  s += oArrow(200, 360, 244, 360, '#8a5cf6', 2.2);
  s += mk(400, 300, 'rgba(138,92,246,.20)', '混合后', c.tmix + ' ℃');
  if (O.act.read) {
    s += oText(460, 276, 'Q放 = ' + c.qout + ' kJ', { anchor: 'middle', size: 11.5, fill: '#e8543f', weight: 600 });
    s += oText(460, 240, 'Q吸 = ' + c.qin + ' kJ', { anchor: 'middle', size: 11.5, fill: '#3f8cff', weight: 600 });
    s += oText(310, 96, '末温 t = (m₁t₁ + m₂t₂) / (m₁ + m₂) = ' + c.tmix + ' ℃', { anchor: 'middle', size: 13, fill: '#5b6c86', weight: 600 });
  } else {
    s += oText(310, 96, '点「读混合后的末温」', { anchor: 'middle', size: 12, fill: '#8493a8' });
  }
  s += oText(310, 500, '不计热损失：Q放 = Q吸 → c m₁(t₁ − t) = c m₂(t − t₂)，与比热容无关', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

export function optSVG() {
  const m = O.model;
  if (m === 'mirror') return mirrorScene();
  if (m === 'refract') return refractScene();
  if (m === 'lens') return lensScene();
  if (m === 'pinhole') return pinholeScene();
  if (m === 'shadow') return shadowScene();
  if (m === 'disperse') return disperseScene();
  if (m === 'concave') return concaveScene();
  if (m === 'totrefl') return totScene();
  if (m === 'thermo') return thermoScene();
  if (m === 'melt') return meltScene();
  if (m === 'boil') return boilScene();
  if (m === 'heatmix') return heatScene();
  return reflectScene();
}
