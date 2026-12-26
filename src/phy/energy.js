/* phy/energy.js — 电功率 / 电能 / 焦耳热（通电累积，断电散热） */
import { BULB_C_F, BULB_K_F, P, bulbR, isBulbType } from './core.js';

/* 集总参数教学模型：导体热容 C、散热系数 k
   纯电阻元件发热量 Q = I²Rt，温升由 Q 与散热共同决定 */
const C_HEAT = 0.8;   // J/K，小灯泡/电阻的等效热容（教学取值，让瓦级元件也能看出温升）
const K_COOL = 0.06;  // 1/s，自然散热系数

const EN = { t: 0, items: {}, totalW: 0, totalJ: 0, batJ: 0 };

/* 各纯电阻元件的等效阻值（用于 I²Rt） */
function resistOf(p) {
  if (isBulbType(p.type)) return p.props.burned ? 1e9 : bulbR(p);
  if (p.type === 'resistor') return Math.max(0.01, p.props.r);
  if (p.type === 'rheostat') return Math.max(0.01, p.props.rmax * p.props.ratio);
  if (p.type === 'electromagnet') return 7;
  if (p.type === 'motor') return Math.max(1, p.props.r || 8);
  if (p.type === 'acsource') return Math.max(0, p.props.r || 0);
  return 0;
}

function energyReset() {
  EN.t = 0; EN.items = {}; EN.totalW = 0; EN.totalJ = 0; EN.batJ = 0;
  P.parts.forEach(p => { p.props.heatT = 0; });
}

function energyOf(id) { return EN.items[id] || { W: 0, Q: 0, T: 0 }; }

/* 推进 dt 秒。断电时只散热，不累积 */
function energyStep(dt) {
  if (!(dt > 0)) return;
  const r = P.res;
  const live = !!(r && r.ok && r.active);
  if (!live) {
    P.parts.forEach(p => {
      const t = p.props.heatT || 0;
      if (t > 0) p.props.heatT = Math.max(0, t * (1 - K_COOL * dt));
    });
    EN.totalW = 0;
    return;
  }
  EN.t += dt;
  EN.totalW = Math.abs((r.battU || 0) * (r.battI || 0));
  EN.totalJ += EN.totalW * dt;
  P.parts.forEach(p => {
    const br = r.branch[p.id];
    const it = EN.items[p.id] || (EN.items[p.id] = { W: 0, Q: 0, T: 0 });
    const R = resistOf(p);
    /* 钨丝灯泡的灯丝热容小、散热快，用它自己的一组参数 */
    const cf = p.type === 'bulbt' ? BULB_C_F : C_HEAT;
    const kf = p.type === 'bulbt' ? BULB_K_F : K_COOL;
    if (br && Math.abs(br.I) > 1e-6 && R > 0) {
      it.W += br.P * dt;
      it.Q += br.I * br.I * R * dt;
      const heat = (p.props.heatT || 0);
      p.props.heatT = Math.max(0, heat + (br.I * br.I * R) / cf * dt - heat * kf * dt);
      it.T = p.props.heatT;
    } else {
      const heat = p.props.heatT || 0;
      if (heat > 0) p.props.heatT = Math.max(0, heat * (1 - kf * dt));
      it.T = p.props.heatT;
    }
  });
}

/* 格式化电量 / 热量 */
function fmtE(x) {
  if (x < 1e-9) return '0 J';
  if (x < 1000) return x.toFixed(1) + ' J';
  return (x / 1000).toFixed(2) + ' kJ';
}

export { C_HEAT, EN, K_COOL, energyOf, energyReset, energyStep, fmtE, resistOf };
