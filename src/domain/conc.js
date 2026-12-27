/* domain/conc.js — 溶液浓度与饱和度（纯计算，v5.94 从 chem/engine.js 抽出）
   为什么单独立一层：engine（业务）、view（渲染）、massfrac（资料面板计算）、
   catalog（实验判分）都要用「质量分数 ω」和「饱和度」，原来都从 engine 里取，
   于是 exp/ui 层被迫依赖 chem 业务层。抽到 domain 后只剩纯函数 + 常量，谁都能用，
   也不会再形成回边。engine 仍原样 re-export 这两个函数，老调用点不用改。 */
import { SP } from './chemdata.js';
import { suAt } from './solub.js';

/* 可溶固体（食盐等）遇水就溶解，固体质量转成溶质；超过溶解度的部分留在底部（饱和溶液） */
const SOLUB = { nacl: 0.36 };   /* 常温下 NaCl 溶解度约 36 g / 100 mL 水 */
/* 溶解度随温度变化明显的溶质（KNO₃）按溶解度曲线算，单位换算成 g / mL 水 */
const SOLUB_T = { kno3: 1 };

/* 单位统一成 g / mL 水：没给温度就是常温 22 ℃ */
function solubOf(k, temp) {
  if (SOLUB_T[k]) return suAt(k, temp == null ? 22 : temp) / 100;
  return SOLUB[k] || 0.5;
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

export { SOLUB, solubOf, omegaOf, satInfo };
