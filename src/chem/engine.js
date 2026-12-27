/* chem/engine.js — 化学状态与反应引擎（加药/反应/导气/溶液外观） */
import { PROD, RULES, SP } from './data.js';
import { LAMP, TARE, VESSELS, geomOf, nameOf } from './geom.js';
import { suAt } from './solub.js';
import { logIt, renderChem, renderInspector, setStatus } from './view.js';
import { clamp, num, toast } from '../core/util.js';

/* ===================== 化学：状态 ===================== */
const C = { items: [], next: 1, sel: null, pick: null, pickMass: null, pour: null, log: [], t0: Date.now(), series: [], linkEnd: null, linkHose: null };

function newVessel(kind, x, y) {
  return {
    id: C.next++, kind, x, y, rot: 0, vol: 0,
    solutes: {}, solids: {}, precip: {}, temp: 22,
    heating: false, boiling: false, gas: false, fired: {}, order: [], conc: 1, vaporT: 18
  };
}

function addItem(kind) {
  const G = geomOf(kind);
  let x = 108, y = kind === 'lamp' ? 464 - LAMP.h : 464 - G.h;
  if (C.items.length) {
    const right = Math.max(...C.items.map(v => v.x + geomOf(v).w));
    x = right + 24;
    if (x + G.w > 598) { x = 46; y = clamp(y - 96, 8, 464 - G.h); }
  }
  const v = newVessel(kind, clamp(x, 20, 600 - G.w), clamp(y, 6, kind === "lamp" ? 486 - LAMP.h : 464 - G.h));
  if (kind === 'lamp') { v.vol = 0; }
  if (kind === 'hose') { v.a = null; v.b = null; v.flow = 0; }
  C.items.push(v);
  C.sel = v.id;
  renderChem(); renderInspector();
  setStatus(`已取用<b>${nameOf(kind)}</b>，可拖动调整位置`);
  return v;
}

function amount(v, id) {
  if (v.solids[id]) return v.solids[id];
  return v.solutes[id] || 0;
}
function has(v, id) { return amount(v, id) > 0.02; }

function addReagent(v, id, mass) {
  const sp = SP[id];
  if (!sp) return;
  if (v.kind === 'balance') { toast('天平只用来称量，不能往里倒药——把容器放到天平上再读数'); return; }
  if (!v.order) v.order = [];
  v.order.push(id);
  if (sp.s) {
    /* 沸石（碎瓷片）：不溶解、不反应，只是提供气泡核防止暴沸 */
    if (id === 'chips') {
      if (v.vol < 0.5) { toast('先往容器里加液体，再投入沸石'); return; }
      v.antiBump = true;
      v.solids.chips = 1;
      logIt('hot', `向<b>${VESSELS[v.kind].name}</b>中投入几粒<b>沸石</b>（碎瓷片）：加热时它能不断放出小气泡、让液体平稳沸腾，<b>防止暴沸</b>`,
        '沸石是气泡的"种子"，避免液体局部过热后突然剧烈沸腾');
      react(v);
      return;
    }
    const m = Math.max(0.1, Math.min(20, +mass > 0 ? +mass : 1));
    v.solids[id] = (v.solids[id] || 0) + m;
    logIt('', `向<b>${VESSELS[v.kind].name}</b>中加入${sp.n}（${sp.f}）${num(m, 1)} g`);
  } else if (sp.gas) {
    v.solutes[id] = (v.solutes[id] || 0) + 1;
    v.gas = true;
    v.gasType = id;              /* 通入的就是这种气体，木条检验按它判定 */
    logIt('gas', `向<b>${VESSELS[v.kind].name}</b>中通入${sp.n}（${sp.f}）`);
  } else if (sp.ind) {
    v.solutes[id] = 1;
    logIt('color', `向<b>${VESSELS[v.kind].name}</b>中滴加${sp.n}`);
  } else {
    const cap = VESSELS[v.kind].cap;
    if (v.vol >= cap - 0.5) { toast('容器已装满，倒不进去了'); return; }
    const unit = v.kind === 'trough' ? 120 : v.kind === 'dish' || v.kind === 'spoon' ? 5 : v.kind === 'tube' ? 5 : 20;
    const add = Math.min(unit, cap - v.vol);
    v.vol += add;
    v.solutes[id] = (v.solutes[id] || 0) + add;
    if (v.kind === 'fsep') pushLayer(v, id, add);
    logIt('', `向<b>${VESSELS[v.kind].name}</b>中倒入${sp.n}（${sp.f}）${num(add, 0)} mL`);
  }
  react(v);
  /* 加完药立即刷新属性卡：否则卡片会停在"液体体积 0 / 空"的旧读数上 */
  if (typeof renderInspector === 'function') renderInspector();
}

/* 反应条件：heat 要酒精灯加热，ignite 要加热到引燃温度 */
function condOk(v, r) {
  if (!r.need) return true;
  if (r.need === 'heat') return !!v.heating;
  if (r.need === 'ignite') return !!v.heating;
  return true;
}
function condTxt(r) {
  return r.need === 'heat' ? '需要加热才能发生' : r.need === 'ignite' ? '需要点燃（加热到引燃温度）才能发生' : '';
}
/* 条件没满足时提醒一次，条件满足后把提醒清掉，方便反复做 */
function warnOnce(v, r, tag) {
  if (!v.warn) v.warn = {};
  if (v.warn[tag]) return;
  v.warn[tag] = true;
  logIt('hot', `「${r.eq || ''}」${condTxt(r)}`, '把酒精灯拖到容器正下方加热');
}

/* 可溶固体（食盐等）遇水就溶解，固体质量转成溶质；超过溶解度的部分留在底部（饱和溶液） */
const SOLUB = { nacl: 0.36 };   /* 常温下 NaCl 溶解度约 36 g / 100 mL 水 */
/* 溶解度随温度变化明显的溶质（KNO₃）按溶解度曲线算，单位换算成 g / mL 水 */
const SOLUB_T = { kno3: 1 };
function solubOf(k, temp) {
  if (SOLUB_T[k]) return suAt(k, temp == null ? 22 : temp) / 100;
  return SOLUB[k] || 0.5;
}
function dissolve(v) {
  if (!v || v.vol < 1) return 0;
  let n = 0;
  Object.keys(v.solids || {}).forEach(k => {
    const sp = SP[k];
    if (!sp || !sp.sol) return;
    const m = v.solids[k] || 0;
    if (m <= 0.02) return;
    const room = Math.max(0, v.vol * solubOf(k, v.temp) - (v.solutes[k] || 0));
    const take = Math.min(m, room);
    if (take <= 0.02) {
      if (v.satFor !== k) {
        v.satFor = k;
        logIt('', `<b>${sp.n}</b>不能再溶解了——溶液已经<b>饱和</b>，多余的固体沉在容器底部`);
      }
      return;
    }
    v.solutes[k] = (v.solutes[k] || 0) + take;
    v.solids[k] = m - take;
    if (v.solids[k] <= 0.02) delete v.solids[k];
    else if (v.satFor !== k) {
      v.satFor = k;
      logIt('', `<b>${sp.n}</b>只溶解了一部分（约 ${num(take, 1)} g），剩下的固体沉在底部——溶液已经<b>饱和</b>，再加也溶不动了`);
    }
    n += 1;
  });
  return n;
}

/* 溶质质量分数 ω(%)：已溶解的溶质质量 ÷ 溶液质量（水按 1 mL ≈ 1 g，气体与指示剂不计入）
   注意：底部没溶完的固体（v.solids）不算溶液的一部分，这正是学生最容易算错的地方 */
function omegaOf(v) {
  if (!v || !v.solutes) return 0;
  const water = Math.max(0, v.vol || 0);
  let m = 0;
  Object.keys(v.solutes).forEach(k => {
    const sp = SP[k];
    /* 水是溶剂（vol 里已经算过）、气体和指示剂不算溶质、沸石是助剂 */
    if (!sp || sp.gas || sp.ind || k === 'h2o' || k === 'chips') return;
    const a = v.solutes[k] || 0;
    if (a > 0.001) m += a;
  });
  const tot = water + m;
  return tot > 0.05 ? +(m / tot * 100).toFixed(1) : 0;
}

/* 饱和判断：找出占比最大的可溶溶质，按该温度的溶解度算"这杯水最多能溶多少"
   返回 null 表示没有可判断的溶质（没溶质、或该溶质没有溶解度数据） */
function satInfo(v) {
  if (!v || !(v.vol > 0)) return null;
  let k = null, m = 0;
  Object.keys(v.solutes || {}).forEach(id => {
    const sp = SP[id];
    if (!sp || sp.gas || sp.ind || id === 'h2o' || id === 'chips' || !sp.sol) return;
    const a = v.solutes[id] || 0;
    if (a > m) { m = a; k = id; }
  });
  if (!k) return null;
  const S = SOLUB_T[k] ? suAt(k, v.temp) : (SOLUB[k] ? SOLUB[k] * 100 : null);
  if (S == null) return null;
  const max = v.vol * S / 100;
  return {
    k, S, max: +max.toFixed(2), cur: +m.toFixed(2),
    left: +(max - m).toFixed(2),
    pct: max > 0 ? Math.min(100, +(m / max * 100).toFixed(0)) : 100
  };
}

/* —— 燃烧匙：把勺里的固体直接放在空气中点燃（对比纯氧里的现象） —— */
const AIR_BURN = {
  sulfur: { tint: 'violet', burn: 8,
    tx: '硫粉在空气中燃烧，发出<b>微弱的淡蓝色火焰</b>，放出热量，生成有刺激性气味的气体（在纯氧中是明亮的蓝紫色）',
    eq: 'S + O₂ —点燃→ SO₂', gas: 'so2' },
  carbon: { tint: 'white', burn: 8,
    tx: '木炭在空气中燃烧，只是<b>红热</b>、不发白光（在纯氧中才发出白光），放出热量，生成能使澄清石灰水变浑浊的气体',
    eq: 'C + O₂ —点燃→ CO₂', gas: 'co2' },
  mg: { tint: 'white', burn: 8,
    tx: '镁条在空气中剧烈燃烧，发出<b>耀眼的白光</b>，放出大量热，生成白色固体',
    eq: '2Mg + O₂ —点燃→ 2MgO', solid: 'mgo' },
  redp: { tint: 'white', burn: 10,
    tx: '红磷在空气中被点燃，产生<b>大量白烟</b>（P₂O₅ 固体小颗粒），放出热量；'
      + '冷却后瓶内氧气被消耗、压强变小，打开止水夹水会倒吸进来，体积约占瓶内空气的 <b>1/5</b>',
    eq: '4P + 5O₂ —点燃→ 2P₂O₅', solid: 'p2o5' },
  whitep: { tint: 'white', burn: 12,
    tx: '白磷在空气中剧烈燃烧，发出<b>黄白色火焰</b>、产生<b>大量白烟</b>；'
      + '它着火点只有约 40 ℃，稍一受热就自燃，所以必须保存在<b>冷水</b>里',
    eq: '4P + 5O₂ —点燃→ 2P₂O₅', solid: 'p2o5' },
  fe: { tint: 'spark', burn: 4, noFlame: 1,
    tx: '铁丝在空气中只能被烧成<b>红热</b>状态，<b>不能燃烧</b>；要看到火星四射，必须把铁丝伸进盛有<b>纯氧</b>的集气瓶里',
    eq: '' },
  cu: { tint: 'spark', burn: 4, noFlame: 1,
    tx: '铜片在空气中加热，表面逐渐变黑（生成氧化铜），<b>不能燃烧</b>',
    eq: '2Cu + O₂ —Δ→ 2CuO', solid: 'cuo' }
};
function igniteAir(v) {
  if (!v) return null;
  if (v.kind !== 'spoon') { toast('只有燃烧匙上的药品才能直接在空气里点燃'); return null; }
  const keys = Object.keys(v.solids || {}).filter(k => v.solids[k] > 0.05);
  if (!keys.length) { toast('燃烧匙里还没有药品'); logIt('', '燃烧匙里是空的，先在勺里放少量固体药品'); return null; }
  const k = keys[0];
  const cfg = AIR_BURN[k];
  if (!cfg) {
    toast('这种物质在空气里点不着');
    logIt('', `<b>${SP[k] ? SP[k].n : k}</b>在空气里点不着`);
    return null;
  }
  const m = v.solids[k];
  v.solids[k] = Math.max(0, m * 0.35);          /* 烧掉大部分，留一点残渣 */
  if (v.solids[k] < 0.05) delete v.solids[k];
  if (cfg.solid) v.solids[cfg.solid] = (v.solids[cfg.solid] || 0) + Math.max(0.5, m * 0.5);
  if (cfg.gas) { v.gas = true; v.gasType = cfg.gas; }
  v.airBurned = k; v.airTint = cfg.tint;   /* 供教材实验判分用 */
  if (cfg.noFlame) { v.redT = 6; }            /* 只红热、不起火苗 */
  else { v.burning = true; v.burnT = cfg.burn; v.burnTint = cfg.tint; }
  v.temp = Math.min(120, (v.temp || 22) + 40);
  logIt(cfg.gas ? 'gas' : 'hot', cfg.tx, cfg.eq);
  return cfg;
}

/* —— 质量：器皿自重 + 固体 + 溶液（按 1 g/mL）+ 沉淀 —— */
function vesselMass(v) {
  let m = TARE[v.kind] || 8;
  Object.keys(v.solids || {}).forEach(k => { m += v.solids[k]; });
  m += (v.vol || 0);
  Object.keys(v.precip || {}).forEach(k => { m += v.precip[k]; });
  return m;
}
/* 台面上整套装置的质量：反应在模型里会有取整损耗，用 mLoss 把它补平，保证反应前后读数一致 */


/* 台面上整套装置的质量：反应在模型里会有取整损耗，用 mLoss 把它补平，保证反应前后读数一致 */
function benchMass() {
  let m = 0;
  C.items.forEach(v => { if (v.kind !== 'balance') m += vesselMass(v) + (v.mLoss || 0); });
  return m;
}
function balanceReading(v) {
  const m = benchMass();
  if (v) v.read = +m.toFixed(1);
  return +m.toFixed(1);
}
function react(v) {
  if (!v.solutes) v.solutes = {};
  if (!v.solids) v.solids = {};
  if (!v.precip) v.precip = {};
  if (!v.fired) v.fired = {};
  if (!v.warn) v.warn = {};
  if (v.vol < 0.5 && !Object.keys(v.solids).length && !Object.keys(v.solutes).some(k => SP[k] && SP[k].gas)) return;
  const m0 = vesselMass(v);
  const gas0 = v.gas;
  const a0 = { solids: Object.assign({}, v.solids), solutes: Object.assign({}, v.solutes), precip: Object.assign({}, v.precip) };
  /* 有水的先把可溶固体溶掉 */
  if (dissolve(v)) {
    const ks = Object.keys(v.solutes).filter(k => SP[k] && SP[k].sol);
    /* 升温时溶解度一点点变大，会连着几拍都在"溶解"：同一条记录 6 秒内只写一次，别刷屏 */
    const nowT = Date.now();
    if (ks.length && !(v.dissAt && nowT - v.dissAt < 6000)) {
      v.dissAt = nowT;
      logIt('', `${ks.map(k => SP[k].n).join('、')}溶解在水里，固体消失`);
    }
  }
  let changed = false;
  RULES.forEach((r, ri) => {
    const tag = 'r' + ri;
    const cond = condOk(v, r);
    /* —— 沉淀遇酸：溶解（冒气泡）或惰性（不溶，用于离子检验定性） —— */
    if (r.prec && r.by) {
      if ((v.precip[r.prec] || 0) < 0.05) { v.fired[tag] = false; delete v.warn[tag]; return; }
      if (!has(v, r.by)) { v.fired[tag] = false; delete v.warn[tag]; return; }
      if (v.fired[tag]) return;
      delete v.warn[tag];
      v.fired[tag] = true;
      if (r.inert) {
        if (!v.inertLogged) v.inertLogged = {};
        if (!v.inertLogged[r.prec]) {
          v.inertLogged[r.prec] = true;
          changed = true;
          logIt('precip', r.tx, r.eq);
        }
        return;
      }
      const take = Math.min(v.precip[r.prec], amount(v, r.by));
      v.precip[r.prec] = Math.max(0, v.precip[r.prec] - take);
      if (v.precip[r.prec] < 0.02) delete v.precip[r.prec];
      v.solutes[r.by] = Math.max(0, (v.solutes[r.by] || 0) - take);
      if (v.solutes[r.by] < 0.02) delete v.solutes[r.by];
      if (r.gas) { v.gas = true; v.gasType = r.gasKey || 'co2'; }
      if (v.gasType === 'co2') v.co3ok = true;   /* 碳酸盐沉淀遇酸放 CO₂：同样说明原溶液含 CO₃²⁻ */
      changed = true;
      logIt('precip', r.tx, r.eq);
      return;
    }
    /* —— 单组分：加热分解（solo = 某种固体/溶质，precip = 某种沉淀） —— */
    if (r.solo || r.precip) {
      const key = r.solo || r.precip;
      const amt = r.precip ? (v.precip[key] || 0) : amount(v, key);
      if (amt < 0.05) { v.fired[tag] = false; delete v.warn[tag]; return; }
      if (!cond) { warnOnce(v, r, tag); return; }
      if (v.fired[tag]) return;
      delete v.warn[tag];
      const take = Math.min(amt, 1);
      if (r.precip) v.precip[key] = Math.max(0, (v.precip[key] || 0) - take);
      else if (v.solids[key] !== undefined) v.solids[key] = Math.max(0, v.solids[key] - take);
      else v.solutes[key] = Math.max(0, (v.solutes[key] || 0) - take);
      if (r.solidOut === 'cuo') v.blackened = true;
    if (r.solidOut) v.solids[r.solidOut] = (v.solids[r.solidOut] || 0) + Math.max(0.6, take * 0.8);
      if (r.gas) {
        v.gas = true;
        v.gasType = r.gasKey || (r.eq && r.eq.indexOf('CO₂') >= 0 ? 'co2' : r.eq && r.eq.indexOf('O₂') >= 0 ? 'o2' : r.gasType || null);
      }
      if (r.hot) v.temp = Math.min(120, v.temp + 8);
      v.fired[tag] = true;
      changed = true;
      logIt(r.gas ? 'gas' : r.hot ? 'hot' : 'color', r.tx, r.eq);
      return;
    }
    /* —— 两种物质 —— */
    if (!has(v, r.a) || !has(v, r.b)) { v.fired[tag] = false; delete v.warn[tag]; return; }
    if (!cond) { warnOnce(v, r, tag); return; }
    /* 同一对试剂可以"分批"反应：再往里加料（量变大）时要允许重新反应一次，
       否则"逐滴加酸直到酚酞褪色"这类操作会卡在第二次加料不反应 */
    const ta0 = amount(v, r.a), tb0 = amount(v, r.b);
    if (v.fired[tag]) {
      const sig = v.firedSig && v.firedSig[tag];
      if (sig && ta0 <= sig[0] + 0.03 && tb0 <= sig[1] + 0.03) return;
    }
    delete v.warn[tag];
    const ta = amount(v, r.a), tb = amount(v, r.b);
    /* piece：金属片/金属粒被置换时只"变薄"，不会整块消失（视觉上保持金属体存在） */
    const take = Math.min(r.piece ? ta * 0.55 : ta, tb);
    if (take < 0.05) return;
    if (!r.keep) {
      if (v.solids[r.a] !== undefined) v.solids[r.a] = Math.max(0, v.solids[r.a] - take);
      else v.solutes[r.a] = Math.max(0, (v.solutes[r.a] || 0) - take);
      if (v.solids[r.b] !== undefined) v.solids[r.b] = Math.max(0, v.solids[r.b] - take);
      else v.solutes[r.b] = Math.max(0, (v.solutes[r.b] || 0) - take);
    }
    if (r.pre) v.precip[r.pre] = (v.precip[r.pre] || 0) + Math.max(0.6, take * 0.9);
    if (r.solidOut === 'cuo') v.blackened = true;
    if (r.solidOut) v.solids[r.solidOut] = (v.solids[r.solidOut] || 0) + Math.max(0.6, take * 0.8);
    if (r.mk) v.solutes[r.mk] = (v.solutes[r.mk] || 0) + Math.max(2, take * 0.6);
    if (r.gas) {
      v.gas = true;
      v.gasType = r.gasKey || (r.eq.indexOf('CO₂') >= 0 ? 'co2' : r.eq.indexOf('O₂') >= 0 ? 'o2' : r.eq.indexOf('H₂') >= 0 ? 'h2' : (v.gasType || null));
      /* 碳酸盐 + 酸 放出 CO₂：记为"已检出 CO₃²⁻"，供离子检验报告用 */
      if (v.gasType === 'co2' && ['na2co3', 'caco3', 'nahco3'].some(k => r.a === k || r.b === k)) v.co3ok = true;
    }
    if (r.hot) v.temp = Math.min(99, v.temp + 8);
    if (r.need === 'ignite') { v.burning = true; v.burnT = 8; v.burnTint = r.burnTint || 'white'; }
    /* 高温固固反应（如木炭还原氧化铜）：反应一旦结束就不再产气，导管里的气流是有限的 */
    if (r.need === 'heat') v.gasOnce = true;
    v.fired[tag] = true;
    if (!v.firedSig) v.firedSig = {};
    v.firedSig[tag] = [amount(v, r.a), amount(v, r.b)];
    changed = true;
    logIt(r.pre ? 'precip' : r.gas ? 'gas' : r.hot ? 'hot' : 'color', r.tx, r.eq);
  });
  Object.keys(v.solids).forEach(k => { if (v.solids[k] < 0.02) delete v.solids[k]; });
  Object.keys(v.solutes).forEach(k => { if (v.solutes[k] < 0.02) delete v.solutes[k]; });
  if (changed) {
    const d = m0 - vesselMass(v);
    let vented = 0;
    if (!gas0 && v.gas && !v.sealed) {
      /* 这次才产气且敞口：按化学计量估算逸出气体的质量（碳酸盐 → CO₂ ≈ 0.42 : 1） */
      const FACT = { na2co3: 44 / 106, nahco3: 44 / 84, caco3: 44 / 100, mgco3: 44 / 84 };
      Object.keys(FACT).forEach(k => {
        const used = (a0.solutes[k] || 0) + (a0.solids[k] || 0)
          - (v.solutes[k] || 0) - (v.solids[k] || 0);
        if (used > 0.02) vented += used * FACT[k];
      });
    }
    if (vented > 0.02) {
      v.gasVented = (v.gasVented || 0) + vented;
      v.mLoss = (v.mLoss || 0) - vented;    /* 气体跑掉了，读数真的变小 */
      logIt('gas', `生成的气体从瓶口<b>逸出</b>，装置质量减少了约 <b>${num(vented, 1)} g</b>`, '');
    } else if (d > 0.01) {
      v.mLoss = (v.mLoss || 0) + d;         /* 密闭：把模型的取整损耗补平，读数不变 */
    } else if (d < -0.01) {
      v.mLoss = (v.mLoss || 0) + d;
    }
    renderChem(); renderInspector();
  }
  else { renderChem(); }
}

/* 用玻璃棒搅拌：加速溶解、抑制暴沸、给反应一个短时增益（heat.js 每拍多推一次） */
function stir(v, rod) {
  if (!v || !VESSELS[v.kind]) return null;
  const r = { dissolved: [], precip: 0 };
  if (v.vol > 0.5) {
    Object.keys(v.solids || {}).forEach(k => {
      const sp = SP[k];
      if (!sp || !sp.sol) return;
      const m = v.solids[k] || 0;
      if (m <= 0.02) return;
      const room = Math.max(0, v.vol * (SOLUB[k] || 0.5) - (v.solutes[k] || 0));
      const take = Math.min(m, room);
      if (take <= 0.02) { v.satFor = k; return; }
      v.solutes[k] = (v.solutes[k] || 0) + take;
      v.solids[k] = m - take;
      if (v.solids[k] <= 0.02) delete v.solids[k];
      r.dissolved.push(sp.n + (take < m - 0.02 ? '（部分溶解，溶液已饱和）' : ''));
    });
  }
  v.stirT = 6;                 /* 6 个节拍的搅拌增益 */
  v.stirAt = Date.now();       /* 最近一次搅拌时刻：加热时据此判暴沸 */
  v.bump = false;
  if (rod) { rod.stirT = 6; rod.stirAt = v.stirAt; }   /* 棒子摆动几个节拍 */
  react(v);
  return r;
}

/* ---- 胶头滴管：吸取少量液体后逐滴滴加（1 mL ≈ 20 滴，每滴 0.05 mL） ---- */
const DROP_V = 0.05;
function suck(dr, src) {
  if (!dr || dr.kind !== 'dropper') return { err: 'not_dropper' };
  if (!src || !VESSELS[src.kind]) return { err: 'no_src' };
  if ((src.vol || 0) < 0.1) return { err: 'no_liq' };
  const take = Math.min(2, src.vol);
  const k = take / src.vol;
  const mix = {};
  Object.keys(src.solutes || {}).forEach(id => {
    const m = src.solutes[id] * k;
    if (m <= 0.0001) return;
    mix[id] = m;
    src.solutes[id] -= m;
    if (src.solutes[id] < 0.02) delete src.solutes[id];
  });
  src.vol -= take;
  dr.held = { src: src.id, vol: take, mix };
  dr.drops = 0;
  logIt('', `用<b>胶头滴管</b>从<b>${VESSELS[src.kind].name}</b>里吸取约 ${num(take, 1)} mL 液体（管口不伸入液面以下、不接触容器壁）`);
  react(src);
  return { vol: +take.toFixed(2), src: src.id };
}
function drip(dr, dst, n) {
  if (!dr || dr.kind !== 'dropper') return { err: 'not_dropper' };
  if (!dr.held || dr.held.vol <= 0.005) return { err: 'empty' };
  if (!dst || !VESSELS[dst.kind]) return { err: 'no_dst' };
  const cap = VESSELS[dst.kind].cap;
  if (dst.vol >= cap - 0.01) return { err: 'dst_full' };
  const cnt = Math.max(1, Math.min(40, Math.round(n || 1)));
  let added = 0, drops = 0;
  for (let i = 0; i < cnt; i++) {
    if (dr.held.vol <= 0.005 || dst.vol >= cap - 0.005) break;
    const m = Math.min(DROP_V, dr.held.vol, cap - dst.vol);
    const k = m / dr.held.vol;
    Object.keys(dr.held.mix).forEach(id => {
      const mv = dr.held.mix[id] * k;
      dr.held.mix[id] -= mv;
      if (dr.held.mix[id] < 0.0001) delete dr.held.mix[id];
      dst.solutes[id] = (dst.solutes[id] || 0) + mv;
    });
    dr.held.vol -= m;
    dst.vol += m;
    added += m; drops++;
  }
  if (!drops) return { err: 'empty' };
  dr.drops = (dr.drops || 0) + drops;
  logIt('', `用<b>胶头滴管</b>向<b>${VESSELS[dst.kind].name}</b>中滴入 <b>${drops} 滴</b>液体（约 ${num(added, 2)} mL，悬空垂直滴下，管口不伸进容器）`);
  react(dst);
  return { drops, added: +added.toFixed(3), dstVol: +dst.vol.toFixed(2), held: +dr.held.vol.toFixed(2) };
}
function dropAll(dr, dst) {
  if (!dr || !dr.held) return { err: 'empty' };
  return drip(dr, dst, Math.ceil(dr.held.vol / DROP_V) + 1);
}

/* 过滤：漏斗垫上滤纸后，把源容器的液体透过纸抽到下方容器，不溶物留在纸上当滤渣 */
function doFilter(fn) {
  if (!fn || fn.kind !== 'funnel') return { err: 'not_funnel' };
  if (!fn.paper) return { err: 'no_paper' };
  const cx = fn.x + VESSELS.funnel.w / 2;
  const dst = C.items.filter(x => VESSELS[x.kind] && x.id !== fn.id
      && x.y > fn.y + 8 && Math.abs(x.x + VESSELS[x.kind].w / 2 - cx) < 76)
    .sort((a, b) => a.y - b.y)[0];
  if (!dst) return { err: 'no_dst' };
  const src = C.items.filter(x => VESSELS[x.kind] && x.id !== fn.id && x.id !== dst.id
      && x.vol > 0.5 && (Object.keys(x.precip || {}).length || Object.keys(x.solids || {}).length))
    .sort((a, b) => Math.hypot(a.x - fn.x, a.y - fn.y) - Math.hypot(b.x - fn.x, b.y - fn.y))[0];
  if (!src) return { err: 'no_src' };
  const cap = VESSELS[dst.kind].cap;
  const move = Math.min(src.vol, cap - dst.vol);
  if (move <= 0.5) return { err: 'dst_full' };
  const k = move / src.vol;
  Object.keys(src.solutes || {}).forEach(id => {
    const m = src.solutes[id] * k;
    src.solutes[id] -= m;
    dst.solutes[id] = (dst.solutes[id] || 0) + m;
    if (src.solutes[id] < 0.02) delete src.solutes[id];
  });
  src.vol -= move;
  dst.vol += move;
  if (!fn.residue) fn.residue = {};
  const got = [];
  Object.keys(src.precip || {}).forEach(id => {
    fn.residue[id] = (fn.residue[id] || 0) + src.precip[id];
    got.push((PROD[id] && PROD[id].n) || (SP[id] && SP[id].n) || id);
    delete src.precip[id];
  });
  Object.keys(src.solids || {}).forEach(id => {
    fn.residue[id] = (fn.residue[id] || 0) + src.solids[id];
    got.push((SP[id] && SP[id].n) || id);
    delete src.solids[id];
  });
  dst.filtered = true;
  return { src, dst, move, residue: got };
}

/* 导气：气体沿导管进入目标容器 */
function gasDeliver(to, g) {
  const nm = (SP[g] && SP[g].n) || g;
  /* 过量二氧化碳把碳酸钙沉淀转成可溶的碳酸氢钙：浑浊的石灰水又会变澄清 */
  if (g === 'co2' && (to.precip.caco3p || 0) > 0.05) {
    to.precip.caco3p = Math.max(0, (to.precip.caco3p || 0) - 0.2);
    if (to.precip.caco3p < 0.05) {
      delete to.precip.caco3p;
      if (!to.bicLogged) {
        to.bicLogged = true;
        logIt('color', '继续通入过量二氧化碳，白色沉淀逐渐溶解，浑浊的石灰水又变<b>澄清</b>了', 'CaCO₃ + CO₂ + H₂O → Ca(HCO₃)₂（可溶）');
      }
    } else if (!to.bicStart) {
      to.bicStart = true;
      logIt('', '继续通入二氧化碳，白色沉淀开始溶解');
    }
    return;
  }
  to.solutes[g] = (to.solutes[g] || 0) + 0.22;
  /* 排水法：倒扣在水里的集气瓶，气体把瓶里的水一点点顶出去 */
  if (to.kind === 'gasjar' && to.inverted) {
    const cap = VESSELS.gasjar.cap;
    to.vol = Math.max(0, to.vol - 34);
    to.gas = true; to.gasType = g;
    const fill = Math.round((1 - to.vol / cap) * 100);
    if (to.vol <= 2) {
      if (!to.fullLogged) {
        to.fullLogged = true;
        logIt('gas', `<b>集气瓶</b>里的水被全部排出，已收集满一瓶<b>${nm}</b>`, '排水法：气体不溶于水，把瓶里的水顶出去');
      }
    } else if (!to.gasLogged) {
      to.gasLogged = true;
      logIt('gas', `${nm}沿导管进入倒扣的<b>集气瓶</b>，瓶内水面下降（约 ${fill}%）`, '排水集气法');
    }
    react(to);
    return;
  }
  if (to.kind === 'gasjar') {
    if (to.solutes[g] >= 0.6 && to.gasType !== g) {
      to.gasType = g; to.gas = true;
      logIt('gas', `<b>集气瓶</b>里已收集满一瓶${nm}（向上排空气法：气体从瓶底把瓶里的空气顶出去）`);
    } else {
      logIt('gas', `${nm}经导管送到<b>集气瓶</b>底部，把瓶里的空气从瓶口排出去`);
    }
  } else {
    logIt('gas', `${nm}沿导管通入<b>${nameOf(to.kind)}</b>`);
  }
  react(to);
}

/* 溶液外观 */
function liquidStyleRaw(v) {
  const p = v.precip || {};
  if (p.cuoh2 && v.blackened && (v.solids.cuo || 0) > 0.2) return { fill: '#3a3f45', alpha: .92, note: '蓝色沉淀受热变黑（CuO）' };
  if (p.cuoh2) return { fill: '#4a9bd8', alpha: .9, note: '蓝色絮状沉淀' };
  if (p.feoh3) return { fill: '#a4542a', alpha: .9, note: '红褐色沉淀' };
  if (p.agcl) return { fill: '#f2f5f7', alpha: .92, note: '白色沉淀' };
  if (p.caco3p) {
    const k = Math.min(1, p.caco3p / 1.2);
    return {
      fill: '#eef2f5',
      alpha: (.36 + .5 * k).toFixed(2),
      note: k < .34 ? '开始变浑浊（出现少量白色沉淀）' : k < .72 ? '明显变浑浊（白色沉淀增多）' : '白色浑浊（悬浊液）'
    };
  }
  if (p.cu) return { fill: '#c8773f', alpha: .7, note: '析出红色固体' };
  if (p.s) {
    const k = Math.min(1, p.s / 0.8);
    return { fill: '#f0eaa0', alpha: (.18 + .62 * k).toFixed(2), note: '淡黄色浑浊（析出硫）' };
  }
  if ((v.solutes.fescn || 0) > 0.005) {
    const k = Math.min(1, (v.solutes.fescn || 0) / 12);
    const r = Math.round(150 + 55 * k), gg = Math.round(88 - 56 * k), b = Math.round(82 - 46 * k);
    return { fill: `rgb(${r},${gg},${b})`, alpha: (.22 + .72 * k).toFixed(2), note: '血红色溶液（Fe(SCN)₃）' };
  }

  /* 电解氯化铜溶液：蓝色随 Cu²⁺ 减少而变浅，接近无色 */
  if (v.vol > 0.5 && (v.ely || (v.solutes && v.solutes.cucl2))) {
    const k = Math.min(1, (v.solutes.cucl2 || 0) / Math.max(1, v.vol));
    if (v.ely) return { fill: '#2f86c8', alpha: (0.16 + 0.66 * k).toFixed(2),
      note: k < .2 ? '几乎无色的溶液（Cu²⁺ 已基本电解完）' : k < .7 ? '浅蓝色溶液（Cu²⁺ 正在减少）' : '蓝绿色溶液' };
    return { fill: '#2f86c8', alpha: .74, note: '蓝绿色溶液（CuCl₂）' };
  }
  const phv = phOf(v);
  const acid = has(v, 'hcl') || has(v, 'h2so4') || !!(phv && phv.kind === 'acid');
  const base = has(v, 'naoh') || has(v, 'caoh2') || !!(phv && phv.kind === 'base');
  if (has(v, 'litmus')) {
    if (acid) return { fill: '#d94a4a', alpha: .62, note: '紫色石蕊变红（酸性）' };
    if (base) return { fill: '#3f6fd8', alpha: .62, note: '紫色石蕊变蓝（碱性）' };
    return { fill: '#8a5fbe', alpha: .55, note: '紫色石蕊保持紫色（中性）' };
  }
  if (has(v, 'phenol') && base) return { fill: '#e069a8', alpha: .62, note: '无色酚酞变红（碱性）' };
  if (has(v, 'cuso4')) {
    if (has(v, 'fe')) return { fill: '#7fc0a0', alpha: .6, note: '蓝色变浅绿色（FeSO₄）' };
    return { fill: '#3f8fd0', alpha: .72, note: '蓝色溶液' };
  }
  if (has(v, 'fecl3')) return { fill: '#c08a3a', alpha: .68, note: '黄色溶液' };
  if (has(v, 'cuo') && (has(v, 'hcl') || has(v, 'h2so4'))) return { fill: '#3f9fd0', alpha: .66, note: '蓝绿色溶液' };
  /* 铁与稀盐酸：酸的量常常在生成 FeCl₂ 时被吃光，所以按"有铁 + 已生成 FeCl₂"判色，不只判 has(hcl) */
  if (has(v, 'fe') && (has(v, 'hcl') || (v.solutes.fecl2 || 0) > 0.01)) return { fill: '#a8d6bc', alpha: .55, note: '浅绿色溶液（FeCl₂）' };
  if ((v.solutes.fecl2 || 0) > 0.01) return { fill: '#a8d6bc', alpha: .55, note: '浅绿色溶液（FeCl₂）' };
  /* 过滤得到的滤液：不溶物都留在滤纸上，液体清澈 */
  if (v.filtered) return { fill: '#eaf7ff', alpha: .32, note: '无色澄清的滤液（不溶物留在滤纸上）' };
  return { fill: '#cfeafc', alpha: .5, note: '无色溶液' };
}

/* 浓度包装：只影响外观深浅与描述，不改变反应判定 */
function liquidStyle(v) {
  const st = liquidStyleRaw(v);
  const ck = v.conc || 1;
  if (st && st.note && st.note.indexOf('无色溶液') < 0) {
    st.alpha = Math.max(.18, Math.min(.96, st.alpha * (0.74 + 0.26 * ck)));
  }
  if (st && ck !== 1) st.note += ' · ' + ck.toFixed(1) + ' mol/L';
  return st;
}

/* ===================== 酸碱度 ===================== */
/* 强酸给的 H⁺ 数、强碱给的 OH⁻ 数（中学口径：硫酸按二元强酸算） */
const ACID_H = { hcl: 1, h2so4: 2 };
const BASE_OH = { naoh: 1, caoh2: 2 };

/* 计算溶液的 pH：强酸强碱按浓度算，弱碱盐（碳酸钠）、强酸弱碱盐（氯化铁/硫酸铜）给水解近似值 */
function phOf(v) {
  if (!v || v.vol < 0.5) return null;
  const s = v.solutes || {};
  const c = Math.max(0.01, v.conc || 1);
  const ratio = k => (s[k] || 0) / Math.max(1, v.vol);
  let acid = 0, base = 0;
  const enough = k => (s[k] || 0) >= 0.02 || ratio(k) > 0.002;   /* 滴定到终点时过量的半滴（0.02 mL）也要显出来 */
  Object.keys(ACID_H).forEach(k => { if (enough(k)) acid += ACID_H[k] * ratio(k) * c; });
  Object.keys(BASE_OH).forEach(k => { if (enough(k)) base += BASE_OH[k] * ratio(k) * c; });
  if (acid > 0) {
    const ph = -Math.log10(Math.max(1e-7, acid));
    return { ph: Math.max(0.2, Math.min(13.8, ph)), kind: 'acid', why: '强酸溶液' };
  }
  if (base > 0) {
    const ph = 14 + Math.log10(Math.max(1e-7, base));
    return { ph: Math.max(0.2, Math.min(13.8, ph)), kind: 'base', why: '强碱溶液' };
  }
  if (ratio('na2co3') > 0.002) return { ph: Math.min(11.8, 10.6 + Math.log10(c) ), kind: 'base', why: '碳酸钠水解显碱性' };
  if (ratio('fecl3') > 0.002 || ratio('cuso4') > 0.002) return { ph: Math.max(2.4, 4.2 - Math.log10(c) * 0.4), kind: 'acid', why: '强酸弱碱盐轻度水解显酸性' };
  if (ratio('nahco3') > 0.002) return { ph: 8.3, kind: 'base', why: '碳酸氢钠溶液显弱碱性' };
  /* 二氧化碳溶于水生成碳酸：CO₂ + H₂O → H₂CO₃，溶液显弱酸性（石蕊变红） */
  if ((s.co2 || 0) >= 0.15) return { ph: 5.1, kind: 'acid', why: '二氧化碳溶于水生成碳酸（H₂CO₃），溶液显酸性' };
  return { ph: 7, kind: 'neutral', why: '接近中性' };
}

/* pH 试纸的比色：返回色卡颜色与颜色名 */
function phColor(ph) {
  const p = Math.round(ph);
  if (p <= 1) return { c: '#cf1b1b', n: '深红' };
  if (p === 2) return { c: '#e2452a', n: '红' };
  if (p === 3) return { c: '#ec6a24', n: '橙红' };
  if (p === 4) return { c: '#f2911f', n: '橙' };
  if (p === 5) return { c: '#f0c020', n: '橙黄' };
  if (p === 6) return { c: '#e3db28', n: '黄' };
  if (p === 7) return { c: '#57b84a', n: '绿' };
  if (p === 8) return { c: '#3aa88a', n: '蓝绿' };
  if (p === 9) return { c: '#2f86c8', n: '蓝' };
  if (p === 10) return { c: '#2f5fc0', n: '深蓝' };
  if (p === 11) return { c: '#4040b0', n: '蓝紫' };
  if (p === 12) return { c: '#5a2f9e', n: '紫' };
  return { c: '#3d1a70', n: '深紫' };
}

/* 试纸读数：整数 pH（试纸只能读到整位，pH 计才到 0.1） */
function phPaper(v) {
  const r = phOf(v);
  if (!r) return null;
  const ph = Math.round(r.ph);
  const col = phColor(ph);
  return { ph, fill: col.c, name: col.n, kind: r.kind, why: r.why, exact: +r.ph.toFixed(2) };
}

/* ===================== 分液漏斗：萃取与分液 ===================== */
/* 各液体的密度（g/cm³）：密度大的在下层，分液时先从下端旋塞放出 */
const LAYER_DENS = { ccl4: 1.59, iwater: 1.0, h2o: 1.0, benzene: 0.88, etoh: 0.79 };
const EXTRACT_AGENTS = { ccl4: 1, benzene: 1 };

function pushLayer(v, id, vol) {
  if (!v.layers) v.layers = [];
  const ex = v.layers.find(l => l.id === id);
  if (ex) ex.vol += vol;
  else v.layers.push({ id, vol, tint: id === 'iwater' ? '#d9b06a' : null });
  v.layers.sort((a, b) => (LAYER_DENS[b.id] || 1) - (LAYER_DENS[a.id] || 1));
  if (id === 'iwater') v.i2 = (v.i2 || 0) + vol * 0.02;   /* 碘水里的碘，约 0.02 g/mL */
  v.settled = false;
}
function layerSummary(v) {
  return (v.layers || []).map(l => ({ id: l.id, name: (SP[l.id] && SP[l.id].n) || l.id, vol: +l.vol.toFixed(1), tint: l.tint || null }));
}

/* 振荡萃取：有机溶剂把碘从水层"抢"走（碘在 CCl₄ 中溶解度远大于水） */
function shakeExtract(v) {
  if (v.kind !== 'fsep') return { err: 'not_fsep' };
  const ls = v.layers || [];
  if (ls.length < 2) return { err: 'need_two' };
  if (!v.stoppered) return { err: 'no_stopper' };
  const water = ls.find(l => l.id === 'iwater');
  const org = ls.find(l => EXTRACT_AGENTS[l.id]);
  if (!water || !org) return { err: 'need_pair' };
  if (!(v.i2 > 0.001)) return { err: 'no_iodine' };
  const moved = v.i2;
  v.i2 = 0;
  org.tint = org.id === 'benzene' ? '#7c3fa8' : '#8e4bb5';
  water.tint = '#dceffb';
  v.settled = false;
  v.shaken = (v.shaken || 0) + 1;
  return { ok: true, moved: +moved.toFixed(2), agent: org.id, upper: org.id === 'benzene' };
}
/* 静置分层：不振荡、不静置就放液，两层会混在一起 */
function settleLayers(v) {
  const ls = v.layers || [];
  if (ls.length < 2) return { err: 'need_two' };
  v.settled = true;
  return { ok: true, layers: layerSummary(v) };
}
/* 放出下层液体（从下端旋塞） */
function drawLower(v, dst) {
  const ls = v.layers || [];
  if (ls.length < 2) return { err: 'need_two' };
  if (!v.settled) return { err: 'not_settled' };
  if (!dst || !VESSELS[dst.kind]) return { err: 'no_dst' };
  const DG = VESSELS[dst.kind];
  const low = ls[0];
  const room = DG.cap - (dst.vol || 0);
  if (room < 0.5) return { err: 'dst_full' };
  const m = Math.min(low.vol, room);
  low.vol -= m;
  v.vol -= m;
  v.solutes[low.id] = Math.max(0, (v.solutes[low.id] || 0) - m);
  if (v.solutes[low.id] < 0.02) delete v.solutes[low.id];
  dst.vol = (dst.vol || 0) + m;
  dst.solutes[low.id] = (dst.solutes[low.id] || 0) + m;
  if (low.id === 'iwater') { dst.solutes.iwater = (dst.solutes.iwater || 0) + 0; }
  if (low.vol < 0.3) ls.shift();
  return { ok: true, moved: +m.toFixed(1), id: low.id };
}
/* 倒出上层液体（从漏斗上口） */
function pourUpper(v, dst) {
  const ls = v.layers || [];
  if (ls.length < 1) return { err: 'need_two' };
  if (!v.settled) return { err: 'not_settled' };
  if (!dst || !VESSELS[dst.kind]) return { err: 'no_dst' };
  const DG = VESSELS[dst.kind];
  const up = ls[ls.length - 1];
  const room = DG.cap - (dst.vol || 0);
  if (room < 0.5) return { err: 'dst_full' };
  const m = Math.min(up.vol, room);
  up.vol -= m;
  v.vol -= m;
  v.solutes[up.id] = Math.max(0, (v.solutes[up.id] || 0) - m);
  if (v.solutes[up.id] < 0.02) delete v.solutes[up.id];
  dst.vol = (dst.vol || 0) + m;
  dst.solutes[up.id] = (dst.solutes[up.id] || 0) + m;
  if (up.vol < 0.3) ls.pop();
  return { ok: true, moved: +m.toFixed(1), id: up.id };
}

/* ===================== 滴定管：中和滴定 ===================== */
const TIT_DROP = 0.04;   /* 一滴 ≈ 0.04 mL */

/* 装标准液：先关旋塞，再把溶液灌到 0 刻度（滴定管刻度 0 在最上，读数从上往下增大） */
function buretteFill(v, id) {
  if (v.kind !== 'burette') return { err: 'not_burette' };
  if (v.cocked) return { err: 'cock_open' };
  const sp = SP[id];
  if (!sp || sp.s || sp.gas || sp.ind) return { err: 'bad_agent' };
  v.vol = VESSELS.burette.cap;
  v.solutes = {}; v.solutes[id] = v.vol;
  v.read0 = 0; v.used = 0; v.titErr = null;
  return { ok: true, id, cap: v.vol };
}
/* 滴定管读数：刻度 0 在顶端，液面越往下读数越大；读数 = 50 − 管内剩余 */
function buretteRead(v) {
  const cap = VESSELS.burette.cap;
  return Math.max(0, Math.min(cap, cap - (v.vol || 0)));
}
/* 放液：mL 直接放（快放/慢放），drops 按滴放（一滴 0.04 mL，半滴 0.02） */
function buretteDrop(v, dst, amount, isDrops) {
  if (v.kind !== 'burette') return { err: 'not_burette' };
  if (!v.cocked) return { err: 'cock_closed' };
  if (!dst || !VESSELS[dst.kind]) return { err: 'no_dst' };
  const id = Object.keys(v.solutes).find(k => v.solutes[k] > 0.005);
  if (!id) return { err: 'empty' };
  if (dst.kind === 'burette') return { err: 'no_dst' };
  const DG = VESSELS[dst.kind];
  const room = DG.cap - (dst.vol || 0);
  if (room < 0.05) return { err: 'dst_full' };
  const want = Math.min(isDrops ? amount * TIT_DROP : amount, v.vol, room);
  if (want <= 0.005) return { err: 'empty' };
  v.vol -= want; v.solutes[id] -= want;
  if (v.solutes[id] < 0.005) delete v.solutes[id];
  dst.vol += want;
  dst.solutes[id] = (dst.solutes[id] || 0) + want;
  v.used = (v.used || 0) + want;
  react(dst);
  /* 中和反应要"随滴随反应"：RULES 里的中和只烧一次，这里按化学计量比逐步消耗，直到某一方过量 */
  const need = { h2so4: 2 };
  const acidK = ['hcl', 'h2so4'].find(k => (dst.solutes[k] || 0) > 0.001);
  const baseK = ['naoh', 'caoh2'].find(k => (dst.solutes[k] || 0) > 0.001);
  if (acidK && baseK) {
    const ca = dst.solutes[acidK], cb = dst.solutes[baseK], k = need[acidK] || 1;
    const nb = Math.min(cb, ca * k);
    dst.solutes[baseK] = cb - nb;
    dst.solutes[acidK] = ca - nb / k;
    if (dst.solutes[baseK] < 0.02) delete dst.solutes[baseK];
    if (dst.solutes[acidK] < 0.02) delete dst.solutes[acidK];
    dst.temp = Math.min(99, (dst.temp || 22) + 0.4);
    if (!dst.neutLogged) {
      dst.neutLogged = true;
      logIt('hot', `滴入的标准液与待测液发生<b>中和反应</b>：${SP[acidK].f} + ${SP[baseK].f} → 盐 + H₂O，溶液中 H⁺ 与 OH⁻ 不断结合成水`,
        acidK === 'hcl' ? 'HCl + NaOH → NaCl + H₂O' : 'H₂SO₄ + 2NaOH → Na₂SO₄ + 2H₂O');
    }
  }
  return { ok: true, id, added: +want.toFixed(3), used: +v.used.toFixed(2), read: +buretteRead(v).toFixed(2) };
}

/* ===================== 容量瓶：配制一定物质的量浓度的溶液 ===================== */
/* 溶质的量用"1 mol/L 储备液的毫升数"表示，即 mmol；c = n(mmol) / V(mL) */
function flaskConc(v) {
  const n = Object.keys(v.solutes || {}).reduce((a, k) => {
    const sp = SP[k];
    if (k === 'h2o' || (sp && sp.ind)) return a;   /* 水与指示剂不计入溶质的量 */
    return a + (v.solutes[k] || 0);
  }, 0);
  const vol = v.vol || 0;
  return { n: +n.toFixed(2), vol: +vol.toFixed(2), c: vol > 1 ? +(n / vol).toFixed(4) : 0 };
}
/* 加蒸馏水：mode = approx（加到接近刻度）| drip（一滴一滴，0.05 mL）| exact（正好到刻度） */
function flaskFill(v, mode) {
  if (v.kind !== 'cflask') return { err: 'not_cflask' };
  const cap = VESSELS.cflask.cap;
  if (mode === 'exact') {
    const add = Math.max(0, cap - (v.vol || 0));
    v.vol = cap; v.over = false; v.eye = 'level';
    v.solutes.h2o = (v.solutes.h2o || 0) + add;
  } else if (mode === 'drip') {
    const room = cap * 1.06 - v.vol;
    if (room < 0.02) return { err: 'over' };
    v.vol += 0.05;
    v.solutes.h2o = (v.solutes.h2o || 0) + 0.05;
    if (v.vol > cap + 0.15) v.over = true;
  } else {
    if (v.vol >= cap - 1) return { err: 'near' };
    const add = Math.min(cap - 8 - v.vol, 40);
    v.vol += add; v.solutes.h2o = (v.solutes.h2o || 0) + add;
    v.over = false;
  }
  return { ok: true, vol: +v.vol.toFixed(2), over: !!v.over };
}
/* 定容时的视线误差：仰视看成正好 → 实际加水偏多；俯视 → 偏少 */
function flaskEye(v, eye) {
  if (v.kind !== 'cflask') return { err: 'not_cflask' };
  const cap = VESSELS.cflask.cap;
  const target = eye === 'up' ? cap * 1.02 : eye === 'down' ? cap * 0.98 : cap;
  const add = target - v.vol;
  v.vol = target;
  v.solutes.h2o = (v.solutes.h2o || 0) + Math.max(0, add);
  v.eye = eye; v.over = eye === 'up';
  return { ok: true, vol: +v.vol.toFixed(2), ...flaskConc(v) };
}
function flaskShake(v) {
  if (v.kind !== 'cflask') return { err: 'not_cflask' };
  if (v.vol < VESSELS.cflask.cap * 0.9) return { err: 'not_full' };
  v.mixed = true; v.shakeT = 14;
  return { ok: true, c: flaskConc(v).c };
}
/* ===================== 移液管：准确移取一定体积 ===================== */
function pipFill(p, src, ml) {
  if (!p || p.kind !== 'pipette') return { err: 'not_pipette' };
  if (!src || !VESSELS[src.kind]) return { err: 'no_src' };
  const take = ml || 25;
  if ((src.vol || 0) < take + 0.5) return { err: 'src_short' };
  const frac = take / src.vol;
  const cut = {};
  Object.keys(src.solutes || {}).forEach(k => {
    const amt = (src.solutes[k] || 0) * frac;
    src.solutes[k] = Math.max(0, (src.solutes[k] || 0) - amt);
    if (src.solutes[k] < 0.005) delete src.solutes[k];
    if (amt > 0.005) cut[k] = amt;
  });
  src.vol = Math.max(0, src.vol - take);
  p.pip = { src: src.id, vol: take, solutes: cut, conc: src.conc || 1 };
  return { ok: true, take, from: src.kind, solutes: cut };
}
function pipDeliver(p, dst) {
  if (!p || p.kind !== 'pipette') return { err: 'not_pipette' };
  if (!p.pip || !p.pip.vol) return { err: 'empty' };
  if (!dst || !VESSELS[dst.kind]) return { err: 'no_dst' };
  const DG = VESSELS[dst.kind];
  if ((dst.vol || 0) + p.pip.vol > DG.cap + 2) return { err: 'dst_full' };
  dst.vol = (dst.vol || 0) + p.pip.vol;
  Object.keys(p.pip.solutes).forEach(k => {
    dst.solutes[k] = (dst.solutes[k] || 0) + p.pip.solutes[k];
  });
  if (dst.conc === undefined) dst.conc = p.pip.conc || 1;
  const moved = p.pip.vol;
  p.pip = null; p.delivered = (p.delivered || 0) + moved;
  if (dst.kind === 'cflask') p.intoFlask = true;
  return { ok: true, moved, ...(dst.kind === 'cflask' ? flaskConc(dst) : {}) };
}

/* ===================== 离子检验：结论汇总 ===================== */
/* 按容器里的实际现象判定已检出哪些离子（不靠日志，可重复计算，供属性卡与模板判分） */
const ION_NAME = { cl: 'Cl⁻', so4: 'SO₄²⁻', co3: 'CO₃²⁻' };
function ionReport(v) {
  const out = [];
  if (!v || !v.precip) return { ions: [], fake: [], any: false };
  if ((v.precip.agcl || 0) > 0.05) out.push({ key: 'cl', ion: ION_NAME.cl,
    ev: '加稀硝酸酸化后再加 AgNO₃，生成白色沉淀且不溶解', eq: 'AgNO₃ + NaCl → AgCl↓ + NaNO₃' });
  if ((v.precip.baso4 || 0) > 0.05) out.push({ key: 'so4', ion: ION_NAME.so4,
    ev: '加稀盐酸酸化后再加 BaCl₂，生成白色沉淀且不溶解', eq: 'BaCl₂ + Na₂SO₄ → BaSO₄↓ + 2NaCl' });
  if (v.co3ok) out.push({ key: 'co3', ion: ION_NAME.co3,
    ev: '加稀盐酸产生气泡，气体使澄清石灰水变浑浊', eq: 'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑' });
  /* 只留下"假象"提示：白色沉淀是碳酸盐、遇硝酸溶解，不能当成 Cl⁻/SO₄²⁻ */
  const fake = [];
  if ((v.precip.ag2co3 || 0) > 0.05) fake.push('Ag₂CO₃（白色，溶于稀硝酸并冒气泡，不是 Cl⁻ 的证据）');
  if ((v.precip.baco3 || 0) > 0.05) fake.push('BaCO₃（白色，溶于稀硝酸并冒气泡，不是 SO₄²⁻ 的证据）');
  return { ions: out, fake, any: out.length > 0 };
}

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
    logIt('hot', '<b>接通直流电源</b>后，溶液中的离子发生<b>定向移动</b>：Cu²⁺、Cl⁻ 分别移向阴极和阳极，两极上发生氧化还原反应',
      'CuCl₂ —通电→ Cu + Cl₂↑');
    logIt('precip', '<b>阴极（接 −）</b>：Cu²⁺ + 2e⁻ → Cu，<b>红色固体铜</b>逐渐附着在电极上', 'Cu²⁺ + 2e⁻ → Cu');
    logIt('gas', '<b>阳极（接 ＋）</b>：2Cl⁻ − 2e⁻ → Cl₂↑，电极附近不断冒出<b>黄绿色气泡</b>，有刺激性气味', '2Cl⁻ − 2e⁻ → Cl₂↑');
  }
  logIt('', `继续电解 ${s} s：已生成 Cl₂ ${num(v.ely.cl2, 1)} 份、析出 Cu ${num(v.ely.cu, 1)} 份，溶液蓝色逐渐变浅`);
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
    logIt('hot', '<b>原电池</b>没有外接电源，靠 <b>Zn 与 Cu 的活泼性差异</b>自发产生电流：电子从锌片经导线流向铜片',
      'Zn − 2e⁻ → Zn²⁺（负极，氧化）');
    logIt('', '<b>负极（锌片）</b>：Zn − 2e⁻ → Zn²⁺，锌片不断溶解变薄，ZnSO₄ 浓度升高', 'Zn − 2e⁻ → Zn²⁺');
    logIt('precip', '<b>正极（铜片）</b>：Cu²⁺ + 2e⁻ → Cu，铜片表面析出红色铜、逐渐变厚，蓝色变浅', 'Cu²⁺ + 2e⁻ → Cu');
    logIt('', '<b>盐桥</b>：K⁺ 移向铜半电池、Cl⁻ 移向锌半电池，中和两侧积累的电荷，使电流持续', '总反应：Zn + Cu²⁺ → Zn²⁺ + Cu');
  }
  logIt('', `继续放电 ${ss} s：电动势 ${c.e} V、电流约 ${c.i} mA，已溶解 Zn ${num(c.zn, 1)} 份、析出 Cu ${num(c.cu, 1)} 份`);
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
    logIt('hot', '<b>接通直流电源</b>：水是<b>弱电解质</b>，通电后两腿的电极上分别冒出气泡，气体在尖嘴下方逐渐聚集、把液面往下压',
      '2H₂O —通电→ 2H₂↑ + O₂↑');
    logIt('gas', '<b>阴极（接 −）</b>：2H₂O + 2e⁻ → H₂↑ + 2OH⁻，气体体积<b>多</b>的一腿是氢气', '2H₂O + 2e⁻ → H₂↑ + 2OH⁻');
    logIt('gas', '<b>阳极（接 ＋）</b>：2H₂O − 4e⁻ → O₂↑ + 4H⁺，气体体积<b>少</b>的一腿是氧气', '2H₂O − 4e⁻ → O₂↑ + 4H⁺');
  }
  logIt('', `继续通电 ${s} s：已收集 H₂ ${num(w.h2, 1)} 份、O₂ ${num(w.o2, 1)} 份，体积比 ${w.o2 > 0.2 ? '≈ ' + (w.h2 / w.o2).toFixed(2) + ' : 1' : '待积累'}`);
  if (!w.concluded && w.h2 >= 2 && w.o2 >= 1) {
    w.concluded = true;
    logIt('hot', `<b>V(H₂) : V(O₂) = ${(w.h2 / w.o2).toFixed(2)} : 1 ≈ 2 : 1</b>——由阿伏加德罗定律可知，水中氢、氧原子的个数比为 2 : 1。这证明<b>水是由氢元素和氧元素组成的化合物</b>，化学式为 <b>H₂O</b>`,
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
    logIt('hot', '把燃着的木条靠近阴极尖嘴，打开旋塞放出气体：气体<b>安静地燃烧、发出淡蓝色火焰</b>（若混有空气会发出<b>尖锐爆鸣声</b>）——证明这腿收的是<b>氢气</b>',
      '2H₂ + O₂ —点燃→ 2H₂O');
    toast('淡蓝色火焰 → 氢气');
  } else {
    w.o2 = Math.max(0, w.o2 - amt);
    logIt('hot', '把<b>带火星的木条</b>伸到阳极尖嘴处，打开旋塞：木条<b>重新剧烈燃烧</b>——<b>氧气支持燃烧</b>，这腿收的是<b>氧气</b>',
      'O₂ 使带火星的木条复燃');
    toast('木条复燃 → 氧气');
  }
  v.gasTested = v.gasTested || {};
  v.gasTested[isH2 ? 'h2' : 'o2'] = true;
  return { ok: true, kind: isH2 ? 'h2' : 'o2', used: +amt.toFixed(2) };
}

export { C, DROP_V, addItem, addReagent, amount, balanceReading, benchMass, buretteDrop, buretteFill, buretteRead, dissolve, doFilter, drawLower, drip, dropAll, electrodesOf, electrolyze, electrolyzeStop, flaskConc, flaskEye, flaskFill, flaskShake, galvanicEmf, galvanicSetup, galvanicStop, galvanize, gasDeliver, has, igniteAir, ionReport,
  layerSummary, liquidStyle, liquidStyleRaw, newVessel, omegaOf, satInfo, phColor, phOf, phPaper, pipDeliver, pipFill, plateIn, platesOf, pourUpper, powerOn, react, settleLayers, shakeExtract, stir, suck, waterEly, waterElyStop, waterGasTest };
