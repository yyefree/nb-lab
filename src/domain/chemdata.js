/* domain/chemdata.js — 化学知识底表：物质库 SP、生成物 PROD、反应规则 RULES（v5.94 从 chem/data.js 迁来）
   这些是「学科知识」而不是「界面逻辑」，放 domain 层后 chem 与 ui 都能依赖它，
   而 domain 自己不必反向依赖 chem（audit613 的 domain→chem 越界就此消掉）。 */
/* ===================== 化学：数据 ===================== */
const SP = {
  // 液体药品
  hcl:      { n: '稀盐酸',       f: 'HCl',      c: null,      g: '液体' },
  h2so4:    { n: '稀硫酸',       f: 'H₂SO₄',    c: null,      g: '液体' },
  naoh:     { n: '氢氧化钠溶液', f: 'NaOH',     c: null,      g: '液体' },
  caoh2:    { n: '澄清石灰水',   f: 'Ca(OH)₂',  c: null,      g: '液体' },
  cuso4:    { n: '硫酸铜溶液',   f: 'CuSO₄',    c: '#3f8fd0', g: '液体' },
  fecl3:    { n: '氯化铁溶液',   f: 'FeCl₃',    c: '#b98b3e', g: '液体' },
  /* 氯化亚铁溶液：铁与稀盐酸/稀硫酸置换生成，Fe²⁺ 呈浅绿色（与 Fe³⁺ 的黄色区分开） */
  fecl2:    { n: '氯化亚铁溶液', f: 'FeCl₂',    c: '#7ab596', hidden: 1, g: '液体' },
  na2co3:   { n: '碳酸钠溶液',   f: 'Na₂CO₃',   c: null,      g: '液体' },
  agno3:    { n: '硝酸银溶液',   f: 'AgNO₃',    c: null,      g: '液体' },
  h2o2:     { n: '过氧化氢溶液', f: 'H₂O₂',     c: null,      g: '液体' },
  h2o:      { n: '蒸馏水',       f: 'H₂O',      c: null,      g: '液体' },
  etoh:     { n: '酒精（乙醇）', f: 'C₂H₅OH',  c: '#dfeaf7', bp: 78, g: '液体' },
  /* 碘水：碘溶于水形成的棕黄色溶液，碘含量少、颜色浅；用四氯化碳萃取后水层褪色 */
  iwater:   { n: '碘水（I₂ 溶液）', f: 'I₂ + H₂O', c: '#d9b06a', g: '液体' },
  /* 四氯化碳：不溶于水、密度比水大（1.59 g/cm³），碘在其中的溶解度远大于在水里 */
  ccl4:     { n: '四氯化碳', f: 'CCl₄', c: '#eae4f4', dens: 1.59, g: '液体' },
  /* 苯：不溶于水、密度比水小（0.88 g/cm³），萃取后有机层浮在上层 */
  benzene:  { n: '苯', f: 'C₆H₆', c: '#eef1e6', dens: 0.88, g: '液体' },
  litmus:   { n: '紫色石蕊试液', f: '石蕊',     c: '#8a5fbe', ind: 1, g: '指示剂' },
  phenol:   { n: '无色酚酞试液', f: '酚酞',     c: '#eef4fa', ind: 1, g: '指示剂' },
  kscn:     { n: '硫氰化钾溶液', f: 'KSCN',     c: null,      g: '液体' },
  na2s2o3:  { n: '硫代硫酸钠溶液', f: 'Na₂S₂O₃', c: null,     g: '液体' },
  fescn:    { n: '硫氰化铁',     f: 'Fe(SCN)₃', c: '#c0272d', hidden: 1, g: '液体' },
  /* —— 离子检验用试剂 —— */
  naclaq:   { n: '氯化钠溶液',   f: 'NaCl',     c: null,      g: '液体' },
  na2so4:   { n: '硫酸钠溶液',   f: 'Na₂SO₄',   c: null,      g: '液体' },
  bacl2:    { n: '氯化钡溶液',   f: 'BaCl₂',    c: null,      g: '液体' },
  hno3:     { n: '稀硝酸',       f: 'HNO₃',     c: null,      g: '液体' },
  /* 氯化铜溶液：蓝绿色，电解时阴极析出红色铜、阳极放出黄绿色氯气，蓝色逐渐变浅 */
  cucl2:    { n: '氯化铜溶液',   f: 'CuCl₂',    c: '#2f86c8', g: '液体' },
  /* 硫酸锌溶液：无色，构成锌半电池（Zn 片插在其中，放电时 Zn²⁺ 浓度升高） */
  znso4:    { n: '硫酸锌溶液',   f: 'ZnSO₄',    c: null,      g: '液体' },
  /* 饱和氯化钾溶液：盐桥里的电解质，K⁺ 移向正极区、Cl⁻ 移向负极区，中和两侧电荷 */
  kclaq:    { n: '饱和氯化钾溶液', f: 'KCl',    c: null,      g: '液体' },
  // 固体药品
  zn:       { n: '锌粒',         f: 'Zn',       c: '#c3ccd6', s: 1, g: '固体' },
  fe:       { n: '铁钉',         f: 'Fe',       c: '#8c96a1', s: 1, g: '固体' },
  fe2o3:    { n: '铁锈',         f: 'Fe₂O₃·xH₂O', c: '#a4532a', s: 0, g: '固体' },
  caco3:    { n: '大理石',       f: 'CaCO₃',    c: '#f2f4f6', s: 1, g: '固体' },
  cuo:      { n: '氧化铜',       f: 'CuO',      c: '#2f3338', s: 1, g: '固体' },
  mno2:     { n: '二氧化锰',     f: 'MnO₂',     c: '#3b3f45', s: 1, g: '固体' },
  cu:       { n: '铜片',         f: 'Cu',       c: '#c8773f', s: 1, g: '固体' },
  kmno4:    { n: '高锰酸钾',     f: 'KMnO₄',    c: '#6b2a6b', s: 1, g: '固体' },
  nahco3:   { n: '碳酸氢钠',     f: 'NaHCO₃',   c: '#f4f7fa', s: 1, g: '固体' },
nh4cl:    { n: '氯化铵',       f: 'NH₄Cl',    c: '#f2f6fa', s: 1, g: '固体' },
  /* 硝酸钾：溶解度随温度升高急剧变大（13.3 → 246 g/100g水），降温就大量析出针状晶体 */
  kno3:     { n: '硝酸钾',       f: 'KNO₃',     c: '#f4f8fb', s: 1, sol: 1, g: '固体' },
  mg:       { n: '镁条',         f: 'Mg',       c: '#cfd8e0', s: 1, g: '固体' },
  carbon:   { n: '木炭',         f: 'C',        c: '#24262b', s: 1, g: '固体' },
  sulfur:   { n: '硫粉',         f: 'S',        c: '#e9e07a', s: 1, g: '固体' },
  nacl:     { n: '氯化钠（食盐）', f: 'NaCl',   c: '#f6f9fc', s: 1, sol: 1, g: '固体' },
  sand:     { n: '河沙（不溶性杂质）', f: 'SiO₂', c: '#cbb894', s: 1, g: '固体' },
  /* 沸石（碎瓷片）：本身不反应，加热时提供气泡核，防止液体暴沸 */
  chips:    { n: '沸石（碎瓷片）', f: '防暴沸', c: '#c9d3dd', s: 1, g: '固体' },
  /* 红磷：暗红色粉末，着火点约 240 ℃，燃烧生成大量白烟（P₂O₅ 固体小颗粒） */
  redp:     { n: '红磷',         f: 'P',        c: '#b5462f', s: 1, g: '固体' },
  /* 白磷：蜡状淡黄色固体，着火点只有约 40 ℃，在空气里容易自燃，必须保存在冷水中 */
  whitep:   { n: '白磷',         f: 'P',        c: '#e6dcb0', s: 1, g: '固体' },
  /* 反应生成的固体产物（不在药品库里单独列出，但要知道名字和颜色） */
  mgo:      { n: '氧化镁',       f: 'MgO',      c: '#f6f8fa', s: 1, hidden: 1, g: '固体' },
  p2o5:     { n: '五氧化二磷（白烟）', f: 'P₂O₅', c: '#f4f7fa', s: 1, hidden: 1, g: '固体' },
  fe3o4:    { n: '四氧化三铁',   f: 'Fe₃O₄',    c: '#2b2f36', s: 1, hidden: 1, g: '固体' },
  /* 置换出来的银：银白色金属光泽，附在铜片表面 */
  ag:       { n: '银',           f: 'Ag',       c: '#e3e8ee', s: 1, hidden: 1, g: '固体' },
  /* 一氧化碳还原氧化铁得到的铁：细铁粉是黑色的，不是银白色 */
  fepow:    { n: '铁粉',         f: 'Fe',       c: '#464c55', hi: '#9aa4b0', s: 1, hidden: 1, g: '固体' },
  // 气体药品
  o2:       { n: '氧气',         f: 'O₂',       c: null, gas: 1, g: '气体' },
  co2:      { n: '二氧化碳',     f: 'CO₂',      c: null, gas: 1, g: '气体' },
  /* 一氧化碳：无色无味、有毒（与血红蛋白结合），只能用排水法收集，尾气必须处理 */
  co:       { n: '一氧化碳',     f: 'CO',       c: null, gas: 1, g: '气体' },
  h2:       { n: '氢气',         f: 'H₂',       c: null, gas: 1, g: '气体' },
  so2:      { n: '二氧化硫',     f: 'SO₂',      c: null, gas: 1, hidden: 1, g: '气体' },
nh3:      { n: '氨气',         f: 'NH₃',      c: null, gas: 1, hidden: 1, g: '气体' },
  /* 电解产物气体（不入库，只在容器里出现） */
  cl2:      { n: '氯气',         f: 'Cl₂',      c: null, gas: 1, hidden: 1, g: '气体' }
};
const PROD = {
  caco3p: { n: '碳酸钙',   c: '#eef2f5' },
  cuoh2:  { n: '氢氧化铜', c: '#3f8fd0' },
  feoh3:  { n: '氢氧化铁', c: '#a4542a' },
  agcl:   { n: '氯化银',   c: '#f5f6f7' },
  baso4:  { n: '硫酸钡',   c: '#f7f8fa' },
  baco3:  { n: '碳酸钡',   c: '#f4f6f8' },
  ag2co3: { n: '碳酸银',   c: '#f6f5ee' },
  cu:     { n: '铜',       c: '#c8773f' },
  s:      { n: '硫',       c: '#e9e07a' }
};
const RULES = [
  { a: 'hcl',   b: 'naoh',   hot: 1, eq: 'HCl + NaOH → NaCl + H₂O', tx: '发生中和反应，溶液温度升高，仍为无色' },
  { a: 'h2so4', b: 'naoh',   hot: 1, eq: 'H₂SO₄ + 2NaOH → Na₂SO₄ + 2H₂O', tx: '发生中和反应，溶液温度升高' },
  { a: 'hcl',   b: 'na2co3', gas: 1, eq: 'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑', tx: '产生大量气泡，生成的气体能使澄清石灰水变浑浊' },
  { a: 'h2so4', b: 'na2co3', gas: 1, eq: 'Na₂CO₃ + H₂SO₄ → Na₂SO₄ + H₂O + CO₂↑', tx: '产生大量气泡' },
  { a: 'caco3', b: 'hcl',    gas: 1, solid: 1, eq: 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑', tx: '固体表面剧烈冒出气泡，大理石逐渐溶解变小' },
  { a: 'zn',    b: 'hcl',    gas: 1, solid: 1, eq: 'Zn + 2HCl → ZnCl₂ + H₂↑', tx: '锌粒表面产生气泡，锌粒逐渐溶解' },
  { a: 'zn',    b: 'h2so4',  gas: 1, solid: 1, eq: 'Zn + H₂SO₄ → ZnSO₄ + H₂↑', tx: '锌粒表面产生气泡，锌粒逐渐溶解' },
  { a: 'fe',    b: 'hcl',    gas: 1, solid: 1, mk: 'fecl2', eq: 'Fe + 2HCl → FeCl₂ + H₂↑', tx: '铁钉表面冒气泡，溶液由无色变为浅绿色' },
  { a: 'cuo',   b: 'hcl',    solid: 1, eq: 'CuO + 2HCl → CuCl₂ + H₂O', tx: '黑色固体逐渐溶解，溶液变为蓝绿色' },
  /* 除铁锈：铁锈（Fe₂O₃·xH₂O）与稀盐酸反应，溶液因 Fe³⁺ 变黄 —— 工业上酸洗除锈的依据 */
  { a: 'fe2o3', b: 'hcl',    solid: 1, mk: 'fecl3', eq: 'Fe₂O₃ + 6HCl → 2FeCl₃ + 3H₂O', tx: '红棕色的铁锈逐渐溶解消失，溶液变成<b>黄色</b>（Fe³⁺ 的颜色）——这就是用稀盐酸除铁锈' },
  /* 木炭还原氧化铜：高温下碳夺走氧化铜里的氧，黑色粉末变红、生成的气体使石灰水变浑浊 */
  { a: 'carbon', b: 'cuo',   need: 'heat', gas: 1, gasKey: 'co2', solidOut: 'cu', eq: 'C + 2CuO —高温→ 2Cu + CO₂↑', tx: '黑色粉末中逐渐出现<b>红色的铜</b>，生成的气体使澄清石灰水变浑浊' },
  { a: 'co',     b: 'fe2o3', need: 'heat', gas: 1, gasKey: 'co2', solidOut: 'fepow', eq: '3CO + Fe₂O₃ —高温→ 2Fe + 3CO₂', tx: '红棕色粉末逐渐变成<b>黑色</b>，生成的气体使澄清石灰水变浑浊——一氧化碳夺走了氧化铁里的氧，表现出<b>还原性</b>' },
  { a: 'cuo',   b: 'h2so4',  solid: 1, eq: 'CuO + H₂SO₄ → CuSO₄ + H₂O', tx: '黑色固体逐渐溶解，溶液变为蓝色' },
  { a: 'cuso4', b: 'naoh',   pre: 'cuoh2', eq: 'CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄', tx: '产生蓝色絮状沉淀' },
  { a: 'fecl3', b: 'naoh',   pre: 'feoh3', eq: 'FeCl₃ + 3NaOH → Fe(OH)₃↓ + 3NaCl', tx: '产生红褐色沉淀' },
  { a: 'agno3', b: 'hcl',    pre: 'agcl', eq: 'AgNO₃ + HCl → AgCl↓ + HNO₃', tx: '产生白色沉淀，加稀硝酸后沉淀不溶解' },
  { a: 'fe',    b: 'cuso4',  pre: 'cu', solid: 1, piece: 1, eq: 'Fe + CuSO₄ → FeSO₄ + Cu', tx: '铁钉表面覆盖一层红色的铜，蓝色溶液逐渐变浅绿色' },
  /* —— 金属活动性顺序：活泼金属把不活泼金属从它的盐溶液里置换出来 —— */
  { a: 'zn',    b: 'cuso4',  pre: 'cu', solid: 1, piece: 1, eq: 'Zn + CuSO₄ → ZnSO₄ + Cu', tx: '锌片表面很快析出红色的铜，蓝色逐渐变浅（锌比铁更活泼，反应更剧烈）' },
  { a: 'cu',    b: 'agno3',  solidOut: 'ag', eq: 'Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag', tx: '铜片表面析出<b>银白色</b>的银，溶液逐渐变成蓝色（铜比银活泼）' },
  { a: 'co2',   b: 'caoh2',  pre: 'caco3p', gasUse: 1, eq: 'CO₂ + Ca(OH)₂ → CaCO₃↓ + H₂O', tx: '澄清石灰水变浑浊，出现白色沉淀' },
  { a: 'co2',   b: 'naoh',   gasUse: 1, eq: 'CO₂ + 2NaOH → Na₂CO₃ + H₂O', tx: '通入的气体被溶液吸收，无明显现象' },
  /* —— 条件反应：need:'heat' 要酒精灯加热，need:'ignite' 要加热到引燃 —— */
  { solo: 'kmno4', need: 'heat', gas: 1, gasKey: 'o2', eq: '2KMnO₄ —Δ→ K₂MnO₄ + MnO₂ + O₂↑', tx: '紫黑色固体受热，产生气泡，可收集到一瓶氧气' },
  { solo: 'nahco3', need: 'heat', gas: 1, gasKey: 'co2', eq: '2NaHCO₃ —Δ→ Na₂CO₃ + H₂O + CO₂↑', tx: '白色固体受热分解，试管口出现水珠，产生能使石灰水变浑浊的气体' },
  { precip: 'cuoh2', need: 'heat', solidOut: 'cuo', eq: 'Cu(OH)₂ —Δ→ CuO + H₂O', tx: '蓝色絮状沉淀受热变成黑色固体' },
  { a: 'mg', b: 'o2', need: 'ignite', burnTint: 'white', gasUse: 1, solidOut: 'mgo', eq: '2Mg + O₂ —点燃→ 2MgO', tx: '发出耀眼的白光，放出大量热，生成白色固体' },
  { a: 'fe', b: 'o2', need: 'ignite', burnTint: 'spark', gasUse: 1, solidOut: 'fe3o4', eq: '3Fe + 2O₂ —点燃→ Fe₃O₄', tx: '剧烈燃烧，火星四射，放出大量热，生成黑色固体' },
  { a: 'carbon', b: 'o2', need: 'ignite', burnTint: 'white', gasUse: 1, gas: 1, gasKey: 'co2', eq: 'C + O₂ —点燃→ CO₂', tx: '发出白光，放出热量，生成能使澄清石灰水变浑浊的气体' },
  { a: 'sulfur', b: 'o2', need: 'ignite', burnTint: 'violet', gasUse: 1, gas: 1, gasKey: 'so2', eq: 'S + O₂ —点燃→ SO₂', tx: '发出明亮的蓝紫色火焰，生成有刺激性气味的气体' },
  { a: 'h2', b: 'o2', need: 'ignite', burnTint: 'blue', gasUse: 1, eq: '2H₂ + O₂ —点燃→ 2H₂O', tx: '产生淡蓝色火焰，放出大量热，容器内壁出现水雾' },
  /* —— 常温显色：Fe³⁺ 遇 SCN⁻ 变血红 —— */
  { a: 'fecl3', b: 'kscn', keep: 1, mk: 'fescn', eq: 'Fe³⁺ + 3SCN⁻ → Fe(SCN)₃', tx: '溶液立即变成血红色' },
  /* —— 铵盐与碱共热：检验 NH₄⁺ —— */
  { a: 'nh4cl', b: 'naoh', need: 'heat', gas: 1, gasKey: 'nh3', eq: 'NH₄Cl + NaOH —Δ→ NaCl + NH₃↑ + H₂O', tx: '加热后产生有<b>刺激性气味</b>的气体（NH₃），能使湿润的<b>红色石蕊试纸变蓝</b> —— 说明样品里含 <b>NH₄⁺</b>' },
  /* 注：2H₂O₂ —MnO₂→ 2H₂O + O₂↑ 已迁到 src/chem/kinetics.js 按速率积分（可体现催化剂用量与温度影响） */
  /* —— 离子检验：Cl⁻ / SO₄²⁻ / CO₃²⁻ —— */
  { a: 'agno3', b: 'naclaq', pre: 'agcl', eq: 'AgNO₃ + NaCl → AgCl↓ + NaNO₃', tx: '立即产生<b>白色沉淀</b>（AgCl），再加稀硝酸沉淀<b>不溶解</b> —— 说明溶液里含 <b>Cl⁻</b>' },
  { a: 'agno3', b: 'na2co3', pre: 'ag2co3', eq: '2AgNO₃ + Na₂CO₃ → Ag₂CO₃↓ + 2NaNO₃', tx: '产生<b>白色沉淀</b>（Ag₂CO₃）——注意它是"假象"，加稀硝酸会冒气泡并溶解，所以检验 Cl⁻ 前要先酸化排除 CO₃²⁻' },
  { a: 'bacl2', b: 'na2so4', pre: 'baso4', eq: 'BaCl₂ + Na₂SO₄ → BaSO₄↓ + 2NaCl', tx: '立即产生<b>白色沉淀</b>（BaSO₄），再加稀硝酸沉淀<b>不溶解</b> —— 说明溶液里含 <b>SO₄²⁻</b>' },
  { a: 'bacl2', b: 'h2so4', pre: 'baso4', eq: 'BaCl₂ + H₂SO₄ → BaSO₄↓ + 2HCl', tx: '产生<b>白色沉淀</b>（BaSO₄，不溶于稀硝酸）' },
  { a: 'bacl2', b: 'na2co3', pre: 'baco3', eq: 'BaCl₂ + Na₂CO₃ → BaCO₃↓ + 2NaCl', tx: '产生<b>白色沉淀</b>（BaCO₃）——加稀硝酸会溶解并冒气泡，说明是 CO₃²⁻ 而不是 SO₄²⁻' },
  { prec: 'baco3', by: 'hno3', gas: 1, gasKey: 'co2', eq: 'BaCO₃ + 2HNO₃ → Ba(NO₃)₂ + H₂O + CO₂↑', tx: '<b>碳酸钡</b>沉淀溶解，同时冒出气泡（生成 CO₂）——说明原来的沉淀是碳酸盐，不是硫酸盐' },
  { prec: 'ag2co3', by: 'hno3', gas: 1, gasKey: 'co2', eq: 'Ag₂CO₃ + 2HNO₃ → 2AgNO₃ + H₂O + CO₂↑', tx: '<b>碳酸银</b>沉淀溶解并冒气泡，沉淀消失 —— 这不是 Cl⁻ 的证据' },
  { prec: 'agcl', by: 'hno3', inert: 1, eq: 'AgCl 不与稀硝酸反应', tx: '白色沉淀在稀硝酸中<b>不溶解</b>，可确认是 <b>AgCl</b>，原溶液含 <b>Cl⁻</b>' },
  { prec: 'baso4', by: 'hno3', inert: 1, eq: 'BaSO₄ 不与稀硝酸反应', tx: '白色沉淀在稀硝酸中<b>不溶解</b>，可确认是 <b>BaSO₄</b>，原溶液含 <b>SO₄²⁻</b>' },
];


export { PROD, RULES, SP };

