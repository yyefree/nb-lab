/* opt/core.js — 光与热实验台（v5.87 光现象 + 透镜；v5.97 追加影子/色散/凹透镜/全反射 + 四个热学模型）
   与力学同样是「参数化实验装置」：右侧调参数（入射角、焦距、物距…），
   画布按模型实时重绘光路，读数由几何/公式给出，操作按钮推进实验动作（发光/观察/记录）。
   本批覆盖 5 个模型：光的反射、平面镜成像、光的折射、凸透镜成像、小孔成像。 */
import { q2, rad, deg } from './geom.js';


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
  },
  /* ---- v5.122 新增：比热容（同质量、同功率，水与食用油谁升温快）---- */
  specheat: {
    name: '比热容：水与食用油加热对比', tag: '九年级上 · 内能与比热容',
    desc: '质量相同的水和食用油，用同样的电加热器加热相同时间（吸收热量相同）：水的比热容大，升温慢；食用油的比热容约为水的一半，温度几乎是水的两倍。',
    params: [
      { k: 'mass', label: '液体质量 m', unit: 'g', min: 100, max: 400, step: 50, def: 200 },
      { k: 'P', label: '加热功率 P', unit: 'W', min: 50, max: 200, step: 10, def: 100 },
      { k: 'tt', label: '加热时间 t', unit: 'min', min: 0, max: 12, step: 0.5, def: 0 }
    ],
    ops: [
      { id: 'heat', label: '同时给水和油加热' },
      { id: 'observe', label: '读两支温度计' },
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
  if (id === 'heat' && (O.model === 'melt' || O.model === 'boil' || O.model === 'specheat')) {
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
  /* ---- v5.122 热：比热容对比（同质量同功率，水 vs 食用油）---- */
  if (m === 'specheat') {
    const mass = p.mass === undefined ? 200 : p.mass;       /* g */
    const pw = p.P === undefined ? 100 : p.P;               /* W */
    const tt = p.tt || 0;                                    /* min */
    const Cw = 4200, Co = 2100;                             /* J/(kg·℃)：水 4.2×10³、食用油约 2.1×10³ */
    /* 升温上限（教学口径）：水到沸点 100 ℃ 后吸热只用于汽化；食用油约 200 ℃ 开始冒烟分解、
       再往上就不是"升温"而是"变质"，所以也截住——两个上限同时被场景曲线纵轴与温度计满量程引用 */
    const capW = 100, capO = 200;
    const joules = pw * tt * 60;
    const tw0 = 20 + joules / (Cw * mass / 1000);
    const to0 = 20 + joules / (Co * mass / 1000);
    const tw = Math.min(capW, tw0), to = Math.min(capO, to0);
    return {
      mass: q2(mass), P: q2(pw), tt: q2(tt), Q: Math.round(joules),
      Cw, Co, capW, capO,
      tw: q2(tw), to: q2(to), dtw: q2(tw - 20), dto: q2(to - 20),
      boiling: tw0 >= capW - 0.01,        /* 水已到沸点，温度不再上升 */
      smoking: to0 >= capO - 0.01,         /* 油已到教学上限，温度不再上升 */
      hotter: to > tw + 0.05
    };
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
  if (m === 'specheat') return [
    { label: '液体质量 m / 加热功率 P', v: c.mass + ' g / ' + c.P, u: 'W' },
    { label: '吸收热量 Q = Pt', v: c.Q, u: 'J' },
    { label: '水的温度（c=4.2×10³）', v: c.tw, u: '℃' },
    { label: '食用油的温度（c≈2.1×10³）', v: c.to, u: '℃' },
    { label: '结论', v: c.hotter ? '水的比热容大，升温慢' : '温度相同', u: '', hi: true }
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
  if (r.model === 'specheat') return 'm=' + r.mass + 'g P=' + r.P + 'W t=' + r.tt + 'min · 水' + r.tw + '℃ / 油' + r.to + '℃';
  if (r.model === 'heatmix') return 'm₁=' + r.m1 + 'g@' + r.t1 + '℃ + m₂=' + r.m2 + 'g@' + r.t2 + '℃ → ' + r.tmix + '℃';
  return 'H=' + r.H + 'cm · u=' + r.u + 'cm · v=' + r.v + 'cm · h′=' + r.hi + 'cm';
}

/* ---------------- 画布（620×520） ---------------- */
let ORENDER = () => { };
export function optSetRenderer(fn) { ORENDER = fn || (() => { }); }

