/* chem/iontest.js — 离子检验结论汇总（v5.120 从 chem/engine.js 拆出）
   按容器里的实际现象判定已检出哪些离子（不靠日志，可重复计算，供属性卡与模板判分） */

import { C } from './engine.js';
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
export { ionReport };