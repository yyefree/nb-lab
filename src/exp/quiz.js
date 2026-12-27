/* exp/quiz.js — 习题试卷与班级管理（本地版）
   题库人工编写：化学 60 + 物理电学 60 的客观题（单选/多选/判断），
   加 v5.23 新增的 填空 10、计算 10、实验探究 8（化学 14 + 物理 14），共 148 题；
   v5.70 起再把 balance.js 的 24 道方程式配平并入题库（type 'balance'，按最简整数系数判分），共 172 题；
   每题满分 10：客观题全对才得分，填空按空计部分分，计算按数值容差判，实验探究按要点命中比例给分；
   试卷按学科 / 学段 / 章节 / 难度 / 题量抽题；班级与学生成绩存本机 localStorage（键 nbQuiz.v1）。
   难度 lv（1 基础 / 2 理解 / 3 综合）是按题型与学段给的启发式标注，不是命题难度系数。 */
export const QZ_KEY = 'nbQuiz.v1';

import { toast } from '../core/util.js';
import { BALQ } from './balance.js';

export const QB = [
  /* ---------- 化学 ---------- */
  { id: 'c1', sub: 'chem', grade: '初中', ch: '物质的变化', type: 'choice', q: '下列变化属于化学变化的是', opts: ['冰融化成水', '铁丝被弯曲', '蜡烛燃烧', '酒精挥发'], a: 2, exp: '有新物质生成的变化才是化学变化。蜡烛燃烧生成二氧化碳和水，属于化学变化；其余三种只是形状或状态改变。' },
  { id: 'c2', sub: 'chem', grade: '初中', ch: '空气', type: 'choice', q: '空气中体积分数约占 21% 的气体是', opts: ['氮气', '氧气', '二氧化碳', '稀有气体'], a: 1, exp: '空气按体积分数约：氮气 78%、氧气 21%、稀有气体 0.94%、二氧化碳 0.03%。' },
  { id: 'c3', sub: 'chem', grade: '初中', ch: '氧气制取', type: 'choice', q: '用过氧化氢溶液制氧气时，二氧化锰的作用是', opts: ['反应物', '生成物', '催化剂', '溶剂'], a: 2, exp: '二氧化锰改变反应速率，本身质量和化学性质在反应前后都不变，是催化剂。' },
  { id: 'c4', sub: 'chem', grade: '初中', ch: '二氧化碳', type: 'choice', q: '检验二氧化碳气体最常用的试剂是', opts: ['燃着的木条', '澄清石灰水', '紫色石蕊溶液', '带火星的木条'], a: 1, exp: 'CO₂ 使澄清石灰水变浑浊（生成碳酸钙沉淀），这是检验 CO₂ 的特征现象。' },
  { id: 'c5', sub: 'chem', grade: '初中', ch: '物质分类', type: 'choice', q: '下列物质属于纯净物的是', opts: ['空气', '食盐水', '蒸馏水', '石灰石'], a: 2, exp: '蒸馏水只含 H₂O 一种物质；空气、食盐水、石灰石都是混合物。' },
  { id: 'c6', sub: 'chem', grade: '初中', ch: '酸碱指示剂', type: 'choice', q: '能使紫色石蕊溶液变红的物质是', opts: ['稀盐酸', '氢氧化钠溶液', '食盐水', '蒸馏水'], a: 0, exp: '酸性溶液使紫色石蕊变红，碱性溶液使其变蓝，中性溶液不变色。' },
  { id: 'c7', sub: 'chem', grade: '初中', ch: '金属锈蚀', type: 'choice', q: '铁生锈主要与下列哪组物质同时接触有关', opts: ['氧气和水', '氮气', '二氧化碳', '稀有气体'], a: 0, exp: '铁在潮湿空气中与 O₂ 和 H₂O 共同作用生成铁锈（主要成分 Fe₂O₃·xH₂O）。' },
  { id: 'c8', sub: 'chem', grade: '初中', ch: '实验操作', type: 'choice', q: '下列实验操作正确的是', opts: ['用嘴吹灭酒精灯', '加热时试管口对着人', '用灯帽盖灭酒精灯', '用手直接拿灼热的坩埚'], a: 2, exp: '酒精灯必须用灯帽盖灭；吹灭可能把火焰吹进灯内引起危险，加热时试管口不能对人，坩埚需用坩埚钳。' },
  { id: 'c9', sub: 'chem', grade: '初中', ch: '化学方程式', type: 'choice', q: '反应 2H₂ + O₂ —点燃→ 2H₂O 中，参加反应的氢气与氧气的质量比是', opts: ['1 : 8', '2 : 1', '1 : 16', '8 : 1'], a: 0, exp: '质量比 = (2×2) : 32 = 4 : 32 = 1 : 8。化学方程式前的系数是粒子个数比，不是质量比。' },
  { id: 'c10', sub: 'chem', grade: '高中', ch: '化学反应速率', type: 'judge', q: '催化剂一定能加快化学反应速率。', a: false, exp: '催化剂改变反应速率：可以是加快（正催化剂），也可以是减慢（负催化剂/抑制剂）。' },
  { id: 'c11', sub: 'chem', grade: '高中', ch: '氧化还原', type: 'choice', q: '下列反应属于氧化还原反应的是', opts: ['NaOH + HCl → NaCl + H₂O', 'CaCO₃ —高温→ CaO + CO₂↑', 'Fe + CuSO₄ → FeSO₄ + Cu', 'AgNO₃ + NaCl → AgCl↓ + NaNO₃'], a: 2, exp: '只有 Fe + CuSO₄ 中有元素化合价变化（Fe 0→+2，Cu +2→0）。' },
  { id: 'c12', sub: 'chem', grade: '高中', ch: '电解质', type: 'judge', q: '电解质溶液能导电，是因为溶液中存在自由移动的离子。', a: true, exp: '电解质在水中电离出自由移动的离子，离子定向移动形成电流。' },
  { id: 'c13', sub: 'chem', grade: '高中', ch: '溶液酸碱性', type: 'choice', q: '0.1 mol/L 盐酸溶液的 pH 约为', opts: ['1', '2', '7', '13'], a: 0, exp: '盐酸是强酸完全电离，c(H⁺)=0.1 mol/L，pH = −lg0.1 = 1。' },
  { id: 'c14', sub: 'chem', grade: '高中', ch: '气体干燥', type: 'choice', q: '下列气体不能用浓硫酸干燥的是', opts: ['O₂', 'H₂', 'NH₃', 'CO₂'], a: 2, exp: '浓硫酸呈酸性，会与碱性气体 NH₃ 反应生成硫酸铵，故不能干燥氨气。' },
  { id: 'c15', sub: 'chem', grade: '高中', ch: '气体定律', type: 'judge', q: '同温同压下，相同体积的任何气体都含有相同数目的分子。', a: true, exp: '这就是阿伏加德罗定律，由 pV = nRT 可得。' },
  { id: 'c16', sub: 'chem', grade: '高中', ch: '反应热', type: 'choice', q: '下列反应属于吸热反应的是', opts: ['酸碱中和', '甲烷燃烧', '灼热的碳与二氧化碳反应', '金属与稀酸反应'], a: 2, exp: 'C + CO₂ —高温→ 2CO 需要持续吸热；中和、燃烧、金属与酸反应都放热。' },
  { id: 'c17', sub: 'chem', grade: '高中', ch: '物质的量', type: 'choice', q: '关于水的摩尔质量，下列说法正确的是', opts: ['是 18 g', '是 18 g/mol', '是 18 mol/g', '与水的质量总是相等'], a: 1, exp: '摩尔质量的单位是 g/mol，水的摩尔质量为 18 g/mol；18 g 是 1 mol 水的质量。' },
  { id: 'c18', sub: 'chem', grade: '高中', ch: '化学平衡', type: 'judge', q: '化学平衡状态时，正反应速率与逆反应速率相等，各物质浓度保持不变。', a: true, exp: '这是化学平衡的标志：v正 = v逆 ≠ 0，各组分浓度不再变化（动态平衡）。' },
  { id: 'c19', sub: 'chem', grade: '初中', ch: '实验操作', type: 'choice', q: '用 pH 试纸测定溶液 pH 的正确操作是', opts: ['把试纸直接浸入待测液', '把试纸放在玻璃片上，用玻璃棒蘸取待测液滴在试纸上', '先用蒸馏水润湿试纸再蘸取', '把试纸放在火焰上烘干后再比色'], a: 1, exp: '试纸不能浸入溶液（污染试剂），也不能预先润湿（稀释待测液使结果偏差）。' },
  { id: 'c20', sub: 'chem', grade: '初中', ch: '物质的变化', type: 'choice', q: '下列变化属于物理变化的是', opts: ['食物腐败', '汽油挥发', '铁锅生锈', '火药爆炸'], a: 1, exp: '汽油挥发只是由液态变为气态，没有新物质生成，属物理变化。' },
  /* ---------- 溶液：溶解度曲线与结晶提纯 ---------- */
  { id: 'c21', sub: 'chem', grade: '初中', ch: '溶解度曲线', type: 'choice', q: '20 ℃ 时硝酸钾的溶解度约为 31.6 g，这句话的含义是', opts: ['20 ℃ 时 100 g 水中最多能溶解 31.6 g 硝酸钾', '20 ℃ 时 100 g 溶液里含 31.6 g 硝酸钾', '31.6 g 硝酸钾溶于 100 g 水一定形成饱和溶液（不论温度）', '20 ℃ 时 31.6 g 硝酸钾溶于 100 mL 酒精'], a: 0, exp: '溶解度的四要素：一定温度、100 g 溶剂（水）、达到饱和、单位是克。溶液质量是 131.6 g，不是 100 g。' },
  { id: 'c22', sub: 'chem', grade: '初中', ch: '溶解度曲线', type: 'judge', q: '氢氧化钙的溶解度随温度升高而减小，所以升高温度时它的饱和溶液中会析出固体。', a: true, exp: 'Ca(OH)₂ 是"下降型"曲线：温度越高溶解度越小，饱和溶液升温后变成过饱和，多余的溶质析出。' },
  { id: 'c23', sub: 'chem', grade: '初中', ch: '结晶提纯', type: 'choice', q: '要从硝酸钾和少量氯化钠的混合溶液中提纯硝酸钾，最合适的方法是', opts: ['蒸发结晶', '降温结晶（冷却热饱和溶液）', '过滤', '蒸馏'], a: 1, exp: 'KNO₃ 溶解度随温度变化很大、NaCl 变化很小：先加热配成浓溶液，再冷却，KNO₃ 大量析出而 NaCl 留在母液中。' },
  { id: 'c24', sub: 'chem', grade: '初中', ch: '结晶提纯', type: 'choice', q: '要从氯化钠溶液中得到食盐晶体，最合适的方法是', opts: ['降温结晶', '蒸发结晶', '加硝酸银', '通电电解'], a: 1, exp: 'NaCl 溶解度受温度影响很小，降温几乎不析出，只能靠蒸发水分让它达到饱和后结晶。' },
  { id: 'c25', sub: 'chem', grade: '初中', ch: '溶质质量分数', type: 'calc', q: '20 ℃ 时氯化钠的溶解度为 36 g。20 ℃ 时把 20 g 氯化钠放入 50 g 水中，充分搅拌后所得溶液的溶质质量分数是多少（保留一位小数）？', a: 26.5, tol: 0.2, unit: '%', exp: '50 g 水最多溶 18 g（36×50/100），20 g 溶不完，剩余 2 g 固体不算溶液。ω = 18/(50+18) × 100% ≈ 26.5%。' },
  { id: 'c26', sub: 'chem', grade: '初中', ch: '溶质质量分数', type: 'calc', q: '要配制 100 g 溶质质量分数为 10% 的氯化钠溶液，需要氯化钠固体多少克？', a: 10, tol: 0.05, unit: 'g', exp: '溶质质量 = 溶液质量 × 溶质质量分数 = 100 g × 10% = 10 g，需水 90 g（90 mL）。' },
  { id: 'c27', sub: 'chem', grade: '初中', ch: '化学方程式计算', type: 'calc', q: '6.5 g 锌与足量稀硫酸完全反应，可生成氢气多少克？（Zn:65，H:1）', a: 0.2, tol: 0.01, unit: 'g', exp: 'Zn + H₂SO₄ → ZnSO₄ + H₂↑，6.5 g Zn 为 0.1 mol，生成 H₂ 0.1 mol = 0.2 g。' },
  { id: 'c28', sub: 'chem', grade: '初中', ch: '化学方程式计算', type: 'calc', q: '10 g 碳酸钙与足量稀盐酸完全反应，可生成二氧化碳多少克？（Ca:40，C:12，O:16）', a: 4.4, tol: 0.05, unit: 'g', exp: 'CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂↑，10 g CaCO₃ 为 0.1 mol，CO₂ 0.1 mol = 4.4 g。' },
  { id: 'c29', sub: 'chem', grade: '初中', ch: '溶解度曲线', type: 'choice', q: '甲、乙两物质的溶解度曲线在 40 ℃ 相交，这说明', opts: ['40 ℃ 时两物质的溶解度相等', '40 ℃ 时两溶液的质量分数一定相等', '两物质在任何温度下溶解度都相等', '40 ℃ 时甲溶液一定是饱和溶液'], a: 0, exp: '交点只说明该温度下溶解度相等；溶液是否饱和、质量分数多少都要看实际配制的溶液。' },
  /* ---------- 溶液：溶质质量分数与稀释、浓缩 ---------- */
  { id: 'c30', sub: 'chem', grade: '初中', ch: '溶质质量分数', type: 'calc', q: '50 g 溶质质量分数为 10% 的食盐溶液中，含食盐多少克？', a: 5, tol: 0.05, unit: 'g', exp: '溶质质量 = 溶液质量 × ω = 50 g × 10% = 5 g，其中水 45 g。' },
  { id: 'c31', sub: 'chem', grade: '初中', ch: '溶质质量分数', type: 'calc', q: '把 100 g 溶质质量分数为 20% 的溶液加水 100 g 稀释后，所得溶液的溶质质量分数是多少？', a: 10, tol: 0.2, unit: '%', exp: '溶质守恒：100×20% = 20 g；稀释后溶液 200 g，ω = 20/200 × 100% = 10%。溶液质量加倍，ω 减半。' },
  { id: 'c32', sub: 'chem', grade: '初中', ch: '溶质质量分数', type: 'calc', q: '200 g 溶质质量分数为 15% 的溶液中，水的质量是多少克？', a: 170, tol: 0.5, unit: 'g', exp: '溶质 = 200 × 15% = 30 g，水 = 200 − 30 = 170 g。溶剂质量 = 溶液质量 − 溶质质量。' },
  { id: 'c33', sub: 'chem', grade: '初中', ch: '溶质质量分数', type: 'judge', q: '一定温度下，某物质的饱和溶液的质量分数是该温度下它所有溶液中最大的。', a: true, exp: '同一温度下饱和溶液溶得最多，而 ω 只由溶质与溶液质量之比决定，所以饱和溶液的 ω 最大；温度变了就不一定。' },
  { id: 'c34', sub: 'chem', grade: '初中', ch: '溶质质量分数', type: 'choice', q: '向一定量的食盐溶液中加水稀释，下列量<b>保持不变</b>的是', opts: ['溶质的质量', '溶液的质量', '溶质质量分数', '溶剂的质量'], a: 0, exp: '加水只增加溶剂、增大溶液质量，溶质一点没变，因此 ω 必然变小。稀释计算就靠"溶质质量守恒"。' },

  /* ---------- 物理（电学） ---------- */
  { id: 'p1', sub: 'phy', grade: '初中', ch: '串联电路', type: 'choice', q: '串联电路中各处电流的关系是', opts: ['处处相等', '与电阻成正比', '与电阻成反比', '无法确定'], a: 0, exp: '串联电路只有一条路径，电流处处相等；电压才按电阻比例分配。' },
  { id: 'p2', sub: 'phy', grade: '初中', ch: '导体与绝缘体', type: 'choice', q: '下列物体属于导体的是', opts: ['橡胶', '铜丝', '玻璃', '干燥的木头'], a: 1, exp: '铜是金属，内有大量自由电子，是良导体；橡胶、玻璃、干木头是绝缘体。' },
  { id: 'p3', sub: 'phy', grade: '初中', ch: '家庭电路', type: 'choice', q: '我国家庭电路的电压是', opts: ['36 V', '110 V', '220 V', '380 V'], a: 2, exp: '我国家庭电路电压为 220 V；36 V 及以下为安全电压，380 V 是三相工业用电。' },
  { id: 'p4', sub: 'phy', grade: '初中', ch: '欧姆定律', type: 'choice', q: '关于导体的电阻，下列说法正确的是', opts: ['由导体本身的性质决定', '与两端电压成正比', '与通过电流成反比', '与温度完全无关'], a: 0, exp: 'R = U/I 只是定义式，电阻由材料、长度、横截面积和温度决定，不能理解成与 U 成正比。' },
  { id: 'p5', sub: 'phy', grade: '初中', ch: '并联电路', type: 'judge', q: '并联电路中各支路两端的电压相等。', a: true, exp: '并联各支路都接在同一对节点上，因此电压相等，电流按各支路电阻分配。' },
  { id: 'p6', sub: 'phy', grade: '初中', ch: '伏安法', type: 'choice', q: '用伏安法测电阻时，电压表应', opts: ['与被测电阻串联', '与被测电阻并联', '串联并联都可以', '直接接在电源两端（不接电阻）'], a: 1, exp: '电压表内阻很大，必须并联在被测电阻两端；电流表才串联。' },
  { id: 'p7', sub: 'phy', grade: '初中', ch: '滑动变阻器', type: 'choice', q: '滑动变阻器接入电路的主要作用是', opts: ['通过改变接入电阻来改变电路中的电流', '提高电源电动势', '把电能凭空放大', '改变电源的频率'], a: 0, exp: '改变滑片位置即改变接入电路的电阻长度，从而改变电流与各部分电压。' },
  { id: 'p8', sub: 'phy', grade: '初中', ch: '电表使用', type: 'judge', q: '电流表应该并联在被测电路的两端。', a: false, exp: '电流表内阻很小，必须串联；若并联会近似短路，可能烧坏电表。' },
  { id: 'p9', sub: 'phy', grade: '初中', ch: '电功率', type: 'choice', q: '小灯泡标有“2.5 V 0.25 A”，它的额定功率是', opts: ['0.1 W', '0.625 W', '10 W', '2.5 W'], a: 1, exp: 'P = UI = 2.5 V × 0.25 A = 0.625 W。' },
  { id: 'p10', sub: 'phy', grade: '初中', ch: '多用电表', type: 'choice', q: '用多用电表的欧姆挡测电阻前，应先', opts: ['机械调零，再把两表笔短接进行欧姆调零', '直接测量，不需要调零', '把待测电阻接上电源再测', '换挡后不必重新调零'], a: 0, exp: '欧姆挡每次换挡都要重新短接调零，且测量时必须断开被测电路的电源。' },
  { id: 'p11', sub: 'phy', grade: '初中', ch: '焦耳定律', type: 'choice', q: '由 Q = I²Rt 可知，电流产生的热量', opts: ['与电流成正比', '与电流的平方成正比', '与电阻成反比', '与通电时间无关'], a: 1, exp: 'Q 与 I 的平方、R、t 都成正比，这也是大电流容易发热的原因。' },
  { id: 'p12', sub: 'phy', grade: '高中', ch: '闭合电路', type: 'judge', q: '电源有内阻时，路端电压随外电路电流的增大而减小。', a: true, exp: 'U = E − Ir，外电流 I 越大，内阻上的电压降 Ir 越大，路端电压越小。' },
  { id: 'p13', sub: 'phy', grade: '高中', ch: '电表内阻', type: 'choice', q: '用电流表内接法测电阻，测量值与被测电阻真实值相比', opts: ['偏大', '偏小', '完全相等', '无法比较'], a: 0, exp: '内接时电压表测的是“待测电阻 + 电流表”的总电压，故 R测 = Rx + RA > Rx。' },
  { id: 'p14', sub: 'phy', grade: '初中', ch: '电功率', type: 'judge', q: '不论串联还是并联，电路的总功率都等于各用电器功率之和。', a: true, exp: '能量守恒的体现：P总 = ΣPi，串联按 P = I²R、并联按 P = U²/R 计算同样成立。' },
  { id: 'p15', sub: 'phy', grade: '初中', ch: '电磁铁', type: 'choice', q: '电磁铁的磁性强弱主要与什么有关', opts: ['电流大小和线圈匝数', '铁芯的颜色', '导线的绝缘层厚度', '器材摆放位置'], a: 0, exp: '电流越大、匝数越多，磁场越强；插入铁芯也能显著增强磁性。' },
  { id: 'p16', sub: 'phy', grade: '高中', ch: '交流电', type: 'judge', q: '正弦交流电的有效值等于其峰值的 1/√2 倍。', a: true, exp: 'U有效 = Um/√2 ≈ 0.707Um，这是按发热效果等效定义的。' },
  { id: 'p17', sub: 'phy', grade: '初中', ch: '电动机', type: 'choice', q: '直流电动机的转向由什么决定', opts: ['电流方向与磁场方向', '电压的大小', '线圈电阻的大小', '导线的粗细'], a: 0, exp: '通电线圈在磁场中受力方向由电流方向和磁场方向共同决定，两者任一反向则转向相反。' },
  { id: 'p18', sub: 'phy', grade: '初中', ch: '安全用电', type: 'judge', q: '发生短路时电流会变得很大，可能烧坏电源甚至引发火灾。', a: true, exp: '短路时电阻极小，I = U/R 很大，导线与电源发热剧增，故必须加保险丝或空开。' },
  { id: 'p19', sub: 'phy', grade: '初中', ch: '并联电路', type: 'choice', q: '三个 10 Ω 的电阻并联，总电阻是', opts: ['30 Ω', '10 Ω', '约 3.33 Ω', '0.1 Ω'], a: 2, exp: '并联 1/R = 1/10 + 1/10 + 1/10 = 3/10，故 R = 10/3 ≈ 3.33 Ω，总电阻小于任一支路电阻。' },
  { id: 'p20', sub: 'phy', grade: '初中', ch: '电功率', type: 'judge', q: '额定功率越大的用电器，实际消耗的电能一定越多。', a: false, exp: 'W = Pt，消耗的电能还取决于实际功率与通电时间；额定功率大但通电时间短，电能可能更少。' },

  /* ---------- 题库扩容第一批：化学 +40 ---------- */
  { id: 'c21', sub: 'chem', grade: '初中', ch: '燃烧与灭火', type: 'choice', q: '关于燃烧的条件，下列说法正确的是', opts: ['只要有可燃物就一定能燃烧', '可燃物与氧气接触就能燃烧', '可燃物与氧气接触且温度达到着火点才能燃烧', '用水灭火是降低了可燃物的着火点'], a: 2, exp: '燃烧需要三个条件同时满足：可燃物、与氧气（空气）接触、温度达到着火点。水灭火是把温度降到着火点以下，着火点本身不改变。' },
  { id: 'c22', sub: 'chem', grade: '初中', ch: '溶解度', type: 'judge', q: '一定温度下，某物质的饱和溶液不能再溶解该物质。', a: true, exp: '饱和溶液的定义就是该温度下不能再溶解这种溶质，但还能溶解别的溶质。' },
  { id: 'c23', sub: 'chem', grade: '初中', ch: '溶液配制', type: 'choice', q: '配制 100 g 质量分数为 10% 的氯化钠溶液，需要氯化钠的质量是', opts: ['1 g', '5 g', '10 g', '20 g'], a: 2, exp: '溶质质量 = 溶液质量 × 质量分数 = 100 g × 10% = 10 g，另需水 90 g。' },
  { id: 'c24', sub: 'chem', grade: '初中', ch: '化学式', type: 'choice', q: '氧化铁的化学式是', opts: ['FeO', 'Fe₂O₃', 'Fe₃O₄', 'Fe(OH)₃'], a: 1, exp: '铁显 +3 价、氧显 −2 价，交叉得 Fe₂O₃；FeO 是氧化亚铁。' },
  { id: 'c25', sub: 'chem', grade: '初中', ch: '相对分子质量', type: 'choice', q: '硫酸（H₂SO₄）的相对分子质量是', opts: ['49', '98', '80', '66'], a: 1, exp: '1×2 + 32 + 16×4 = 98。' },
  { id: 'c26', sub: 'chem', grade: '初中', ch: '质量守恒', type: 'judge', q: '化学反应前后，原子的种类和数目都不变。', a: true, exp: '这是质量守恒定律的微观解释：原子只是重新组合，种类、数目、质量都不变。' },
  { id: 'c27', sub: 'chem', grade: '初中', ch: '一氧化碳还原', type: 'choice', q: '一氧化碳还原氧化铁时，玻璃管中固体颜色的变化是', opts: ['黑色变红', '红棕色变黑', '白色变蓝', '蓝色变白'], a: 1, exp: 'Fe₂O₃ 是红棕色粉末，被 CO 还原成黑色的铁粉；尾气要处理，防止 CO 污染空气。' },
  { id: 'c28', sub: 'chem', grade: '初中', ch: '金属活动性', type: 'choice', q: '下列金属中，不能与稀盐酸反应放出氢气的是', opts: ['镁', '锌', '铁', '铜'], a: 3, exp: '金属活动性顺序中排在氢前面的才能置换出酸里的氢，铜排在氢后面，不与稀盐酸反应。' },
  { id: 'c29', sub: 'chem', grade: '初中', ch: '化肥', type: 'choice', q: '下列化肥属于氮肥的是', opts: ['尿素 CO(NH₂)₂', '过磷酸钙', '硫酸钾', '草木灰'], a: 0, exp: '尿素只含氮、不含磷钾，是含氮量最高的氮肥；过磷酸钙是磷肥，硫酸钾是钾肥。' },
  { id: 'c30', sub: 'chem', grade: '初中', ch: '水的净化', type: 'choice', q: '降低水的硬度最彻底的方法是', opts: ['静置沉淀', '过滤', '加热煮沸', '蒸馏'], a: 3, exp: '蒸馏能除去水中的可溶性钙镁化合物，得到纯净的水；煮沸只能降低部分硬度，过滤只除不溶物。' },
  { id: 'c31', sub: 'chem', grade: '初中', ch: '分子性质', type: 'choice', q: '湿衣服晾在阳光下很快变干，主要说明', opts: ['分子在不断运动', '分子之间有间隔且温度越高运动越快', '分子可以再分', '分子体积变大'], a: 1, exp: '水分子不断运动脱离衣物进入空气，温度升高运动加快，所以干得更快。' },
  { id: 'c32', sub: 'chem', grade: '初中', ch: '元素', type: 'choice', q: '决定元素种类的是原子的', opts: ['质子数', '中子数', '电子层数', '最外层电子数'], a: 0, exp: '质子数（核电荷数）决定元素种类；最外层电子数主要影响化学性质。' },
  { id: 'c33', sub: 'chem', grade: '初中', ch: '化合价', type: 'choice', q: '高锰酸钾（KMnO₄）中锰元素的化合价是', opts: ['+2', '+4', '+6', '+7'], a: 3, exp: '钾 +1、氧 −2×4 = −8，由代数和为零得 Mn 为 +7。' },
  { id: 'c34', sub: 'chem', grade: '初中', ch: '中和反应', type: 'judge', q: '生成盐和水的反应不一定都是中和反应。', a: true, exp: '中和反应必须是酸与碱作用；金属氧化物与酸、非金属氧化物与碱也能生成盐和水，但不是中和反应。' },
  { id: 'c35', sub: 'chem', grade: '初中', ch: '复分解反应', type: 'choice', q: '复分解反应发生的条件是生成物中有', opts: ['沉淀、气体或水', '单质', '氧化物', '只有气体'], a: 0, exp: '两种化合物互相交换成分，只有生成沉淀、气体或水，反应才能进行到底。' },
  { id: 'c36', sub: 'chem', grade: '初中', ch: '物质的变化', type: 'mul', q: '下列变化属于物理变化的有（多选）', opts: ['冰雪融化', '酒精挥发', '蜡烛燃烧', '玻璃破碎'], a: [0, 1, 3], exp: '物理变化没有新物质生成：融化、挥发、破碎都只是状态或形状改变；蜡烛燃烧生成 CO₂ 和水，是化学变化。' },
  { id: 'c37', sub: 'chem', grade: '初中', ch: '空气', type: 'mul', q: '下列物质属于空气污染物的是（多选）', opts: ['二氧化硫', '二氧化氮', '二氧化碳', '可吸入颗粒物'], a: [0, 1, 3], exp: '计入空气污染指数的项目包括 SO₂、NO₂、CO 和可吸入颗粒物；CO₂ 目前不计入空气污染物（属温室气体）。' },
  { id: 'c38', sub: 'chem', grade: '初中', ch: '催化剂', type: 'judge', q: '催化剂在反应前后质量和化学性质都不变。', a: true, exp: '这是催化剂的定义性特征；但物理性质可能改变，反应中它确实参与了反应又被复原。' },
  { id: 'c39', sub: 'chem', grade: '初中', ch: '溶液', type: 'judge', q: '溶液具有均一性和稳定性。', a: true, exp: '只要温度和溶剂量不变、不析出，溶液各部分浓度相同且长期放置不分层。' },
  { id: 'c40', sub: 'chem', grade: '初中', ch: '燃烧与灭火', type: 'judge', q: '用水灭火的原理是降低了可燃物的着火点。', a: false, exp: '着火点是物质固有属性，不能降低；灭火是让温度降到着火点以下，同时水蒸气还能隔绝氧气。' },
  { id: 'c41', sub: 'chem', grade: '高中', ch: '物质的量浓度', type: 'choice', q: '1 L 溶液中含有 1 mol 溶质，该溶液的物质的量浓度是', opts: ['1 mol/L', '1 mol', '1 g/L', '无法确定'], a: 0, exp: 'c = n/V = 1 mol ÷ 1 L = 1 mol/L；浓度单位是 mol/L，不是 mol。' },
  { id: 'c42', sub: 'chem', grade: '高中', ch: '阿伏加德罗常数', type: 'judge', q: '1 mol 任何粒子所含的粒子数都约为 6.02×10²³。', a: true, exp: '阿伏加德罗常数 NA ≈ 6.02×10²³ mol⁻¹，与粒子种类无关。' },
  { id: 'c43', sub: 'chem', grade: '高中', ch: '离子方程式', type: 'choice', q: '盐酸与氢氧化钠溶液反应的离子方程式是', opts: ['H⁺ + OH⁻ → H₂O', 'Na⁺ + Cl⁻ → NaCl', 'H⁺ + Cl⁻ → HCl', 'Na⁺ + OH⁻ → NaOH'], a: 0, exp: 'Na⁺ 和 Cl⁻ 在反应前后没有变化，属旁观离子，删去后得到 H⁺ + OH⁻ → H₂O。' },
  { id: 'c44', sub: 'chem', grade: '高中', ch: '原子结构', type: 'choice', q: '钠原子（核电荷数 11）最外层电子数是', opts: ['1', '2', '7', '8'], a: 0, exp: '排布为 2、8、1，最外层只有 1 个电子，容易失去形成 Na⁺。' },
  { id: 'c45', sub: 'chem', grade: '高中', ch: '化学键', type: 'choice', q: '氯化钠中钠离子与氯离子之间的作用属于', opts: ['离子键', '极性共价键', '非极性共价键', '氢键'], a: 0, exp: '活泼金属与活泼非金属之间通过电子转移形成阴阳离子，靠静电作用结合即离子键。' },
  { id: 'c46', sub: 'chem', grade: '高中', ch: '原电池', type: 'choice', q: '原电池工作时，负极上发生的反应是', opts: ['氧化反应', '还原反应', '中和反应', '置换反应'], a: 0, exp: '负极失电子被氧化，正极得电子被还原；电子经外电路由负极流向正极。' },
  { id: 'c47', sub: 'chem', grade: '高中', ch: '电解', type: 'judge', q: '电解池中阳极发生氧化反应。', a: true, exp: '阳极与电源正极相连，失去电子被氧化；阴极得电子被还原。' },
  { id: 'c48', sub: 'chem', grade: '高中', ch: '盐类水解', type: 'choice', q: '碳酸钠溶液显碱性的原因是', opts: ['Na⁺ 水解', 'CO₃²⁻ 水解结合水电离出的 H⁺', '碳酸钠是强碱', '溶液吸收了空气中的 CO₂'], a: 1, exp: 'CO₃²⁻ 是弱酸根，水解消耗 H⁺ 使 c(OH⁻) 增大，溶液显碱性；Na⁺ 不水解。' },
  { id: 'c49', sub: 'chem', grade: '高中', ch: '化学反应速率', type: 'choice', q: '下列措施能加快化学反应速率的是', opts: ['降低温度', '减小反应物浓度', '升高温度', '增大容器体积'], a: 2, exp: '升温使活化分子百分数增大，速率加快；减小浓度或增大体积相当于稀释，速率减慢。' },
  { id: 'c50', sub: 'chem', grade: '高中', ch: '化学平衡', type: 'choice', q: '对于有气体参加的可逆反应，增大压强时平衡一般向', opts: ['气体分子数增多的方向移动', '气体分子数减少的方向移动', '不移动', '先左后右'], a: 1, exp: '勒沙特列原理：增大压强，平衡向气体分子数减少（压强减小）的方向移动。' },
  { id: 'c51', sub: 'chem', grade: '高中', ch: '同分异构', type: 'choice', q: '丁烷（C₄H₁₀）的同分异构体有', opts: ['1 种', '2 种', '3 种', '4 种'], a: 1, exp: '正丁烷与异丁烷（2-甲基丙烷）两种；再多一个碳就要考虑支链位置是否等价。' },
  { id: 'c52', sub: 'chem', grade: '高中', ch: '乙醇', type: 'choice', q: '乙醇与金属钠反应放出的气体是', opts: ['氧气', '氢气', '二氧化碳', '乙烷'], a: 1, exp: '乙醇羟基上的氢被钠置换，2CH₃CH₂OH + 2Na → 2CH₃CH₂ONa + H₂↑。' },
  { id: 'c53', sub: 'chem', grade: '高中', ch: '酯化反应', type: 'judge', q: '乙酸与乙醇的酯化反应需要浓硫酸作催化剂并加热。', a: true, exp: '浓硫酸既催化又吸水，促使平衡向生成乙酸乙酯的方向移动；反应需加热。' },
  { id: 'c54', sub: 'chem', grade: '高中', ch: '苯', type: 'choice', q: '关于苯的说法正确的是', opts: ['能使酸性高锰酸钾溶液褪色', '是单双键交替的结构，易加成', '不能使酸性高锰酸钾溶液褪色，易取代', '属于饱和烃'], a: 2, exp: '苯环中六个碳碳键完全相同，是介于单双键之间的特殊键，故不使高锰酸钾褪色，主要发生取代。' },
  { id: 'c55', sub: 'chem', grade: '高中', ch: '电解质', type: 'mul', q: '下列物质属于强电解质的是（多选）', opts: ['氯化钠', '盐酸', '氢氧化钠', '醋酸'], a: [0, 2], exp: '强电解质在水中完全电离：NaCl、NaOH 是；醋酸是弱电解质，盐酸是混合物（不是电解质）。' },
  { id: 'c56', sub: 'chem', grade: '高中', ch: '氧化还原', type: 'mul', q: '下列反应属于氧化还原反应的是（多选）', opts: ['Fe + CuSO₄ → FeSO₄ + Cu', '2H₂ + O₂ → 2H₂O', 'NaOH + HCl → NaCl + H₂O', 'CaCO₃ → CaO + CO₂↑'], a: [0, 1], exp: '只有元素化合价发生变化的才是氧化还原反应；酸碱中和与碳酸钙分解都没有化合价变化。' },
  { id: 'c57', sub: 'chem', grade: '高中', ch: '溶液酸碱性', type: 'judge', q: '常温下，pH 小于 7 的溶液一定显酸性。', a: true, exp: '常温 Kw = 1×10⁻¹⁴，pH < 7 即 c(H⁺) > c(OH⁻)，溶液显酸性；高温下中性 pH 会小于 7，需注意条件。' },
  { id: 'c58', sub: 'chem', grade: '高中', ch: '活化能', type: 'judge', q: '其他条件相同时，反应的活化能越小，反应速率越快。', a: true, exp: '活化能小意味着更多分子能达到活化状态，单位时间内有效碰撞多，速率快；催化剂正是通过降低活化能起作用。' },
  { id: 'c59', sub: 'chem', grade: '高中', ch: '分散系', type: 'judge', q: '胶体分散质粒子直径在 1～100 nm 之间，能产生丁达尔效应。', a: true, exp: '这是胶体的粒径范围与特征现象，可用来区分胶体和溶液。' },
  { id: 'c60', sub: 'chem', grade: '高中', ch: '同系物', type: 'judge', q: '乙烯和环丙烷互为同系物。', a: false, exp: '同系物要求结构相似、组成相差若干个 CH₂；乙烯是链状含双键，环丙烷是环状，结构不同，不是同系物。' },

  /* ---------- 题库扩容第一批：物理 +40 ---------- */
  { id: 'p21', sub: 'phy', grade: '初中', ch: '电流', type: 'choice', q: '物理学中规定电流的方向是', opts: ['正电荷定向移动的方向', '负电荷定向移动的方向', '电子移动的方向', '导体两端电压的方向'], a: 0, exp: '规定正电荷定向移动的方向为电流方向；金属导体中实际移动的是电子，方向与电流方向相反。' },
  { id: 'p22', sub: 'phy', grade: '初中', ch: '电阻', type: 'choice', q: '同种材料、横截面积相同的两根导线，长度越长电阻', opts: ['越大', '越小', '不变', '先大后小'], a: 0, exp: 'R = ρL/S，材料与横截面积相同时电阻与长度成正比。' },
  { id: 'p23', sub: 'phy', grade: '初中', ch: '电能表', type: 'choice', q: '电能表的示数单位是', opts: ['W', 'kW', 'kW·h', 'A'], a: 2, exp: 'kW·h（度）是电能的单位，1 kW·h = 3.6×10⁶ J；W 和 kW 是功率单位。' },
  { id: 'p24', sub: 'phy', grade: '初中', ch: '电功', type: 'choice', q: '计算电流做功的公式是', opts: ['W = UI', 'W = UIt', 'W = U/I', 'W = I²/T'], a: 1, exp: 'W = UIt，与电功率 P = UI 相差一个时间因子 t；纯电阻还可写成 W = I²Rt = U²t/R。' },
  { id: 'p25', sub: 'phy', grade: '初中', ch: '串联电路', type: 'choice', q: '5 Ω 与 10 Ω 的两个电阻串联，总电阻是', opts: ['5 Ω', '10 Ω', '15 Ω', '3.3 Ω'], a: 2, exp: '串联总电阻等于各电阻之和 R = R₁ + R₂ = 15 Ω。' },
  { id: 'p26', sub: 'phy', grade: '初中', ch: '磁场', type: 'judge', q: '磁感线是为了形象描述磁场而假想的曲线，实际并不存在。', a: true, exp: '磁感线是模型工具，磁体外部由 N 极指向 S 极，内部由 S 极回到 N 极，永不相交。' },
  { id: 'p27', sub: 'phy', grade: '初中', ch: '电磁感应', type: 'choice', q: '产生感应电流的条件是', opts: ['导体在磁场中静止', '闭合电路的一部分导体做切割磁感线运动', '电路断开且导体运动', '磁场越强越好，与运动无关'], a: 1, exp: '必须是闭合电路的一部分导体做切割磁感线运动（或穿过回路的磁通量发生变化）。' },
  { id: 'p28', sub: 'phy', grade: '初中', ch: '安全用电', type: 'choice', q: '保险丝应选用', opts: ['电阻大、熔点低的材料', '电阻小、熔点高的材料', '电阻和熔点都极高的材料', '与铜导线相同的材料'], a: 0, exp: '电流过大时保险丝因 Q = I²Rt 发热多而先熔断，故需电阻较大、熔点较低；不能用铜丝代替。' },
  { id: 'p29', sub: 'phy', grade: '初中', ch: '短路', type: 'judge', q: '发生短路时，电路中电流会变得很大。', a: true, exp: '短路处电阻极小，I = U/R 急剧增大，会烧坏电源和导线，所以必须装保险丝或空气开关。' },
  { id: 'p30', sub: 'phy', grade: '初中', ch: '电表读数', type: 'choice', q: '电压表使用 0～3 V 量程时，每一小格代表', opts: ['0.02 V', '0.1 V', '0.2 V', '0.5 V'], a: 1, exp: '0～3 V 量程共 30 个小格，3 V ÷ 30 = 0.1 V/格；改用 0～15 V 量程时每小格 0.5 V。' },
  { id: 'p31', sub: 'phy', grade: '初中', ch: '额定功率', type: 'choice', q: '小灯泡的实际电压低于额定电压时，它的实际功率', opts: ['大于额定功率', '等于额定功率', '小于额定功率', '与电压无关'], a: 2, exp: 'P = U²/R（近似），电压降低则实际功率减小，灯变暗；只有等于额定电压时才达到额定功率。' },
  { id: 'p32', sub: 'phy', grade: '初中', ch: '串并联', type: 'choice', q: '两个不同规格的灯泡串联，哪个更亮', opts: ['电阻大的更亮', '电阻小的更亮', '一样亮', '无法判断'], a: 0, exp: '串联电流相同，P = I²R，电阻大的实际功率大、更亮；并联时则是电阻小的更亮。' },
  { id: 'p33', sub: 'phy', grade: '初中', ch: '家庭电路', type: 'choice', q: '辨别家庭电路中火线与零线应使用', opts: ['试电笔', '电流表', '电压表', '电能表'], a: 0, exp: '用试电笔接触导线，氖管发光的是火线；使用时手要接触笔尾金属体，不能碰笔尖。' },
  { id: 'p34', sub: 'phy', grade: '初中', ch: '安全用电', type: 'judge', q: '人站在干燥的木凳上单手接触火线，通常不会发生触电事故。', a: true, exp: '触电需要电流通过人体形成回路；站在绝缘体上单手接触火线没有回路，电流极小。但绝不能因此去尝试。' },
  { id: 'p35', sub: 'phy', grade: '初中', ch: '电荷', type: 'judge', q: '同种电荷相互排斥，异种电荷相互吸引。', a: true, exp: '这是电荷间相互作用的基本规律，也是验电器的工作原理。' },
  { id: 'p36', sub: 'phy', grade: '初中', ch: '导体与绝缘体', type: 'mul', q: '下列物体属于导体的有（多选）', opts: ['铜丝', '石墨', '食盐水', '橡胶'], a: [0, 1, 2], exp: '金属、石墨、酸碱盐溶液中有可自由移动的电荷，是导体；橡胶、玻璃、干燥木头是绝缘体。' },
  { id: 'p37', sub: 'phy', grade: '初中', ch: '安全用电', type: 'mul', q: '下列做法符合安全用电原则的是（多选）', opts: ['不用湿手触摸开关', '家用电器的金属外壳接地', '同一插座上接入过多大功率电器', '用铜丝代替熔断的保险丝'], a: [0, 1], exp: '湿手导电、外壳不接地易触电，故前两项正确；超负荷会过热起火，铜丝不熔断失去保护作用。' },
  { id: 'p38', sub: 'phy', grade: '初中', ch: '电流', type: 'judge', q: '在电源外部，电流从电源正极经用电器流向负极。', a: true, exp: '外电路中电流由正极流向负极，电源内部则由负极流向正极，形成闭合回路。' },
  { id: 'p39', sub: 'phy', grade: '初中', ch: '欧姆定律', type: 'judge', q: '导体的电阻跟它两端的电压成正比，跟通过的电流成反比。', a: false, exp: 'R = U/I 只是测量式，电阻由材料、长度、横截面积和温度决定，与电压电流无关。' },
  { id: 'p40', sub: 'phy', grade: '初中', ch: '电功率', type: 'judge', q: '用电器的电功率越大，消耗的电能一定越多。', a: false, exp: 'W = Pt，电能还取决于通电时间；功率大但时间短，电能可能很少。' },
  { id: 'p41', sub: 'phy', grade: '高中', ch: '电动势', type: 'choice', q: '电源电动势表征的是', opts: ['电源把其他形式的能转化为电能的本领', '电源内部的热功率', '电路中的电流大小', '外电路的电压'], a: 0, exp: '电动势 E 等于非静电力把 1 C 正电荷从负极移到正极所做的功，由电源本身决定。' },
  { id: 'p42', sub: 'phy', grade: '高中', ch: '闭合电路', type: 'choice', q: '电源有内阻时，路端电压 U 与电动势 E 的关系是', opts: ['U = E + Ir', 'U = E − Ir', 'U = E', 'U = Ir − E'], a: 1, exp: '内阻上要分掉 Ir 的电压，因此路端电压 U = E − Ir，电流越大路端电压越低。' },
  { id: 'p43', sub: 'phy', grade: '高中', ch: '串联分压', type: 'choice', q: '两个电阻串联，R₁ : R₂ = 1 : 2，则 U₁ : U₂ 为', opts: ['1 : 2', '2 : 1', '1 : 1', '1 : 4'], a: 0, exp: '串联电流相同，U = IR，故电压与电阻成正比，1 : 2。' },
  { id: 'p44', sub: 'phy', grade: '高中', ch: '并联分流', type: 'choice', q: '两个电阻并联，通过它们的电流与电阻的关系是', opts: ['与电阻成正比', '与电阻成反比', '与电阻无关', '与电阻的平方成正比'], a: 1, exp: '并联电压相同，I = U/R，故电流与电阻成反比，电阻小的支路电流大。' },
  { id: 'p45', sub: 'phy', grade: '高中', ch: '电桥', type: 'judge', q: '惠斯通电桥平衡时，检流计中无电流通过。', a: true, exp: '平衡条件为对臂电阻乘积相等（R₁R₄ = R₂R₃），此时桥臂两端电势相等，检流计电流为零。' },
  { id: 'p46', sub: 'phy', grade: '高中', ch: '电容器', type: 'choice', q: '直流电路达到稳定后，电容器相当于', opts: ['断路', '短路', '一个电阻', '一个电源'], a: 0, exp: '电容器两极板间是绝缘介质，直流稳定后不再有充电电流，相当于断路，两端电压等于所并联部分的电压。' },
  { id: 'p47', sub: 'phy', grade: '高中', ch: '电感', type: 'judge', q: '电感线圈对交流电有阻碍作用，频率越高阻碍作用越明显。', a: true, exp: '感抗 XL = 2πfL，与频率成正比，所以电感有“通直流、阻交流”的特性。' },
  { id: 'p48', sub: 'phy', grade: '高中', ch: '交流电', type: 'choice', q: '我国家庭电路电压峰值为 311 V，其有效值约为', opts: ['110 V', '220 V', '311 V', '440 V'], a: 1, exp: '有效值 = 峰值 ÷ √2 = 311 ÷ 1.414 ≈ 220 V，这也是我们常说的 220 V。' },
  { id: 'p49', sub: 'phy', grade: '高中', ch: '变压器', type: 'choice', q: '理想变压器原副线圈的电压之比等于', opts: ['匝数之比', '匝数之比的平方', '电流之比', '匝数之比的倒数'], a: 0, exp: 'U₁/U₂ = n₁/n₂，而电流与匝数成反比（理想变压器）。' },
  { id: 'p50', sub: 'phy', grade: '高中', ch: '电阻定律', type: 'choice', q: '导体电阻的决定式是', opts: ['R = U/I', 'R = ρL/S', 'R = P/I²', 'R = U²/P'], a: 1, exp: 'R = ρL/S 才是决定式，ρ 与材料、温度有关；R = U/I 只是定义（测量）式。' },
  { id: 'p51', sub: 'phy', grade: '高中', ch: '电表改装', type: 'choice', q: '把小量程电流表改装成电压表，应该', opts: ['串联一个大电阻', '并联一个大电阻', '串联一个小电阻', '并联一个小电阻'], a: 0, exp: '串联大电阻分压，使表头满偏时总电压达到所需量程；并联电阻则是改装成大量程电流表（分流）。' },
  { id: 'p52', sub: 'phy', grade: '高中', ch: '多用电表', type: 'judge', q: '欧姆挡的刻度是不均匀的，测量时指针指在中值附近读数最准。', a: true, exp: '欧姆挡刻度左密右疏、反向标度，中值附近相对误差最小，所以选挡要让指针落在中值附近。' },
  { id: 'p53', sub: 'phy', grade: '高中', ch: '非纯电阻', type: 'choice', q: '电动机正常工作时，消耗的电能 W 与产生的热量 Q 的关系是', opts: ['W = Q', 'W > Q', 'W < Q', '无法比较'], a: 1, exp: '电动机把大部分电能转化为机械能，只有一部分因线圈电阻发热，故 W > Q；此时不能用 U = IR 求电流。' },
  { id: 'p54', sub: 'phy', grade: '高中', ch: '焦耳定律', type: 'judge', q: '对纯电阻电路，Q = UIt = U²t/R 都成立。', a: true, exp: '纯电阻电路中电能全部转化为内能，W = Q，各种等价形式都成立；非纯电阻只能用 Q = I²Rt。' },
  { id: 'p55', sub: 'phy', grade: '高中', ch: '欧姆定律', type: 'mul', q: '关于欧姆定律 I = U/R，下列说法正确的是（多选）', opts: ['适用于金属导体', '适用于电解液导电', '对气体导电也普遍适用', '要求导体温度基本不变'], a: [0, 1, 3], exp: '欧姆定律适用于线性（电阻恒定）导体，金属和电解液满足；气体导电与二极管等非线性元件不遵循。' },
  { id: 'p56', sub: 'phy', grade: '高中', ch: '串并联', type: 'mul', q: '关于串并联电路，下列说法正确的是（多选）', opts: ['串联电路总电阻等于各电阻之和', '并联电路总电阻小于任一支路电阻', '串联电路各电阻两端电压相等', '并联电路总电流等于各支路电流之和'], a: [0, 1, 3], exp: '串联电压按电阻比例分配（不一定相等），并联各支路电压相等、电流相加，总电阻小于最小支路电阻。' },
  { id: 'p57', sub: 'phy', grade: '高中', ch: '电源效率', type: 'judge', q: '电源的效率 η = U/E，外电阻越大效率越高。', a: true, exp: 'η = P出/P总 = UI/EI = U/E；外电阻增大时 U 升高、效率提高，但输出功率不一定最大。' },
  { id: 'p58', sub: 'phy', grade: '高中', ch: '变压器', type: 'judge', q: '变压器既能改变交流电压，也能改变交流电的频率。', a: false, exp: '变压器只能改变电压和电流，频率由电源决定，不因线圈匝数改变。' },
  { id: 'p59', sub: 'phy', grade: '高中', ch: '安培力', type: 'judge', q: '判断通电导线在磁场中所受安培力的方向用左手定则。', a: true, exp: '伸开左手，让磁感线穿入掌心、四指指电流方向，拇指所指即安培力方向；运动电荷用右手定则判感应电流。' },
  { id: 'p60', sub: 'phy', grade: '高中', ch: '交流电', type: 'judge', q: '正弦交流电的平均值等于它的有效值。', a: false, exp: '有效值按发热效果定义为峰值的 1/√2，平均值（半周期）为峰值的 2/π，两者不相等。' },

  /* ---------- v5.23 新增：填空题（每空给同义答案，命中任一即算对） ---------- */
  { id: 'c61', sub: 'chem', grade: '初中', ch: '空气', type: 'fill', q: '空气中体积分数最大的气体是 ______（填名称）。', blanks: ['气体'], a: [['氮气', 'N2', 'N₂']], exp: '空气按体积分数约为氮气 78%、氧气 21%，最大的是氮气。' },
  { id: 'c62', sub: 'chem', grade: '初中', ch: '水的组成', type: 'fill', q: '电解水时，正极产生的气体是 ______，负极产生的气体是 ______。', blanks: ['正极', '负极'], a: [['氧气', 'O2', 'O₂'], ['氢气', 'H2', 'H₂']], exp: '电解水“正氧负氢”，体积比约 1 : 2，可分别用带火星木条与点燃法检验。' },
  { id: 'c63', sub: 'chem', grade: '初中', ch: '化学式', type: 'fill', q: '二氧化碳的化学式是 ______，碳酸钙的化学式是 ______。', blanks: ['二氧化碳', '碳酸钙'], a: [['CO2', 'CO₂'], ['CaCO3', 'CaCO₃']], exp: 'CO₂ 中碳 +4 价、氧 −2 价；CaCO₃ 由 Ca²⁺ 与 CO₃²⁻ 按 1 : 1 组成。' },
  { id: 'c64', sub: 'chem', grade: '初中', ch: '溶液酸碱性', type: 'fill', q: 'pH = 7 的溶液呈 ______ 性；pH < 7 的溶液呈 ______ 性。', blanks: ['pH=7', 'pH<7'], a: [['中性', '中'], ['酸性', '酸']], exp: '常温下 pH 与酸碱性的对应：< 7 酸性、= 7 中性、> 7 碱性。' },
  { id: 'c65', sub: 'chem', grade: '高中', ch: '电解质', type: 'fill', q: '强电解质在水中 ______ 电离，弱电解质在水中 ______ 电离。', blanks: ['强电解质', '弱电解质'], a: [['完全', '全部', '彻底'], ['部分', '不完全']], exp: '强电解质（强酸、强碱、大部分盐）完全电离；弱电解质只有一部分分子电离，溶液中存在电离平衡。' },
  { id: 'p61', sub: 'phy', grade: '初中', ch: '家庭电路', type: 'fill', q: '我国家庭电路的电压是 ______ V。', blanks: ['电压'], a: [['220', '220V', '220 V']], exp: '我国家庭电路为 220 V；36 V 及以下才是安全电压。' },
  { id: 'p62', sub: 'phy', grade: '初中', ch: '电能表', type: 'fill', q: '1 kW·h = ______ J。', blanks: ['换算'], a: [['3600000', '3.6×106', '3.6*10^6', '3.6e6', '3.6×10^6', '3600000J', '3600000 J']], exp: '1 kW·h = 1000 W × 3600 s = 3.6×10⁶ J。' },
  { id: 'p63', sub: 'phy', grade: '初中', ch: '电表读数', type: 'fill', q: '电压表使用 0～3 V 量程时，每一小格代表 ______ V。', blanks: ['分度值'], a: [['0.1', '0.1V', '0.1 V']], exp: '0～3 V 共 30 小格，3 ÷ 30 = 0.1 V/格；0～15 V 量程则是 0.5 V/格。' },
  { id: 'p64', sub: 'phy', grade: '初中', ch: '电阻', type: 'fill', q: '电阻的国际单位是 ______（填名称或符号）。', blanks: ['单位'], a: [['欧姆', '欧', 'Ω', 'ohm']], exp: '电阻单位是欧姆，符号 Ω；1 kΩ = 10³ Ω，1 MΩ = 10⁶ Ω。' },
  { id: 'p65', sub: 'phy', grade: '初中', ch: '并联电路', type: 'fill', q: '并联电路中各支路两端的电压 ______（填“相等”或“不等”）。', blanks: ['电压关系'], a: [['相等', '相同', '一样']], exp: '并联各支路接在同一对节点上，电压相等；电流才按各支路电阻分配。' },

  /* ---------- v5.23 新增：计算题（按数值容差判分，单位可不写） ---------- */
  { id: 'c66', sub: 'chem', grade: '高中', ch: '物质的量', type: 'calc', q: '2 mol 水的质量是多少克？（H₂O 的摩尔质量 18 g/mol）', a: 36, tol: 0.5, unit: 'g', exp: 'm = nM = 2 mol × 18 g/mol = 36 g。' },
  { id: 'c67', sub: 'chem', grade: '初中', ch: '化学方程式', type: 'calc', q: '10 g 碳酸钙完全分解，生成二氧化碳多少克？（CaCO₃ 相对分子质量 100，CO₂ 44）', a: 4.4, tol: 0.2, unit: 'g', exp: 'CaCO₃ → CaO + CO₂↑，100 g 生成 44 g，按比例 10 g 生成 4.4 g。' },
  { id: 'c68', sub: 'chem', grade: '初中', ch: '溶液配制', type: 'calc', q: '配制 250 g 质量分数为 8% 的氯化钠溶液，需氯化钠多少克？', a: 20, tol: 0.2, unit: 'g', exp: '溶质质量 = 250 g × 8% = 20 g，另需水 230 g。' },
  { id: 'c69', sub: 'chem', grade: '高中', ch: '溶液酸碱性', type: 'calc', q: '0.001 mol/L 盐酸溶液的 pH 是多少？', a: 3, tol: 0.05, unit: '', exp: '盐酸完全电离，c(H⁺) = 0.001 = 10⁻³ mol/L，pH = −lg10⁻³ = 3。' },
  { id: 'c70', sub: 'chem', grade: '高中', ch: '中和反应', type: 'calc', q: '25 mL 0.2 mol/L NaOH 溶液与 0.1 mol/L 盐酸恰好完全中和，需要盐酸多少 mL？', a: 50, tol: 0.6, unit: 'mL', exp: 'n(NaOH) = 0.025 L × 0.2 mol/L = 0.005 mol，等物质的量反应，V(HCl) = 0.005 ÷ 0.1 = 0.05 L = 50 mL。' },
  { id: 'p66', sub: 'phy', grade: '初中', ch: '欧姆定律', type: 'calc', q: '电阻 10 Ω 两端电压 5 V，通过它的电流是多少安？', a: 0.5, tol: 0.01, unit: 'A', exp: 'I = U/R = 5 V ÷ 10 Ω = 0.5 A。' },
  { id: 'p67', sub: 'phy', grade: '初中', ch: '并联电路', type: 'calc', q: '两个 10 Ω 电阻并联后接在 3 V 电源上，干路电流是多少安？', a: 0.6, tol: 0.01, unit: 'A', exp: '并联总电阻 5 Ω，干路电流 I = U/R = 3 ÷ 5 = 0.6 A（也可两支路 0.3 A 相加）。' },
  { id: 'p68', sub: 'phy', grade: '初中', ch: '电功率', type: 'calc', q: '标有“2.5 V 0.25 A”的小灯泡，额定功率是多少瓦？', a: 0.625, tol: 0.01, unit: 'W', exp: 'P = UI = 2.5 V × 0.25 A = 0.625 W。' },
  { id: 'p69', sub: 'phy', grade: '高中', ch: '闭合电路', type: 'calc', q: '电源电动势 6 V、内阻 1 Ω，外接 5 Ω 电阻，电路中的电流是多少安？', a: 1, tol: 0.02, unit: 'A', exp: 'I = E/(R + r) = 6 ÷ (5 + 1) = 1 A，此时路端电压 U = E − Ir = 5 V。' },
  { id: 'p70', sub: 'phy', grade: '高中', ch: '焦耳定律', type: 'calc', q: '2 A 的电流通过 5 Ω 的电阻 1 min，产生多少焦耳的热量？', a: 1200, tol: 10, unit: 'J', exp: 'Q = I²Rt = 2² × 5 × 60 = 1200 J。' },

  /* ---------- v5.23 新增：实验探究题（按要点命中比例给分，不要求字句雷同） ---------- */
  { id: 'c71', sub: 'chem', grade: '初中', ch: '二氧化碳', type: 'exp', q: '要检验一瓶无色气体是不是二氧化碳，写出你的操作步骤和应观察到的现象。', keys: [['澄清石灰水', '石灰水'], ['变浑浊', '浑浊', '白色沉淀', '沉淀']], need: 2, exp: '通入澄清石灰水：若石灰水变浑浊（生成碳酸钙白色沉淀），说明是二氧化碳。' },
  { id: 'c72', sub: 'chem', grade: '初中', ch: '金属锈蚀', type: 'exp', q: '设计一个对比实验，探究铁生锈是否需要水（写出两组条件与预期现象）。', keys: [['干燥', '干燥空气', '密闭', '油封', '无水', '隔绝水'], ['潮湿', '水', '湿', '湿润'], ['生锈', '锈', '锈蚀']], need: 3, exp: '一组放在干燥空气（或加油封隔绝水）中，另一组一半浸在水中；只有同时接触水和氧气的铁钉生锈，说明铁生锈需要水（也需要氧气）。' },
  { id: 'c73', sub: 'chem', grade: '初中', ch: '氧气制取', type: 'exp', q: '用过氧化氢溶液制氧气时，怎样让反应更快？又怎样检验收集到的气体是氧气？', keys: [['二氧化锰', '催化剂', 'MnO2', 'MnO₂'], ['带火星', '复燃', '火星']], need: 2, exp: '加入二氧化锰（催化剂）或适当升高温度、提高过氧化氢浓度可加快反应；用带火星的木条伸入集气瓶，木条复燃即为氧气。' },
  { id: 'c74', sub: 'chem', grade: '初中', ch: '实验操作', type: 'exp', q: '用 pH 试纸测定某溶液的 pH，写出规范操作。', keys: [['玻璃棒', '蘸'], ['试纸', '点滴', '滴在', '点在'], ['比色卡', '标准比色', '对比']], need: 3, exp: '把试纸放在玻璃片（或白瓷板）上，用玻璃棒蘸取待测液滴在试纸中部，半分钟内与标准比色卡对比读数；试纸不能预先润湿，也不能浸入待测液。' },
  { id: 'p71', sub: 'phy', grade: '初中', ch: '伏安法', type: 'exp', q: '伏安法测电阻时，滑动变阻器有什么作用？应该怎样接入电路？', keys: [['保护', '限流'], ['改变', '调节', '多次测量', '改变电压', '改变电流'], ['一上一下', '上下', '串联']], need: 3, exp: '作用：保护电路、改变待测电阻两端电压以便多次测量求平均；接法：串联在电路中，必须“一上一下”接两个接线柱，闭合开关前把阻值调到最大。' },
  { id: 'p72', sub: 'phy', grade: '初中', ch: '串联电路', type: 'exp', q: '探究串联电路中电流的规律，写出你的测量方案与结论。', keys: [['电流表', '安培表'], ['串联', '接入'], ['各处', '处处', '相等'], ['不同规格', '多次', '换']], need: 3, exp: '把电流表分别串联在电路的不同位置（电源正极与灯泡之间、两灯之间、电源负极与灯泡之间），换用不同规格灯泡多次测量，结论是串联电路中电流处处相等。' },
  { id: 'p73', sub: 'phy', grade: '初中', ch: '电阻', type: 'exp', q: '要研究影响导体电阻大小的因素，应怎样设计实验？', keys: [['控制变量'], ['长度'], ['横截面积', '粗细'], ['材料']], need: 3, exp: '用控制变量法：同材料同粗细改变长度、同材料同长度改变横截面积、同粗细同长度换材料，分别比较电流（或电阻）大小，结论是 R 与长度成正比、与横截面积成反比，并与材料、温度有关。' },
  { id: 'p74', sub: 'phy', grade: '初中', ch: '额定功率', type: 'exp', q: '怎样测量小灯泡的额定功率？写出主要步骤与计算公式。', keys: [['额定电压', '2.5'], ['电流表', '读'], ['P=UI', 'UI', '相乘', '乘积']], need: 3, exp: '按电路图连接（滑动变阻器一上一下、电流表串联、电压表并联在灯两端），调节滑片使电压表示数等于额定电压，读出此时电流表的示数 I，用 P = UI 算出额定功率。' }
];

/* ---------- 配平题并入题库（v5.70）：balance.js 的 24 道方程式配平，按系数向量判分 ---------- */
/* 化学式里紧跟字母/右括号的数字转成下角标（Fe2O3 → Fe₂O₃，Ca(OH)2 → Ca(OH)₂） */
export const BAL_NICE = f => String(f).replace(/([A-Za-z)])(\d+)/g, (m, a, n) => a + n.replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[+d]));
BALQ.forEach((b, i) => {
  const eqL = b.L.map(BAL_NICE).join(' + '), eqR = b.R.map(BAL_NICE).join(' + ');
  const n = b.L.length + b.R.length;
  QB.push({
    id: 'b' + i, sub: 'chem', grade: '初中', ch: '化学方程式配平', type: 'balance',
    lv: b.lv === '挑战' ? 3 : (b.lv === '进阶' ? 2 : 1),
    q: `配平化学方程式：${eqL} → ${eqR}`,
    bl: { L: b.L.slice(), R: b.R.slice(), ans: b.ans.slice() },
    blanks: Array.from({ length: n }, (_, k) => (k < b.L.length ? BAL_NICE(b.L[k]) : BAL_NICE(b.R[k - b.L.length]))),
    exp: b.tip
  });
});

/* 配平判分：系数个数对、全部为正整数、且恰好等于最简整数比才算满分；
   成比例但不是最简（如 2,4,2 对 1,2,1）给一半分，个数不对或空缺记 0 */
function qzBalRate(q, mine) {
  const ans = (q.bl && q.bl.ans) || [];
  const arr = (Array.isArray(mine) ? mine : String(mine == null ? '' : mine).split(/[,，\s]+/))
    .map(v => +String(v).trim());
  if (!ans.length || arr.length !== ans.length) return 0;
  if (arr.some(v => !isFinite(v) || v <= 0 || Math.round(v) !== v)) return 0;
  if (ans.every((v, i) => v === arr[i])) return 1;
  const g = arr.reduce((a, b) => (b ? (function gcd(x, y) { return y ? gcd(y, x % y) : x; })(a, b) : a), arr[0]);
  if (g > 1 && ans.every((v, i) => v === arr[i] / g)) return 0.5;
  return 0;
}

export const QZ = {  sub: 'chem', grade: '初中', count: 10, ch: 'all', lv: 'all',
  paper: null, papers: [], classes: [], cid: 0, pid: 0, tab: 'gen',
  bsub: 'all', bgrade: 'all', btype: 'all', bch: 'all', blv: 'all', kw: ''
};

const qzClone = o => JSON.parse(JSON.stringify(o));

/* 难度标注：按题型与学段给的启发式（判断=1、初中单选/填空=1、高中单选/填空与初中多选=2、高中多选/计算/实验探究=3） */
const QZ_LV_SEED = { judge: 1, choice: 2, fill: 2, mul: 3, calc: 3, exp: 3 };
QB.forEach(q => {
  if (q.lv) return;
  let lv = QZ_LV_SEED[q.type] || 2;
  if (lv === 2 && q.grade === '初中') lv = 1;
  if (q.type === 'mul' && q.grade === '初中') lv = 2;
  q.lv = lv;
});
export const QZ_LV = { 1: '基础', 2: '理解', 3: '综合' };

/* 当前学科/学段下出现过的章节（给组卷与题库的章节筛选用） */
export function qzChapters(sub, grade) {
  const out = [];
  QB.forEach(q => {
    if (sub && sub !== 'all' && q.sub !== sub) return;
    if (grade && grade !== 'all' && q.grade !== grade) return;
    if (out.indexOf(q.ch) < 0) out.push(q.ch);
  });
  return out;
}

/* 文本归一化：全角转半角、下标数字还原、去空格与标点，便于判填空与要点 */
const qzSquash = s => String(s == null ? '' : s)
  .replace(/[０-９Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
  .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, c => String(c.charCodeAt(0) - 0x2080))
  .toLowerCase()
  .replace(/[^0-9a-z\u4e00-\u9fa5.×^*]/g, '');

/* 计算题取数：支持 “0.5”“0.5 A”“3.6×10^6”“1.2e6” */
export function qzNum(v) {
  if (typeof v === 'number') return v;
  const s = String(v == null ? '' : v).replace(/，/g, ',').replace(/\s/g, '');
  let m = s.match(/^(-?\d+(?:\.\d+)?)[×x*]10\^?(-?\d+)$/i);
  if (m) return +m[1] * Math.pow(10, +m[2]);
  m = s.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/i);
  return m ? parseFloat(m[0]) : NaN;
}

/* 得分率 0~1：客观题 0/1；填空按空；计算按容差；实验探究按要点命中比例 */
export function qzScoreRate(q, mine) {
  if (!q || mine === undefined || mine === null || mine === '') return 0;
  if (q.type === 'balance') return qzBalRate(q, mine);
  if (q.type === 'fill') {
    const arr = Array.isArray(mine) ? mine : [mine];
    const n = (q.a || []).length || 1;
    let hit = 0;
    for (let i = 0; i < n; i++) {
      const got = qzSquash(arr[i]);
      if (!got) continue;
      const alts = (q.a[i] || []).map(qzSquash);
      if (alts.some(x => x === got || (x.length > 1 && got.indexOf(x) >= 0))) hit++;
    }
    return hit / n;
  }
  if (q.type === 'calc') {
    const v = qzNum(mine);
    if (!isFinite(v)) return 0;
    const tol = q.tol != null ? q.tol : Math.max(Math.abs(q.a) * 0.02, 0.005);
    return Math.abs(v - q.a) <= tol + 1e-9 ? 1 : 0;
  }
  if (q.type === 'exp') {
    const txt = qzSquash(mine);
    if (txt.length < 2) return 0;
    const keys = q.keys || [];
    const need = Math.min(q.need || keys.length, keys.length) || 1;
    let hit = 0;
    keys.forEach(k => { if (k.some(w => txt.indexOf(qzSquash(w)) >= 0)) hit++; });
    return Math.min(1, hit / need);
  }
  if (Array.isArray(q.a)) return Array.isArray(mine) && mine.length === q.a.length && q.a.every(v => mine.indexOf(v) >= 0) ? 1 : 0;
  if (typeof q.a === 'boolean') return (!!mine === q.a) ? 1 : 0;
  return mine === q.a ? 1 : 0;
}
/* 是否完全正确（界面打勾用） */
export const qzOk = (q, mine) => qzScoreRate(q, mine) >= 0.999;

/* 正确答案的可读文本：单选 A. 选项 / 判断 正确|错误 / 多选 A、C / 填空逐空 / 计算给值与容差 / 探究给要点 */
export function qzAnsText(q) {
  if (!q) return '';
  if (q.type === 'balance') {
    const b = q.bl || { L: [], R: [], ans: [] };
    const co = (n) => (n === 1 ? '' : n);   /* 系数 1 在方程式里省略，但下面的系数串仍写全 */
    const L = b.L.map((f, i) => `${co(b.ans[i])}${BAL_NICE(f)}`).join(' + ');
    const R = b.R.map((f, i) => `${co(b.ans[b.L.length + i])}${BAL_NICE(f)}`).join(' + ');
    return `${L} → ${R}（系数 ${b.ans.join('、')}）`;
  }
  if (q.type === 'fill') return (q.a || []).map((alts, i) => `${(q.blanks && q.blanks[i]) || '第' + (i + 1) + '空'}：${alts[0]}`).join('；');
  if (q.type === 'calc') return `${q.a}${q.unit ? ' ' + q.unit : ''}（容差 ±${q.tol != null ? q.tol : 0.02}）`;
  if (q.type === 'exp') return '要点：' + (q.keys || []).map(k => k[0]).join('、') + `（答出 ${q.need} 个即可满分）`;
  if (Array.isArray(q.a)) return q.a.map(k => 'ABCD'[k]).join('、');
  if (typeof q.a === 'boolean') return q.a ? '正确' : '错误';
  return 'ABCD'[q.a] + '. ' + q.opts[q.a];
}
/* 题型中文名 */
export const QZ_TYPE = { choice: '单选', mul: '多选', judge: '判断', fill: '填空', calc: '计算', exp: '实验探究', balance: '配平' };

/* 组卷/题库的通用筛选器：学科、学段、章节、难度 */
function qzMatch(q, sub, grade, ch, lv) {
  if (sub && sub !== 'all' && q.sub !== sub) return false;
  if (grade && grade !== 'all' && q.grade !== grade) return false;
  if (ch && ch !== 'all' && q.ch !== ch) return false;
  if (lv && lv !== 'all' && String(q.lv) !== String(lv)) return false;
  return true;
}
export function qzPool() {
  return QB.filter(q => qzMatch(q, QZ.sub, QZ.grade, QZ.ch, QZ.lv));
}
export function qzCount(sub, grade) {
  return QB.filter(q => qzMatch(q, sub, grade, 'all', 'all')).length;
}
export function qzGenerate(opts) {
  const o = opts || {};
  const sub = o.sub || QZ.sub, grade = o.grade || QZ.grade;
  const ch = o.ch || QZ.ch, lv = o.lv || QZ.lv;
  const n = o.count || QZ.count;
  const pool = QB.filter(q => qzMatch(q, sub, grade, ch, lv));
  if (!pool.length) return null;
  const pick = pool.slice();
  for (let i = pick.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = pick[i]; pick[i] = pick[j]; pick[j] = t; }
  const ids = pick.slice(0, Math.min(n, pick.length)).map(q => q.id);
  QZ.pid += 1;
  const bits = [`${{ chem: '化学', phy: '物理', all: '综合' }[sub]}`, `${{ all: '全学段', 初中: '初中', 高中: '高中' }[grade]}`];
  if (ch && ch !== 'all') bits.push(ch);
  if (lv && lv !== 'all') bits.push(QZ_LV[lv] || ('难度' + lv));
  bits.push(`${ids.length} 题`);
  QZ.paper = {
    id: 'P' + Date.now().toString(36) + QZ.pid,
    title: bits.join(' · '),
    at: Date.now(), ids, answers: {}, submitted: false, score: 0, max: ids.length * 10
  };
  QZ.tab = 'paper';
  qzSaveLocal();
  return QZ.paper;
}
export function qzAnswer(qid, val) {
  if (!QZ.paper || QZ.paper.submitted) return false;
  QZ.paper.answers[qid] = val;
  return true;
}
export function qzGrade(paper) {
  const p = paper || QZ.paper;
  if (!p) return null;
  let right = 0, sum = 0;
  const detail = p.ids.map(id => {
    const q = QB.find(x => x.id === id);
    const mine = p.answers[id];
    const rate = qzScoreRate(q, mine);
    const ok = rate >= 0.999;
    if (ok) right++;
    sum += rate;
    return { id, q, mine, ok, rate, got: Math.round(rate * 10 * 100) / 100 };
  });
  return { right, total: p.ids.length, score: Math.round(sum * 10 * 100) / 100, max: p.ids.length * 10, detail };
}
export function qzSubmit() {
  if (!QZ.paper) return null;
  const g = qzGrade();
  QZ.paper.submitted = true;
  QZ.paper.score = g.score;
  qzSaveLocal();
  return g;
}
export function qzSavePaper() {
  if (!QZ.paper) return false;
  if (!QZ.papers.some(p => p.id === QZ.paper.id)) QZ.papers.unshift(qzClone(QZ.paper));
  else QZ.papers = QZ.papers.map(p => (p.id === QZ.paper.id ? qzClone(QZ.paper) : p));
  qzSaveLocal();
  return true;
}
export function qzLoadPaper(id) {
  const p = QZ.papers.find(x => x.id === id);
  if (!p) return null;
  QZ.paper = qzClone(p);
  QZ.tab = 'paper';
  return QZ.paper;
}
export function qzDelPaper(id) {
  QZ.papers = QZ.papers.filter(p => p.id !== id);
  qzSaveLocal();
  return true;
}
/* ---------- 班级 ---------- */
export function clsAdd(name) {
  const nm = (name || '').trim();
  if (!nm) return null;
  QZ.cid += 1;
  const c = { id: 'C' + QZ.cid, name: nm, students: [], assigns: [] };
  QZ.classes.push(c);
  qzSaveLocal();
  return c;
}
export function clsDel(id) {
  QZ.classes = QZ.classes.filter(c => c.id !== id);
  qzSaveLocal();
}
export function clsAddStudents(id, names) {
  const c = QZ.classes.find(x => x.id === id);
  if (!c) return 0;
  const arr = String(names || '').split(/[,，、\s]+/).filter(Boolean);
  let n = 0;
  arr.forEach(nm => {
    if (c.students.some(s => s.name === nm)) return;
    const stu = { id: 'S' + (c.students.length + 1) + '_' + Math.random().toString(36).slice(2, 5), name: nm, records: [] };
    /* 插班生要补上已布置作业的"未交"记录，否则应交数与作业数对不上 */
    c.assigns.forEach(a => stu.records.push({ assignId: a.id, title: a.title, score: null, max: 100, at: null, full: a.full || 100 }));
    c.students.push(stu);
    n++;
  });
  qzSaveLocal();
  return n;
}
export function clsAssign(classId, paper) {
  const c = QZ.classes.find(x => x.id === classId);
  const p = paper || QZ.paper;
  if (!c || !p) return null;
  const a = { id: 'A' + Date.now().toString(36), title: p.title, paperId: p.id, max: 100, full: p.ids.length * 10, at: Date.now() };
  c.assigns.push(a);
  c.students.forEach(s => s.records.push({ assignId: a.id, title: p.title, score: null, max: 100, at: null, full: a.full }));
  qzSaveLocal();
  return a;
}
export function clsRecord(classId, sid, score, assignId) {
  const c = QZ.classes.find(x => x.id === classId);
  if (!c) return false;
  const s = c.students.find(x => x.id === sid);
  if (!s) return false;
  /* 指定了作业就记那一次；否则记最早一次还没交的（保持旧行为） */
  let rec = assignId ? s.records.find(r => r.assignId === assignId) : null;
  if (!rec) rec = s.records.filter(r => r.score === null).pop() || s.records[s.records.length - 1];
  if (!rec) return false;
  rec.score = Math.max(0, Math.min(Math.round(+score || 0), rec.max || 100));
  rec.at = Date.now();
  qzSaveLocal();
  return true;
}
/* 某次作业的成绩表（供界面按作业分别录入/查看） */
export function clsAssignScores(classId, assignId) {
  const c = QZ.classes.find(x => x.id === classId);
  if (!c) return [];
  return c.students.map(s => {
    const r = s.records.find(x => x.assignId === assignId) || null;
    return { sid: s.id, name: s.name, score: r ? r.score : null, max: (r && r.max) || 100 };
  });
}
export function clsStats() {
  return QZ.classes.map(c => {
    const all = [];
    c.students.forEach(s => s.records.forEach(r => { if (r.score !== null) all.push(r.score / r.max); }));
    const avg = all.length ? all.reduce((a, b) => a + b, 0) / all.length : null;
    const done = c.students.reduce((n, s) => n + s.records.filter(r => r.score !== null).length, 0);
    const total = c.students.reduce((n, s) => n + s.records.length, 0);
    return { id: c.id, name: c.name, students: c.students.length, assigns: c.assigns.length, done, total, avg };
  });
}
/* 班级成绩导出为 CSV 文本（列：姓名/应交/已交/平均/最高/最低/各次作业…；末尾附班级汇总） */
export function clsCSV(classId) {
  const c = QZ.classes.find(x => x.id === classId) || QZ.classes[0];
  if (!c) return '';
  const titles = [];
  c.assigns.forEach(a => { if (titles.indexOf(a.title) < 0) titles.push(a.title); });
  const esc = v => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const rows = [];
  rows.push(['姓名', '应交', '已交', '平均分', '最高分', '最低分'].concat(titles).join(','));
  const allScores = [];
  c.students.forEach(s => {
    const scores = s.records.filter(r => r.score !== null).map(r => r.score);
    const pct = s.records.filter(r => r.score !== null).map(r => +(r.score / r.max * 100).toFixed(1));
    pct.forEach(v => allScores.push(v));
    const byTitle = {};
    s.records.forEach(r => { if (r.score !== null) byTitle[r.title] = r.score; });
    const avg = pct.length ? (pct.reduce((a, b) => a + b, 0) / pct.length).toFixed(1) : '';
    rows.push([s.name, s.records.length, pct.length, avg,
      pct.length ? Math.max.apply(null, pct).toFixed(1) : '',
      pct.length ? Math.min.apply(null, pct).toFixed(1) : '']
      .concat(titles.map(t => (byTitle[t] == null ? '' : byTitle[t]))).map(esc).join(','));
  });
  const done = allScores.length;
  const total = c.students.reduce((n, s) => n + s.records.length, 0);
  const avgAll = done ? (allScores.reduce((a, b) => a + b, 0) / done).toFixed(1) : '';
  const pass = done ? (allScores.filter(v => v >= 60).length / done * 100).toFixed(1) : '';
  rows.push('');
  rows.push(['班级', c.name].map(esc).join(','));
  rows.push(['人数', c.students.length].map(esc).join(','));
  rows.push(['作业数', titles.length].map(esc).join(','));
  rows.push(['已交 / 应交', done + ' / ' + total].map(esc).join(','));
  rows.push(['班级平均分', avgAll].map(esc).join(','));
  rows.push(['及格率(%)', pass].map(esc).join(','));
  rows.push(['最高分', done ? Math.max.apply(null, allScores).toFixed(1) : ''].map(esc).join(','));
  rows.push(['最低分', done ? Math.min.apply(null, allScores).toFixed(1) : ''].map(esc).join(','));
  return rows.join('\r\n');
}
/* ---------- 成绩多表导出（Excel 2003 XML，一个文件三个工作表；Excel / WPS 都能直接打开） ---------- */
const xesc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const xcell = (v, num) => {
  if (v === null || v === undefined || v === '') return '<Cell/>';
  return `<Cell><Data ss:Type="${num ? 'Number' : 'String'}">${num ? v : xesc(v)}</Data></Cell>`;
};
function xsheet(name, rows) {
  const body = rows.map(r => '<Row>' + r.map(c => (c && typeof c === 'object' ? xcell(c.v, c.n) : xcell(c, false))).join('') + '</Row>').join('');
  return `<Worksheet ss:Name="${xesc(name)}"><Table>${body}</Table></Worksheet>`;
}
/* 分数段分布：0-59 / 60-69 / 70-79 / 80-89 / 90-100（按百分制折算） */
export function clsDist(classId) {
  const c = QZ.classes.find(x => x.id === classId);
  const buckets = [['0-59', 0], ['60-69', 0], ['70-79', 0], ['80-89', 0], ['90-100', 0]];
  if (!c) return { buckets, n: 0 };
  let n = 0;
  c.students.forEach(s => s.records.forEach(r => {
    if (r.score === null) return;
    const p = r.score / (r.max || 100) * 100;
    n++;
    const i = p >= 90 ? 4 : p >= 80 ? 3 : p >= 70 ? 2 : p >= 60 ? 1 : 0;
    buckets[i][1]++;
  }));
  return { buckets, n };
}
export function clsXLS(classId) {
  const c = QZ.classes.find(x => x.id === classId) || QZ.classes[0];
  if (!c) return '';
  const titles = [];
  c.assigns.forEach(a => { if (titles.indexOf(a.title) < 0) titles.push(a.title); });
  /* 表 1：成绩单 */
  const s1 = [[{ v: '姓名', n: false }, '应交', '已交', '平均分', '最高分', '最低分'].map((h, i) => (i === 0 ? '姓名' : h)).concat(titles)];
  c.students.forEach(s => {
    const pct = s.records.filter(r => r.score !== null).map(r => +(r.score / r.max * 100).toFixed(1));
    const byTitle = {};
    s.records.forEach(r => { if (r.score !== null) byTitle[r.title] = +(r.score / r.max * 100).toFixed(1); });
    s1.push([s.name,
      { v: s.records.length, n: true }, { v: pct.length, n: true },
      pct.length ? { v: +(pct.reduce((a, b) => a + b, 0) / pct.length).toFixed(1), n: true } : '',
      pct.length ? { v: Math.max.apply(null, pct), n: true } : '',
      pct.length ? { v: Math.min.apply(null, pct), n: true } : ''
    ].concat(titles.map(t => (byTitle[t] == null ? '' : { v: byTitle[t], n: true }))));
  });
  /* 表 2：作业统计 */
  const s2 = [['作业', '应交', '已交', '平均分', '最高分', '最低分', '及格率(%)']];
  c.assigns.forEach(a => {
    const arr = c.students.map(s => s.records.find(r => r.assignId === a.id)).filter(r => r && r.score !== null)
      .map(r => +(r.score / (r.max || 100) * 100).toFixed(1));
    s2.push([a.title, { v: c.students.length, n: true }, { v: arr.length, n: true },
      arr.length ? { v: +(arr.reduce((x, y) => x + y, 0) / arr.length).toFixed(1), n: true } : '',
      arr.length ? { v: Math.max.apply(null, arr), n: true } : '',
      arr.length ? { v: Math.min.apply(null, arr), n: true } : '',
      arr.length ? { v: +(arr.filter(v => v >= 60).length / arr.length * 100).toFixed(1), n: true } : '']);
  });
  /* 表 3：分数段分布 */
  const d = clsDist(classId);
  const s3 = [['分数段', '人数', '占比(%)']];
  d.buckets.forEach(([k, v]) => s3.push([k, { v, n: true }, d.n ? { v: +(v / d.n * 100).toFixed(1), n: true } : '']));
  s3.push(['合计', { v: d.n, n: true }, d.n ? { v: 100, n: true } : '']);
  return '<?xml version="1.0"?>\n<?mso-application progid="Excel.Sheet"?>\n' +
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
    '<Styles><Style ss:ID="Default" ss:Name="Normal"><Alignment ss:Vertical="Center"/><Font ss:FontName="微软雅黑" ss:Size="11"/></Style></Styles>' +
    xsheet('成绩单', s1) + xsheet('作业统计', s2) + xsheet('分数分布', s3) + '</Workbook>';
}

/* ---------- 持久化 ---------- */
export function qzSaveLocal() {
  try {
    localStorage.setItem(QZ_KEY, JSON.stringify({
      papers: QZ.papers, classes: QZ.classes, cid: QZ.cid,
      sub: QZ.sub, grade: QZ.grade, count: QZ.count, ch: QZ.ch, lv: QZ.lv,
      bsub: QZ.bsub, bgrade: QZ.bgrade, btype: QZ.btype, bch: QZ.bch, blv: QZ.blv
    }));
    return true;
  } catch (e) {
    /* 配额满 / 隐私模式：以前是静默失败，用户以为存上了 */
    if (!qzSaveLocal.__warned) {
      qzSaveLocal.__warned = true;
      toast('本机浏览器存储已满或不可用，试卷与班级这次没保存上');
      console.warn('nbQuiz 保存失败：', e);
    }
    return false;
  }
}
export function qzLoadLocal() {
  try {
    const raw = localStorage.getItem(QZ_KEY);
    if (!raw) return false;
    const o = JSON.parse(raw);
    QZ.papers = o.papers || [];
    QZ.classes = o.classes || [];
    QZ.cid = o.cid || 0;
    QZ.sub = o.sub || 'chem';
    QZ.grade = o.grade || '初中';
    QZ.count = o.count || 10;
    QZ.bsub = o.bsub || 'all'; QZ.bgrade = o.bgrade || 'all'; QZ.btype = o.btype || 'all';
    QZ.ch = o.ch || 'all'; QZ.lv = o.lv || 'all';
    QZ.bch = o.bch || 'all'; QZ.blv = o.blv || 'all';
    return true;
  } catch (e) { return false; }
}
export function qzReset() {
  QZ.paper = null; QZ.papers = []; QZ.classes = []; QZ.cid = 0; QZ.tab = 'gen';
  try { localStorage.removeItem(QZ_KEY); } catch (e) { }
}
