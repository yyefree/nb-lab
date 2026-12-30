/* chem/electro.js — 电化学（v5.120 从 chem/engine.js 拆出）：石墨电极电解 / 铜锌双液原电池 / 电解水
   依赖 engine 的容器状态与反应引擎，单向引用，不改动 engine 的对外 API。 */

import { C, has, react, dissolve, addReagent, dropAll, flaskConc, liquidStyle } from './engine.js';
import { VESSELS, geomOf } from './geom.js';
import { PORT } from '../core/ports.js';
import { num, toast } from '../core/util.js';
/* ===================== 电解：石墨电极 + 直流电源 ===================== */
/* 判定哪些电极插在这个容器的溶液里（电极中心 x 落在容器范围内、电极下端低于容器口、高于容器底） */
function electrodesOf(v) {
  if (!v || !VESSELS[v.kind]) return [];
  const G = geomOf(v);
  const x0 = v.x + 6, x1 = v.x + G.w - 6;
  const yTop = v.y + 8, yBottom = v.y + G.h + 24;   /* 电极下端要伸进容器口以下（允许略低于容器底） */
  return C.items.filter(o => {
    if (o.kind !== 'electrode') return false;
    const OG = geomOf(o);
    const cx = o.x + OG.w / 2, bottom = o.y + OG.baseY;
    return cx > x0 && cx < x1 && bottom > yTop && bottom <= yBottom;
  }).sort((a, b) => a.x - b.x);
}
function powerOn() { return C.items.some(o => o.kind === 'battery'); }

/* 电解一段时间（秒）：CuCl₂ —电解→ Cu（阴极，红色析出）+ Cl₂↑（阳极，黄绿色气泡） */
function electrolyze(v, sec) {
  if (!v || !VESSELS[v.kind]) return { err: 'no_vessel' };
  const els = electrodesOf(v);
  if (els.length < 2) return { err: 'need_electrode' };
  if (!powerOn()) return { err: 'no_power' };
  if ((v.vol || 0) < 2) return { err: 'no_liq' };
  const cu = v.solutes.cucl2 || 0;
  if (cu < 0.02) { v.elyDone = true; return { err: 'spent' }; }
  const s = Math.max(1, Math.min(120, +sec || 10));
  const n = Math.min(cu, s * 0.22);          /* 每秒约 0.22 单位 CuCl₂ 被电解 */
  v.solutes.cucl2 = cu - n;
  if (v.solutes.cucl2 < 0.02) delete v.solutes.cucl2;
  if (!v.ely) v.ely = { t: 0, cl2: 0, cu: 0 };
  v.ely.t += s; v.ely.cl2 += n; v.ely.cu += n;
  v.elyOn = true;
  v.gas = true; v.gasType = 'cl2';
  v.cuDep = v.ely.cu;                        /* 电极表面析出的铜（供渲染红色镀层） */
  els[0].cuDep = v.ely.cu; els[0].pole = '-';   /* 左边接负极＝阴极，析出铜 */
  els[1].pole = '+';                            /* 右边接正极＝阳极，放氯气 */
  v.temp = Math.min(70, (v.temp || 22) + 1.2);
  if (!v.elyLogged) {
    v.elyLogged = true;
    PORT.logIt('hot', '<b>接通直流电源</b>后，溶液中的离子发生<b>定向移动</b>：Cu²⁺、Cl⁻ 分别移向阴极和阳极，两极上发生氧化还原反应',
      'CuCl₂ —通电→ Cu + Cl₂↑');
    PORT.logIt('precip', '<b>阴极（接 −）</b>：Cu²⁺ + 2e⁻ → Cu，<b>红色固体铜</b>逐渐附着在电极上', 'Cu²⁺ + 2e⁻ → Cu');
    PORT.logIt('gas', '<b>阳极（接 ＋）</b>：2Cl⁻ − 2e⁻ → Cl₂↑，电极附近不断冒出<b>黄绿色气泡</b>，有刺激性气味', '2Cl⁻ − 2e⁻ → Cl₂↑');
  }
  PORT.logIt('', `继续电解 ${s} s：已生成 Cl₂ ${num(v.ely.cl2, 1)} 份、析出 Cu ${num(v.ely.cu, 1)} 份，溶液蓝色逐渐变浅`);
  react(v);
  const done = !((v.solutes.cucl2 || 0) > 0.02);
  if (done) v.elyDone = true;
  return { ok: true, sec: s, cl2: +v.ely.cl2.toFixed(2), cu: +v.ely.cu.toFixed(2),
    left: +(v.solutes.cucl2 || 0).toFixed(2), t: +v.ely.t.toFixed(0), done };
}
/* 断开电源：气泡停止 */
function electrolyzeStop(v) {
  if (!v) return { err: 'no_vessel' };
  v.elyOn = false;
  v.gas = false;
  return { ok: true };
}

/* ===================== 原电池：铜锌双液电池 + 盐桥 ===================== */
/* 某容器里插着的金属片（锌片 / 铜片），判据与电极一致：片子下沿要伸进容器口以下 */
function platesOf(v) {
  if (!v || !VESSELS[v.kind]) return [];
  const G = geomOf(v);
  const x0 = v.x + 6, x1 = v.x + G.w - 6, yTop = v.y + 8, yBottom = v.y + G.h + 24;
  return C.items.filter(o => {
    if (o.kind !== 'znplate' && o.kind !== 'cuplate') return false;
    const OG = geomOf(o);
    const cx = o.x + OG.w / 2, bottom = o.y + OG.baseY;
    return cx > x0 && cx < x1 && bottom > yTop && bottom <= yBottom;
  }).sort((a, b) => a.x - b.x);
}
function plateIn(v, kind) { return platesOf(v).find(p => p.kind === kind) || null; }

/* 盐桥的两条腿是否分别落进 a、b 两个容器里（腿要伸到液面以下才算接通） */
function bridgeInto(sb, v) {
  if (!sb || !v || !VESSELS[v.kind]) return false;
  const SG = geomOf(sb), VG = geomOf(v);
  const legs = [sb.x + 7, sb.x + SG.w - 7];
  const low = sb.y + SG.baseY;
  const ratio = Math.max(0, Math.min(1, (v.vol || 0) / VG.cap));
  const surf = v.y + VG.baseY - VG.levelH * ratio;      /* 液面所在的绝对 y */
  return legs.some(lx => lx > v.x + 4 && lx < v.x + VG.w - 4)
    && low > surf && low <= v.y + VG.h + 20;
}

/* 电动势：标准 1.10 V，按 Nernst 方程随两侧离子浓度比微调（Cu²⁺ 越浓、Zn²⁺ 越稀，电动势越大） */
function galvanicEmf(a, b) {
  const cn = Math.max(0.01, (a.solutes.znso4 || 0) / Math.max(1, a.vol));
  const cc = Math.max(0.01, (b.solutes.cuso4 || 0) / Math.max(1, b.vol));
  const e = 1.10 + 0.0296 * Math.log10(cc / cn);
  return +Math.max(0.2, Math.min(1.6, e)).toFixed(2);
}

/* 寻找整套装置：一个"锌半电池"（锌片 + ZnSO₄）、一个"铜半电池"（铜片 + CuSO₄）、中间由盐桥连通 */
function galvanicSetup() {
  const cells = C.items.filter(v => VESSELS[v.kind]);
  const znV = cells.find(v => plateIn(v, 'znplate') && (v.solutes.znso4 || 0) > 0.4
    && !(plateIn(v, 'cuplate') && (v.solutes.cuso4 || 0) > 0.4));
  const cuV = cells.find(v => plateIn(v, 'cuplate') && (v.solutes.cuso4 || 0) > 0.4
    && v !== znV && !(plateIn(v, 'znplate') && (v.solutes.znso4 || 0) > 0.4));
  if (!znV || !cuV) {
    const znP = cells.some(v => plateIn(v, 'znplate')), cuP = cells.some(v => plateIn(v, 'cuplate'));
    const znL = cells.some(v => (v.solutes.znso4 || 0) > 0.4);
    const cuL = cells.some(v => (v.solutes.cuso4 || 0) > 0.4);
    let why = 'need_two_cells';
    if (!znP) why = 'no_zn';
    else if (!cuP) why = 'no_cu';
    else if (!znL) why = 'no_zn_liq';
    else if (!cuL) why = 'no_cu_liq';
    return { ok: false, err: why };
  }
  const sb = C.items.find(o => o.kind === 'saltbridge' && bridgeInto(o, znV) && bridgeInto(o, cuV));
  if (!sb) return { ok: false, err: 'no_bridge', znV, cuV };
  return { ok: true, znV, cuV, sb, znPlate: plateIn(znV, 'znplate'), cuPlate: plateIn(cuV, 'cuplate'),
    emf: galvanicEmf(znV, cuV) };
}

/* 放电一段时间（秒）：Zn − 2e⁻ → Zn²⁺（负极溶解）/ Cu²⁺ + 2e⁻ → Cu（正极析出） */
function galvanize(sec) {
  const s = galvanicSetup();
  if (!s.ok) return { err: s.err };
  const a = s.znV, b = s.cuV;
  const cu0 = b.solutes.cuso4 || 0;
  if (cu0 < 0.02) { b.cellDone = true; return { err: 'spent' }; }
  const ss = Math.max(1, Math.min(120, +sec || 10));
  const n = Math.min(cu0, ss * 0.14);        /* 每秒约 0.14 单位 CuSO₄ 被还原 */
  b.solutes.cuso4 = cu0 - n;
  if (b.solutes.cuso4 < 0.02) delete b.solutes.cuso4;
  a.solutes.znso4 = (a.solutes.znso4 || 0) + n;
  s.znPlate.dissolved = (s.znPlate.dissolved || 0) + n;   /* 锌片越用越薄 */
  s.cuPlate.grown = (s.cuPlate.grown || 0) + n;           /* 铜片表面越积越厚 */
  if (!b.cell) b.cell = { t: 0, zn: 0, cu: 0, e: 0, i: 0 };
  const c = b.cell;
  c.t += ss; c.zn += n; c.cu += n;
  c.e = galvanicEmf(a, b);
  c.i = +(c.e / 12 * 1000).toFixed(0);      /* 外电路取 10 Ω，电池内阻约 2 Ω */
  b.cellOn = true;
  if (!b.cellLogged) {
    b.cellLogged = true;
    PORT.logIt('hot', '<b>原电池</b>没有外接电源，靠 <b>Zn 与 Cu 的活泼性差异</b>自发产生电流：电子从锌片经导线流向铜片',
      'Zn − 2e⁻ → Zn²⁺（负极，氧化）');
    PORT.logIt('', '<b>负极（锌片）</b>：Zn − 2e⁻ → Zn²⁺，锌片不断溶解变薄，ZnSO₄ 浓度升高', 'Zn − 2e⁻ → Zn²⁺');
    PORT.logIt('precip', '<b>正极（铜片）</b>：Cu²⁺ + 2e⁻ → Cu，铜片表面析出红色铜、逐渐变厚，蓝色变浅', 'Cu²⁺ + 2e⁻ → Cu');
    PORT.logIt('', '<b>盐桥</b>：K⁺ 移向铜半电池、Cl⁻ 移向锌半电池，中和两侧积累的电荷，使电流持续', '总反应：Zn + Cu²⁺ → Zn²⁺ + Cu');
  }
  PORT.logIt('', `继续放电 ${ss} s：电动势 ${c.e} V、电流约 ${c.i} mA，已溶解 Zn ${num(c.zn, 1)} 份、析出 Cu ${num(c.cu, 1)} 份`);
  const done = !((b.solutes.cuso4 || 0) > 0.02);
  if (done) b.cellDone = true;
  return { ok: true, sec: ss, e: c.e, i: c.i, zn: +c.zn.toFixed(2), cu: +c.cu.toFixed(2),
    left: +((b.solutes.cuso4) || 0).toFixed(2), t: +c.t.toFixed(0), done };
}
function galvanicStop() {
  C.items.forEach(v => { if (v.cellOn) { v.cellOn = false; v.cellStop = true; } });
  return { ok: true };
}

/* ===================== 电解水：U 形管两腿分别收 H₂ / O₂ ===================== */
/* 每条腿最多收 40 份气体（视图按 2.2 px/份 换算气柱高度），两腿气体体积比严格 2:1 */
const UW_LEG = 40;
function waterEly(v, sec) {
  if (!v || v.kind !== 'uwater') return { err: 'no_vessel' };
  const els = electrodesOf(v);
  if (els.length < 2) return { err: 'need_electrode' };
  if (!powerOn()) return { err: 'no_power' };
  if ((v.vol || 0) < 2) return { err: 'no_liq' };
  if ((v.solutes.h2o || 0) < 1) return { err: 'no_water' };
  if (!v.wely) v.wely = { t: 0, h2: 0, o2: 0 };
  const w = v.wely;
  const roomA = UW_LEG - w.h2, roomB = UW_LEG - w.o2;
  /* 两腿按 2:1 收气，阴极（H₂）那条腿先满 → 整套装置就收不下了 */
  if (roomA < 0.4) { v.welyFull = true; return { err: 'full' }; }
  const s = Math.max(1, Math.min(120, +sec || 10));
  /* 每秒阴极 1.2 份 H₂、阳极 0.6 份 O₂；两腿都留空间，且比值严格 2:1 */
  let dh = Math.min(roomA, s * 1.2);
  let dox = Math.min(roomB, dh / 2);
  dh = Math.min(dh, dox * 2);
  w.h2 += dh; w.o2 += dox; w.t += s;
  /* 水被消耗：体积略减、H₂O 略减（电解水耗水很少，主要为显示） */
  const loss = Math.min(v.vol, s * 0.04);
  v.vol -= loss;
  v.solutes.h2o = Math.max(0, (v.solutes.h2o || 0) - loss);
  if (v.vol < 0.5) v.vol = 0;
  v.wElyOn = true;
  v.gas = true; v.gasType = 'h2';
  els[0].pole = '-'; els[1].pole = '+';
  if (!v.wLogged) {
    v.wLogged = true;
    PORT.logIt('hot', '<b>接通直流电源</b>：水是<b>弱电解质</b>，通电后两腿的电极上分别冒出气泡，气体在尖嘴下方逐渐聚集、把液面往下压',
      '2H₂O —通电→ 2H₂↑ + O₂↑');
    PORT.logIt('gas', '<b>阴极（接 −）</b>：2H₂O + 2e⁻ → H₂↑ + 2OH⁻，气体体积<b>多</b>的一腿是氢气', '2H₂O + 2e⁻ → H₂↑ + 2OH⁻');
    PORT.logIt('gas', '<b>阳极（接 ＋）</b>：2H₂O − 4e⁻ → O₂↑ + 4H⁺，气体体积<b>少</b>的一腿是氧气', '2H₂O − 4e⁻ → O₂↑ + 4H⁺');
  }
  PORT.logIt('', `继续通电 ${s} s：已收集 H₂ ${num(w.h2, 1)} 份、O₂ ${num(w.o2, 1)} 份，体积比 ${w.o2 > 0.2 ? '≈ ' + (w.h2 / w.o2).toFixed(2) + ' : 1' : '待积累'}`);
  if (!w.concluded && w.h2 >= 2 && w.o2 >= 1) {
    w.concluded = true;
    PORT.logIt('hot', `<b>V(H₂) : V(O₂) = ${(w.h2 / w.o2).toFixed(2)} : 1 ≈ 2 : 1</b>——由阿伏加德罗定律可知，水中氢、氧原子的个数比为 2 : 1。这证明<b>水是由氢元素和氧元素组成的化合物</b>，化学式为 <b>H₂O</b>`,
      '电解水：V(H₂) : V(O₂) = 2 : 1');
  }
  const full = (UW_LEG - w.h2) < 0.4 && (UW_LEG - w.o2) < 0.4;
  if (full) v.welyFull = true;
  return { ok: true, sec: s, h2: +w.h2.toFixed(2), o2: +w.o2.toFixed(2),
    ratio: w.o2 > 0.05 ? +(w.h2 / w.o2).toFixed(2) : 0, t: +w.t.toFixed(0), full };
}
function waterElyStop(v) {
  if (!v) return { err: 'no_vessel' };
  v.wElyOn = false;
  v.gas = false;
  return { ok: true };
}
/* 检验气体：氢气——点燃（淡蓝色火焰 / 爆鸣）；氧气——带火星木条复燃 */
function waterGasTest(v, kind) {
  if (!v || !v.wely) return { err: 'no_gas' };
  const w = v.wely;
  const isH2 = kind === 'h2';
  const amt = isH2 ? w.h2 : w.o2;
  if (amt < 1) return { err: 'low' };
  if (isH2) {
    w.h2 = Math.max(0, w.h2 - amt);
    PORT.logIt('hot', '把燃着的木条靠近阴极尖嘴，打开旋塞放出气体：气体<b>安静地燃烧、发出淡蓝色火焰</b>（若混有空气会发出<b>尖锐爆鸣声</b>）——证明这腿收的是<b>氢气</b>',
      '2H₂ + O₂ —点燃→ 2H₂O');
    toast('淡蓝色火焰 → 氢气');
  } else {
    w.o2 = Math.max(0, w.o2 - amt);
    PORT.logIt('hot', '把<b>带火星的木条</b>伸到阳极尖嘴处，打开旋塞：木条<b>重新剧烈燃烧</b>——<b>氧气支持燃烧</b>，这腿收的是<b>氧气</b>',
      'O₂ 使带火星的木条复燃');
    toast('木条复燃 → 氧气');
  }
  v.gasTested = v.gasTested || {};
  v.gasTested[isH2 ? 'h2' : 'o2'] = true;
  return { ok: true, kind: isH2 ? 'h2' : 'o2', used: +amt.toFixed(2) };
}

export { electrodesOf, powerOn, electrolyze, electrolyzeStop, platesOf, plateIn, bridgeInto, galvanicEmf, galvanicSetup, galvanize, galvanicStop, waterEly, waterElyStop, waterGasTest };
