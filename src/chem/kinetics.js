/* chem/kinetics.js — 反应速率与化学平衡引擎（浓度 / 温度驱动，逐帧积分） */
import { C } from './engine.js';
import { VESSELS } from './geom.js';
import { CLOCK, toast } from '../core/util.js';
import { logIt, renderChem, renderInspector } from './view.js';

/* ---------- 参数 ---------- */
const KF = 0.9;       // 络合正反应速率常数（Fe³⁺ + SCN⁻ → FeSCN）
const KB = 0.09;      // 逆反应（离解）速率常数，K = KF/KB ≈ 10
const KT = 0.013;     // 硫代硫酸钠与酸的反应速率常数
const KH = 0.05;      // 过氧化氢分解速率常数（MnO₂ 催化）
const EA = 52000;      // 活化能 J/mol：52 kJ/mol ≈“每升 10 ℃ 速率加倍”（教学取值）
const RGAS = 8.314;   // 气体常数 J/(mol·K)
const T0K = 298.15;   // 参考温度 25 ℃
const KDT = 0.12;      // 积分步长（秒），与定时器周期一致
const SAMPLE_MS = 220;
const MAX_POINTS = 260;

const KIN = {
  on: true,
  t: 0,                 // 全局反应时间（秒）
  tab: 'curve',         // 面板页签：curve | analysis
  focusId: null,        // 当前采样容器
  series: { t: [], fe3: [], fescn: [], s: [], h2o2: [], o2: [] },
  lastSample: 0,
  lastRender: 0,
  rate: 0,              // 当前焦点容器的瞬时速率（用于面板显示）
  v0: 0,                // 初速率（前 3.2 s 线性拟合斜率）
  v0s: 0,               // 沉淀生成的初速率
  runs: [],             // 速率分析：已记录的实验点 {name, c0, v0, half, temp}
  fit: null,            // ln v₀–ln c₀ 拟合结果 {n, k, r2, count}
  fitEa: null,          // ln k–1/T 拟合结果（活化能）{ea, A, r2, count}
  ea: 52,               // 面板显示用：由当前模型反算的活化能 kJ/mol
};

/* 温度因子：阿伦尼乌斯式 exp[−Ea/R·(1/T − 1/T₀)]，25 ℃ 时归一为 1
   取 Ea = 52 kJ/mol，在 25→35 ℃ 约加倍，与范特霍夫"每升 10 ℃ 速率约加倍"自洽 */
function tFactor(v) {
  const T = Math.max(278.15, (v.temp == null ? 22 : v.temp) + 273.15);
  return Math.exp(-EA / RGAS * (1 / T - 1 / T0K));
}

/* 络合平衡常数随温度（范特霍夫方程）：Fe³⁺+SCN⁻⇌Fe(SCN)²⁺ 为放热反应 ΔH<0，
   升温 K 减小 → 平衡左移 → 血红色变浅（与真实实验一致） */
const K298 = 10;         // 25 ℃ 时的平衡常数（= KF/KB）
/* 反应焓变：Fe³⁺+SCN⁻ 显色体系文献值约 −20 kJ/mol，对应 25→45 ℃ 颜色只浅约 7%，
   课堂上肉眼几乎看不出。这里取 −45 kJ/mol 的"教学放大值"，使升温变浅清晰可辨。 */
const DH_EQ = -45000;
function eqK(temp) {
  const T = Math.max(278.15, (temp == null ? 22 : temp) + 273.15);
  return K298 * Math.exp(-DH_EQ / RGAS * (1 / T - 1 / T0K));
}

function kEnsure(v) {
  if (!v.solutes) v.solutes = {};
  if (!v.solids) v.solids = {};
  if (!v.precip) v.precip = {};
  if (!v.kmeta) v.kmeta = { eq: false, eqAt: null, thioT0: null, thioDone: false, thioDur: null, turb: 0 };
  return v;
}

/* 有动力学活性的容器 */
function active(v) {
  return (v.solutes && (v.solutes.fecl3 || v.solutes.kscn || v.solutes.fescn ||
    v.solutes.na2s2o3 || v.solutes.h2so4 || v.solutes.h2o2)) ? true : false;
}

/* ---------- 单容器一步积分 ---------- */
function step1(v) {
  kEnsure(v);
  const km = v.kmeta;
  const factor = tFactor(v);
  const vol = Math.max(10, v.vol || 20);
  let moved = 0;

  /* ① 络合平衡：Fe³⁺ + SCN⁻ ⇌ Fe(SCN)²⁺（教学按 1:1 计量）
       速率按浓度单位计算，再折算回体积量（mL） */
  const cf = v.solutes.fecl3 || 0, cs = v.solutes.kscn || 0, cp = v.solutes.fescn || 0;
  if (cf > 0.001 || cs > 0.001 || cp > 0.001) {
    const kf = KF * factor;              // 正反应：速率常数随温度按阿伦尼乌斯增大
    const Kt = eqK(v.temp);              // 平衡常数随温度按范特霍夫方程变化
    const rf = kf * (cf / vol) * (cs / vol);
    const rb = (kf / Kt) * (cp / vol);   // 逆反应由 K 反推，升温对放热方向不利
    const cap = Math.min(cf, cs, 1e9);
    const dn = Math.max(-cp, Math.min((rf - rb) * vol * KDT, cap));
    if (Math.abs(dn) > 1e-4) {
      v.solutes.fecl3 = Math.max(0, cf - dn);
      v.solutes.kscn = Math.max(0, cs - dn);
      v.solutes.fescn = Math.max(0, cp + dn);
      moved += Math.abs(dn);
    }
    const rate = Math.abs(rf - rb);
    /* 净速率相对总速率很小且连续多帧稳定 → 判为达到平衡 */
    const rel = rate / Math.max(0.02, rf + rb);
    if (rel < 0.15 && cap > 0.02) { km.eqCnt = (km.eqCnt || 0) + 1; } else { km.eqCnt = 0; }
    if (km.eqCnt > 5 && !km.eq) {
      km.eq = true; km.eqAt = +KIN.t.toFixed(1);
      /* eqCp 只记首次平衡值，作为"原温度下的平衡基准"，后续升温/降温不被覆盖 */
      if (km.eqCp == null) km.eqCp = +cp.toFixed(3);
    }
    if (rel > 0.3 && km.eq) { km.eq = false; km.eqAt = null; km.eqCnt = 0; }
    km.K = +Kt.toFixed(2);
    /* 温度快照：必须"在新的温度下重新达到平衡"才采样，避免温度刚跳变就取到旧浓度 */
    const zone = v.temp >= 40 ? 'hot' : (v.temp < 30 ? 'cold' : 'mid');
    if (km.zone !== zone) { km.zone = zone; km.zoneT = KIN.t; km.eq = false; km.eqAt = null; km.eqCnt = 0; }
    if (km.eq && KIN.t - (km.zoneT || 0) > 1) {
      if (zone === 'hot' && km.hotSnap == null && cp > 0.1) km.hotSnap = +cp.toFixed(3);
      if (zone === 'cold' && km.hotSnap != null && km.coldSnap == null && cp > 0.1) km.coldSnap = +cp.toFixed(3);
    }
    KIN.rate = km.rate = rate;
  }

  /* ② 硫代硫酸钠 + 稀硫酸 → 硫沉淀（浑浊），速率受浓度与温度影响 */
  const c1 = v.solutes.na2s2o3 || 0, c2 = v.solutes.h2so4 || 0;
  if (c1 > 0.001 && c2 > 0.001) {
    if (km.thioT0 === null) km.thioT0 = +KIN.t.toFixed(1);
    const r = KT * (c1 / vol) * (c2 / vol) * factor;
    const dn = Math.min(r * vol * KDT, c1, c2);
    v.solutes.na2s2o3 = Math.max(0, c1 - dn);
    v.solutes.h2so4 = Math.max(0, c2 - dn);
    v.precip.s = (v.precip.s || 0) + dn * 1.1;
    km.turb = v.precip.s;
    moved += dn;
    if (!km.thioDone && km.turb >= 0.45) {
      km.thioDone = true;
      km.thioDur = +(KIN.t - km.thioT0).toFixed(1);
      logIt('precip', `硫代硫酸钠与稀硫酸反应：溶液出现浑浊（用时 ${km.thioDur} s）`,
        'Na₂S₂O₃ + H₂SO₄ → Na₂SO₄ + S↓ + SO₂↑ + H₂O');
    }
  }

  /* ③ 过氧化氢分解：MnO₂ 作催化剂（不消耗），催化剂量/接触面越大越快 */
  const ch = v.solutes.h2o2 || 0;
  if (ch > 0.001) {
    if (km.h2o2T0 === undefined) { km.h2o2T0 = +KIN.t.toFixed(2); km.h2o2_0 = ch; }
    const cat = v.solids && v.solids.mno2 ? Math.min(1, 0.28 + 0.46 * v.solids.mno2) : 0.02;
    const r = KH * (ch / vol) * cat * factor;
    const dn = Math.min(r * vol * KDT, ch);
    v.solutes.h2o2 = Math.max(0, ch - dn);
    v.o2 = (v.o2 || 0) + dn;
    if (v.o2 > 0.12) { v.gas = true; v.gasType = 'o2'; }
    km.rate = km.rate || 0;
    moved += dn;
    /* 半衰期：H₂O₂ 剩余量首次降到初始量一半时记录 */
    if (km.halfAt == null && km.h2o2_0 > 0.02 && v.solutes.h2o2 <= km.h2o2_0 * 0.5) {
      km.halfAt = +(KIN.t - km.h2o2T0).toFixed(1);
      logIt('kinetic', `过氧化氢消耗到初始量的一半，半衰期 t½ ≈ ${km.halfAt} s`, '速率分析可用来判断反应级数');
      patchRunHalf(v, km.halfAt);
    }
    if (!km.o2logged && v.o2 > 0.35) {
      km.o2logged = true;
      logIt('gas', '过氧化氢在二氧化锰催化下迅速分解，产生大量气泡（氧气）',
        '2H₂O₂ —MnO₂→ 2H₂O + O₂↑');
    }
  }
  return moved;
}

/* ---------- 采样与曲线 ---------- */
function sample() {
  const list = C.items.filter(v => VESSELS[v.kind] && active(v));
  if (!list.length) { KIN.focusId = null; return; }
  let v = list.find(x => x.id === KIN.focusId);
  if (!v) {
    v = list.find(x => (x.solutes && (x.solutes.fescn || x.solutes.fecl3))) || list[0];
    KIN.focusId = v.id;
    KIN.series = { t: [], fe3: [], fescn: [], s: [], h2o2: [], o2: [] };
  }
  const s = KIN.series;
  s.t.push(+KIN.t.toFixed(2));
  s.fe3.push(+((v.solutes.fecl3 || 0)).toFixed(3));
  s.fescn.push(+((v.solutes.fescn || 0)).toFixed(3));
  s.s.push(+((v.precip.s || 0)).toFixed(3));
  s.h2o2.push(+((v.solutes.h2o2 || 0)).toFixed(3));
  s.o2.push(+((v.o2 || 0)).toFixed(3));
  if (s.t.length > MAX_POINTS) {
    ['t', 'fe3', 'fescn', 's', 'h2o2', 'o2'].forEach(k => s[k].shift());
  }
  KIN.v0 = fitV0(s.fescn.some(x => x > 0.001) ? s.fescn : (s.h2o2.some(x => x > 0.001) ? s.o2 : s.s), s.t);
  KIN.v0s = fitV0(s.s, s.t);
}

/* ---------- 速率分析：记录实验点并做 ln v₀–ln c₀ 回归 ---------- */
function currentRun() {
  const v = KIN.focusId ? C.items.find(x => x.id === KIN.focusId) : null;
  if (!v || !v.kmeta || !(v.kmeta.h2o2_0 > 0)) return null;
  const vol = Math.max(10, v.vol || 20);
  const v0c = KIN.v0 / vol;                                   // 浓度速率 mol/(L·s)
  const cact = (v.solutes.h2o2 || 0) / vol;
  /* 求 k 用的浓度：v₀ 是前 3.2 s 的平均速率，配对的应是该窗口的平均浓度
     c̄ = c(现在) + v₀·(3.2/2)，否则高温组消耗更多会被系统性高估 k */
  const cmean = Math.max(1e-6, cact + v0c * 1.6);
  return {
    name: 'H₂O₂（MnO₂ ' + ((v.solids && v.solids.mno2) ? v.solids.mno2 + ' g' : '无') + '）',
    c0: +(v.kmeta.h2o2_0 / vol).toFixed(4),
    cact: +cact.toFixed(4),
    cmean: +cmean.toFixed(4),
    v0: +v0c.toFixed(4),
    v0raw: +KIN.v0.toFixed(4),
    vol: vol,
    temp: Math.round(v.temp == null ? 22 : v.temp),
    half: v.kmeta.halfAt == null ? null : v.kmeta.halfAt,
  };
}

function recRun() {
  const r = currentRun();
  if (!r) { toast('当前容器没有正在分解的过氧化氢，先加 H₂O₂ 与 MnO₂'); return; }
  if (!(r.v0 > 0.0001)) { toast('还没采到有效数据，等 2~3 秒再记录'); return; }
  if (KIN.runs.some(x => Math.abs(x.c0 - r.c0) < 1e-4 && Math.abs(x.v0 - r.v0) < 1e-4)) {
    toast('这条数据已经记录过了'); return;
  }
  KIN.runs.push(r);
  KIN.fit = fitOrder(KIN.runs);
  KIN.fitEa = fitArrhenius(KIN.runs, KIN.fit);
  toast(`已记录第 ${KIN.runs.length} 组：c₀ = ${r.c0} mol/L，v₀ = ${r.v0}/s，温度 ${r.temp} ℃`);
  renderCurve();
}

/* 半衰期补记：记录时还没测出 t½ 的那一组，等测出后回填 */
function patchRunHalf(v, half) {
  const vol = Math.max(10, v.vol || 20);
  const c0 = +(v.kmeta.h2o2_0 / vol).toFixed(4);
  for (let i = KIN.runs.length - 1; i >= 0; i--) {
    if (Math.abs(KIN.runs[i].c0 - c0) < 1e-4 && KIN.runs[i].half == null) { KIN.runs[i].half = half; break; }
  }
}

/* ln k = ln A − Ea/R · (1/T) 的最小二乘拟合 → 活化能 Ea
   k 取 v₀/cⁿ（n 用级数拟合结果，缺省按一级）；c 用记录时刻的实际浓度，避免被消耗拉偏 */
function fitArrhenius(runs, order) {
  const n = order ? order.n : 1;
  const pts = runs.filter(r => r.v0 > 0 && (r.cmean || r.cact || r.c0) > 0 && r.temp != null)
    .map(r => {
      const c = r.cmean || r.cact || r.c0;
      const k = r.v0 / Math.pow(c, n);
      return [1 / (r.temp + 273.15), Math.log(k), r.temp];
    });
  if (pts.length < 2) return null;
  const m = pts.length;
  const sx = pts.reduce((a, p) => a + p[0], 0), sy = pts.reduce((a, p) => a + p[1], 0);
  const sxy = pts.reduce((a, p) => a + p[0] * p[1], 0), sxx = pts.reduce((a, p) => a + p[0] * p[0], 0);
  const d = m * sxx - sx * sx;
  if (Math.abs(d) < 1e-16) return null;
  const slope = (m * sxy - sx * sy) / d, icpt = (sy - slope * sx) / m;
  const my = sy / m;
  const ssTot = pts.reduce((a, p) => a + (p[1] - my) ** 2, 0);
  const ssRes = pts.reduce((a, p) => a + (p[1] - (icpt + slope * p[0])) ** 2, 0);
  const ea = -slope * RGAS / 1000;   // kJ/mol
  return {
    ea: +ea.toFixed(1), A: +Math.exp(icpt).toFixed(4),
    r2: ssTot < 1e-12 ? 1 : +(1 - ssRes / ssTot).toFixed(3), count: m,
    tmin: Math.min(...pts.map(p => p[2])), tmax: Math.max(...pts.map(p => p[2])),
  };
}

/* ln v₀ = ln k + n·ln c₀ 的最小二乘拟合 → 反应级数 n */
function fitOrder(runs) {
  const pts = runs.filter(r => r.c0 > 0 && r.v0 > 0).map(r => [Math.log(r.c0), Math.log(r.v0)]);
  const n = pts.length;
  if (n < 2) return null;
  const sx = pts.reduce((a, p) => a + p[0], 0), sy = pts.reduce((a, p) => a + p[1], 0);
  const sxy = pts.reduce((a, p) => a + p[0] * p[1], 0), sxx = pts.reduce((a, p) => a + p[0] * p[0], 0);
  const d = n * sxx - sx * sx;
  if (Math.abs(d) < 1e-12) return null;
  const slope = (n * sxy - sx * sy) / d, icpt = (sy - slope * sx) / n;
  const my = sy / n;
  const ssTot = pts.reduce((a, p) => a + (p[1] - my) ** 2, 0);
  const ssRes = pts.reduce((a, p) => a + (p[1] - (icpt + slope * p[0])) ** 2, 0);
  return {
    n: +slope.toFixed(2), k: +Math.exp(icpt).toFixed(4),
    r2: ssTot < 1e-12 ? 1 : +(1 - ssRes / ssTot).toFixed(3), count: n,
  };
}

/* 初速率：对前 3 秒内的数据做最小二乘线性拟合斜率 */
function fitV0(arr, ts) {
  const pts = [];
  for (let i = 0; i < arr.length; i++) {
    if (ts[i] <= 3.2) pts.push([ts[i], arr[i]]);
  }
  if (pts.length < 3) return 0;
  const n = pts.length;
  const sx = pts.reduce((a, p) => a + p[0], 0);
  const sy = pts.reduce((a, p) => a + p[1], 0);
  const sxy = pts.reduce((a, p) => a + p[0] * p[1], 0);
  const sxx = pts.reduce((a, p) => a + p[0] * p[0], 0);
  const d = n * sxx - sx * sx;
  return d === 0 ? 0 : Math.max(0, (n * sxy - sx * sy) / d);
}

/* CSV 导出：时间 + 三条曲线 */
function exportCurveCSV() {
  const s = KIN.series;
  if (!s.t.length) { toast('还没有曲线数据，先做一次会产生浓度变化的实验'); return; }
  const rows = ['t/s,Fe3+/mL,Fe(SCN)3/mL,S precipitate/mL'];
  for (let i = 0; i < s.t.length; i++) {
    rows.push([s.t[i], s.fe3[i], s.fescn[i], s.s[i]].join(','));
  }
  const blob = new Blob(['\ufeff' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `浓度-时间曲线_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  toast(`已导出 ${s.t.length} 个采样点`);
}

/* ---------- 主循环 ---------- */
function tickKinetics(now) {
  if (!KIN.on) return;
  let moved = 0;
  C.items.forEach(v => { if (VESSELS[v.kind]) moved += step1(v); });
  KIN.t += KDT;
  if (now - KIN.lastSample > SAMPLE_MS) { KIN.lastSample = now; sample(); renderCurve(); }
  if (moved > 0.0008 && now - KIN.lastRender > 260) {
    KIN.lastRender = now;
    renderChem();
    renderInspector();
  }
}

let timer = null, kinPrev = 0;
/* 同样改用 requestAnimationFrame + KDT 节流：后台/息屏自动停帧，不再空转；
   tickKinetics 自己按真实时间步进，所以节流不会改变反应速率 */
function startKinetics() {
  if (timer) return;
  const tick = (now) => {
    timer = requestAnimationFrame(tick);
    if (!kinPrev) { kinPrev = now; return; }
    if (now - kinPrev < KDT * 1000) return;
    kinPrev = now;
    if (CLOCK.paused) return;
    try { tickKinetics(performance.now()); } catch (e) { /* 引擎自愈：单帧异常不打断实验 */ }
  };
  timer = requestAnimationFrame(tick);
}

function resetKinetics() {
  KIN.t = 0; KIN.focusId = null; KIN.series = { t: [], fe3: [], fescn: [], s: [], h2o2: [], o2: [] };
  KIN.rate = 0; KIN.v0 = 0; KIN.v0s = 0;
  renderCurve();
}

/* ---------- 曲线面板 ---------- */
const KIN_TABS = t => `<div class="kin-tabs">
  <button class="${KIN.tab === 'curve' ? 'on' : ''}" data-kin="tab-curve">浓度曲线</button>
  <button class="${KIN.tab === 'analysis' ? 'on' : ''}" data-kin="tab-analysis">速率分析</button></div>`;

function renderCurve() {
  const box = document.getElementById('curve-panel');
  if (!box || !box.classList.contains('on')) return;
  box.innerHTML = KIN.tab === 'analysis' ? viewAnalysis() : viewChart();
  const q = s => box.querySelector(s);
  const close = q('[data-kin=close]');
  if (close) close.addEventListener('click', () => box.classList.remove('on'));
  box.querySelectorAll('[data-kin^=tab-]').forEach(b =>
    b.addEventListener('click', () => { KIN.tab = b.dataset.kin === 'tab-analysis' ? 'analysis' : 'curve'; renderCurve(); }));
  const csv = q('[data-curve=csv]');
  if (csv) csv.addEventListener('click', exportCurveCSV);
  const rec = q('[data-kin=rec]');
  if (rec) rec.addEventListener('click', recRun);
  const clr = q('[data-kin=clear]');
  if (clr) clr.addEventListener('click', () => { KIN.runs = []; KIN.fit = null; renderCurve(); toast('已清空速率分析数据'); });
}

function viewChart() {
  const s = KIN.series;
  const W = 300, H = 132, PL = 30, PB = 16, PT = 10, PR = 8;
  const iw = W - PL - PR, ih = H - PT - PB;
  const tmax = Math.max(6, s.t.length ? s.t[s.t.length - 1] : 6);
  /* 体系自适应：过氧化氢体系画 H₂O₂ 衰减与 O₂ 生成，其余画络合/沉淀三条 */
  const h2mode = s.h2o2.some(x => x > 0.001);
  const lines = h2mode
    ? [['h2o2', '#6fa8ff', 'H₂O₂'], ['o2', '#e0d34a', 'O₂']]
    : [['fe3', '#6fa8ff', 'Fe³⁺'], ['fescn', '#e0555b', 'Fe(SCN)₃'], ['s', '#e0d34a', 'S↓']];
  const ymax = Math.max(1.2, ...lines.reduce((a, [k]) => a.concat(s[k]), []));
  const X = t => PL + (t / tmax) * iw;
  const Y = y => PT + ih - (y / ymax) * ih;
  const path = arr => arr.length < 2 ? '' :
    arr.map((y, i) => `${i ? 'L' : 'M'}${X(s.t[i]).toFixed(1)},${Y(y).toFixed(1)}`).join(' ');
  const grid = [0, .25, .5, .75, 1].map(f =>
    `<line x1="${PL}" y1="${(PT + ih - f * ih).toFixed(1)}" x2="${W - PR}" y2="${(PT + ih - f * ih).toFixed(1)}" stroke="#25405c" stroke-width=".7" opacity=".8"/>`).join('');
  const focus = KIN.focusId ? C.items.find(v => v.id === KIN.focusId) : null;
  const km = focus && focus.kmeta || {};
  return `
    <div class="curve-head"><span>浓度–时间曲线</span>
      <span class="curve-t">t = ${KIN.t.toFixed(1)} s</span>
      <button class="mini" data-curve="csv">CSV</button>
      <button class="x" data-kin="close">✕</button></div>
    ${KIN_TABS()}
    <svg viewBox="0 0 ${W} ${H}" class="curve-svg">
      ${grid}
      <line x1="${PL}" y1="${PT}" x2="${PL}" y2="${PT + ih}" stroke="#3a5a78" stroke-width="1"/>
      <line x1="${PL}" y1="${PT + ih}" x2="${W - PR}" y2="${PT + ih}" stroke="#3a5a78" stroke-width="1"/>
      <text x="2" y="${PT + 8}" font-size="7.5" fill="#7d93a9">${ymax.toFixed(1)}</text>
      <text x="2" y="${PT + ih}" font-size="7.5" fill="#7d93a9">0</text>
      <text x="${W - PR}" y="${H - 3}" font-size="7.5" fill="#7d93a9" text-anchor="end">t/s</text>
      ${lines.map(([k, col]) => s[k].length > 1 && s[k].some(x => x > 0)
    ? `<path d="${path(s[k])}" fill="none" stroke="${col}" stroke-width="1.7"/>` : '').join('')}
    </svg>
    <div class="curve-legend">
      ${lines.map(([, col, nm]) => `<span><i style="background:${col}"></i>${nm}</span>`).join('')}
    </div>
    <div class="curve-foot">
      <span>温度 ${focus ? Math.round(focus.temp) + ' ℃' : '—'}</span>
      <span>v₀ ${(KIN.v0 || 0).toFixed(2)}/s</span>
      <span>${km.K ? 'K ' + km.K : ''}</span>
      <span>${km.eq ? '已达平衡' : (km.halfAt != null ? 't½ ' + km.halfAt + ' s' : '反应进行中')}</span>
    </div>`;
}

function viewAnalysis() {
  const r = currentRun();
  const f = KIN.fit, fe = KIN.fitEa;
  const rows = KIN.runs.map((x, i) =>
    `<tr><td>${i + 1}</td><td>${x.temp}</td><td>${x.c0.toFixed(3)}</td><td>${x.v0.toFixed(3)}</td><td>${x.half == null ? '—' : x.half}</td></tr>`).join('');
  let verdict = '';
  if (f) {
    const n = f.n;
    const order = Math.abs(n - 1) < 0.25 ? '一级反应（n ≈ 1）' :
      (Math.abs(n - 2) < 0.3 ? '二级反应（n ≈ 2）' : (Math.abs(n) < 0.25 ? '零级反应（n ≈ 0）' : `级数约为 ${n}`));
    verdict = `<div class="kin-fit">ln v₀ = ln k + n·ln c₀ → <b>n = ${n}</b>，k = ${f.k}，R² = ${f.r2}<br>
      <span class="kin-note2">判读：${order}</span></div>`;
  } else {
    verdict = `<div class="kin-fit dim">再做一次<b>不同初始浓度</b>（改变 H₂O₂ 加量或加水稀释）的实验并点「记录」，即可由 ln v₀–ln c₀ 斜率求出反应级数 n。</div>`;
  }
  let eaBox;
  if (fe) {
    eaBox = `<div class="kin-fit ea">ln k = ln A − Ea/(R·T) → <b>Ea = ${fe.ea} kJ/mol</b>，R² = ${fe.r2}<br>
      <span class="kin-note2">温度组 ${fe.tmin}~${fe.tmax} ℃（${fe.count} 组）· 参考值 52.0 kJ/mol</span></div>`;
  } else {
    eaBox = `<div class="kin-fit dim">在<b>不同温度</b>下各记录一组（如 25 / 35 / 45 ℃ 水浴或加热），即可由 ln k–1/T 斜率求出<b>活化能 Ea</b>。</div>`;
  }
  const half = r && r.half != null ? `${r.half} s` : '未测出';
  return `
    <div class="curve-head"><span>速率分析</span>
      <span class="curve-t">t = ${KIN.t.toFixed(1)} s</span>
      <button class="mini" data-kin="rec">记录</button>
      <button class="x" data-kin="close">✕</button></div>
    ${KIN_TABS()}
    <div class="kin-body">
      <div class="kin-row"><span>体系</span><b>H₂O₂ 分解（MnO₂ 催化）</b></div>
      <div class="kin-row"><span>温度 T</span><b>${r ? r.temp + ' ℃' : '—'}</b></div>
      <div class="kin-row"><span>初始浓度 c₀</span><b>${r ? r.c0.toFixed(3) + ' mol/L' : '—'}</b></div>
      <div class="kin-row"><span>初速率 v₀</span><b>${r ? r.v0.toFixed(4) + ' mol/(L·s)' : '—'}</b></div>
      <div class="kin-row"><span>半衰期 t½</span><b>${half}</b></div>
    </div>
    ${verdict}
    ${eaBox}
    ${KIN.runs.length ? `<table class="kin-table"><thead><tr><th>#</th><th>T</th><th>c₀</th><th>v₀</th><th>t½</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="kin-foot"><button class="mini" data-kin="clear">清空</button>
      <span>已记录 ${KIN.runs.length} 组</span></div>` : ''}`;
}

function curveToggle(force) {
  const box = document.getElementById('curve-panel');
  if (!box) return;
  const on = force === undefined ? !box.classList.contains('on') : force;
  box.classList.toggle('on', on);
  if (on) renderCurve();
}

export { eqK, KIN, curveToggle, exportCurveCSV, recRun, renderCurve, resetKinetics, startKinetics, step1, tFactor };
