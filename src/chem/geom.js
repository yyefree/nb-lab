/* chem/geom.js — 器材几何参数与尺寸解析 */
import { clamp } from '../core/util.js';

/* ===================== 化学：器材几何 ===================== */
const VESSELS = {
  tube: { name: '试管', w: 34, h: 140, cap: 30, levelH: 112, baseY: 128,
    inner: 'M7,6 V116 A10,10 0 0 0 27,116 V6 Z',
    outer: 'M5,2 V116 A12,12 0 0 0 29,116 V2' },
  beaker: { name: '烧杯', w: 100, h: 116, cap: 150, levelH: 84, baseY: 110,
    inner: 'M14,10 V96 Q14,104 22,104 H78 Q86,104 86,96 V10 Z',
    outer: 'M12,6 V96 Q12,110 24,110 H76 Q88,110 88,96 V6' },
  flask: { name: '锥形瓶', w: 112, h: 130, cap: 100, levelH: 76, baseY: 122,
    inner: 'M46,8 V26 L18,100 Q14,114 30,114 H82 Q98,114 94,100 L66,26 V8 Z',
    outer: 'M42,2 V24 L13,98 Q5,122 30,122 H82 Q107,122 99,98 L70,24 V2' },
  gasjar: { name: '集气瓶', w: 72, h: 86, cap: 250, levelH: 44, baseY: 76,
    inner: 'M26,4 H46 V18 H56 V62 Q56,72 46,72 H26 Q16,72 16,62 V18 H26 Z',
    outer: 'M24,2 H48 V16 H58 V62 Q58,78 46,78 H26 Q14,78 14,62 V16 H24 Z' },
  dish: { name: '蒸发皿', w: 92, h: 40, cap: 30, levelH: 18, baseY: 34,
    inner: 'M6,8 H86 Q82,30 46,30 Q10,30 6,8 Z',
    outer: 'M3,5 H89 Q85,36 46,36 Q7,36 3,5 Z' },
  /* 燃烧匙：细柄 + 小勺，只能装少量固体，用于在空气（或纯氧）中直接燃烧 */
  spoon: { name: '燃烧匙', w: 76, h: 78, cap: 2, levelH: 6, baseY: 66,
    inner: 'M6,52 A14,11 0 0 0 34,52 Q20,58 6,52 Z',
    outer: 'M4,52 A16,13 0 0 0 36,52' },
  /* 水槽：排水法集气用，敞口方槽，可装满水 */
  trough: { name: '水槽', w: 168, h: 102, cap: 600, levelH: 86, baseY: 96,
    inner: 'M9,14 H159 V88 Q159,96 151,96 H17 Q9,96 9,88 Z',
    outer: 'M6,10 H162 V88 Q162,100 150,100 H18 Q6,100 6,88 Z' },
  /* 漏斗：锥体 + 下细管，垫上滤纸用来过滤，滤液从下管流进下方容器 */
  funnel: { name: '漏斗', w: 78, h: 88, cap: 60, levelH: 24, baseY: 84,
    inner: 'M10,14 L39,52 L68,14 Z',
    outer: 'M7,11 L39,55 L71,11' },
  /* 量筒：细长刻度筒，100 mL，只能量取不能加热，读数受视线（平视/仰视/俯视）影响 */
  cylinder: { name: '量筒', w: 50, h: 150, cap: 100, levelH: 128, baseY: 146,
    inner: 'M13,12 H31 V134 Q31,140 26,140 H18 Q13,140 13,134 Z',
    outer: 'M10,5 H34 V134 Q34,146 26,146 H18 Q10,146 10,134 V5' },
  /* 蒸馏烧瓶：圆底烧瓶 + 长颈 + 侧支管，支管接冷凝管，用于蒸馏分离沸点不同的液体 */
  distflask: { name: '蒸馏烧瓶', w: 118, h: 142, cap: 100, levelH: 76, baseY: 134,
    inner: 'M52,51 H66 V14 H52 Z M18,92 A41,41 0 1 0 100,92 A41,41 0 1 0 18,92 Z',
    outer: 'M52,12 H66 V51 M59,51 A41,41 0 1 0 100,92' },
  /* 分液漏斗：梨形瓶体 + 上口塞 + 下端旋塞，用来萃取、分液（两层液体从下口/上口分别放出） */
  fsep: { name: '分液漏斗', w: 66, h: 152, cap: 80, levelH: 92, baseY: 148,
    inner: 'M27,10 H39 V22 Q54,32 54,58 Q54,98 33,106 Q12,98 12,58 Q12,32 27,22 Z M30,106 H36 V142 H30 Z',
    outer: 'M26,6 H40 V20 Q57,30 57,58 Q57,102 33,110 Q9,102 9,58 Q9,30 26,20 M29,110 H37 V145' },
  /* 滴定管：细长刻度管 + 下端旋塞，刻度 0 在最上、往下增大（读数越大放出的液体越多） */
  burette: { name: '滴定管', w: 30, h: 210, cap: 50, levelH: 150, baseY: 190,
    inner: 'M11,14 H19 V188 L15,206 L11,188 Z',
    outer: 'M9,8 H21 V188 L15,206 L9,188' },
  /* 电解器（U 形管）：两腿竖直、底部连通，两腿口各有尖嘴与旋塞；通电后两腿分别收集 H₂ 和 O₂ */
  uwater: { name: '电解器（U 形管）', w: 112, h: 142, cap: 60, levelH: 60, baseY: 136,
    inner: 'M8,10 V130 H104 V10 H76 V106 H36 V10 Z',
    outer: 'M2,4 V136 H110 V4 H70 V100 H42 V4' },
  /* 容量瓶：平底瓶身 + 细长颈，全瓶只有一条 100 mL 刻度线（在瓶颈上） */
  cflask: { name: '容量瓶', w: 82, h: 156, cap: 100, levelH: 120, baseY: 152,
    inner: 'M29,12 H53 V34 L68,70 Q74,80 74,96 V142 Q74,152 66,152 H16 Q8,152 8,142 V96 Q8,80 14,70 L29,34 Z',
    outer: 'M31,8 H51 M29,10 H53 V34 L68,70 Q74,80 74,96 V144 Q74,152 66,152 H16 Q8,152 8,144 V96 Q8,80 14,70 L29,34 Z' },
  /* 托盘天平：不放液体，只用来读数；cap=0 表示不能往里倒药 */
  balance: { name: '托盘天平', w: 176, h: 104, cap: 0, levelH: 0, baseY: 98,
    inner: 'M14,92 H162 V98 H14 Z',
    outer: 'M10,90 H166 V100 H10 Z' }
};
/* 玻璃器皿的自重（g）：天平读数 = 自重 + 里面装的东西 */
const TARE = { tube: 12, beaker: 45, flask: 62, gasjar: 68, dish: 22, spoon: 8, trough: 130, funnel: 16,
  cylinder: 26, distflask: 74, fsep: 62, burette: 42, uwater: 58, cflask: 44, balance: 0 };
const LAMP = { w: 66, h: 68, baseY: 68 };

/* 拼装件（铁架台 / 导管 / 橡皮塞）：不是容器，没有液体属性 */
const RIG = {
  stand:   { w: 124, h: 216, baseY: 216, name: '铁架台' },
  hose:    { w: 76,  h: 46,  baseY: 23,  name: '导管' },
  stopper: { w: 30,  h: 16,  baseY: 16,  name: '橡皮塞' },
  /* 玻璃棒：搅拌、引流、蒸发时防暴沸，本身不是容器 */
  rod:     { w: 26,  h: 156, baseY: 156, name: '玻璃棒' },
  /* 胶头滴管：胶头 + 玻璃细管，可吸取约 2 mL 液体后逐滴滴加（1 mL ≈ 20 滴） */
  dropper: { w: 26,  h: 96,  baseY: 96,  name: '胶头滴管' },
  /* 试管夹：木柄 + 弹簧夹口，夹住试管中上部（距管口约 1/3），加热试管时必须用它，不能用手拿 */
  clamp:   { w: 64,  h: 26,  baseY: 26,  name: '试管夹' },
  /* 坩埚钳：长柄铁钳，用来夹取灼热的蒸发皿 / 燃烧匙 */
  tongs:   { w: 74,  h: 24,  baseY: 24,  name: '坩埚钳' },
  /* 冷凝管：内管走蒸气、外管通冷水，两端分别接蒸馏烧瓶支管和接收瓶 */
  condenser: { w: 156, h: 34, baseY: 34, name: '冷凝管' },
  /* 温度计：插入容器底部液体或蒸气中读数；蒸馏时水银球要与支管口齐平，测的是蒸气温度 */
  thermo:  { w: 16,  h: 150, baseY: 150, name: '温度计' },
  /* 石棉网：垫在容器与火焰之间，把火焰热量分散开，使容器受热均匀 */
  gauze:   { w: 104, h: 14,  baseY: 14,  name: '石棉网' },
  /* 移液管：单刻度吸管，中部球泡上方一条 25 mL 刻度线，只能准确量取一次的体积 */
  pipette: { w: 20,  h: 150, baseY: 150, name: '移液管' },
  /* 石墨电极：插入溶液中的导电棒，接电源正极/负极（阳极/阴极）；电解时两极分别冒气、析出金属 */
  electrode: { w: 18, h: 132, baseY: 132, name: '石墨电极' },
  /* 直流电源：给电解池供电，面板上有 ＋ / − 两个接线柱 */
  battery: { w: 88, h: 58, baseY: 58, name: '直流电源' },
  /* 锌片：原电池的负极（活泼金属，失电子被氧化，自身溶解变薄） */
  znplate: { w: 14, h: 118, baseY: 110, name: '锌片' },
  /* 铜片：原电池的正极（不如锌活泼，溶液里的 Cu²⁺ 在它表面得电子析出） */
  cuplate: { w: 14, h: 118, baseY: 110, name: '铜片' },
  /* 盐桥：倒 U 形玻璃管，管内装饱和 KCl 溶液，两头分别插进两个半电池的溶液里导通离子 */
  saltbridge: { w: 108, h: 56, baseY: 56, name: '盐桥' },
  /* 电流表：灵敏电流计，指针偏转方向指示电流方向，中间是 0 刻度 */
  galv: { w: 92, h: 62, baseY: 62, name: '电流表' }
};
function geomOf(v) {
  const k = typeof v === 'string' ? v : v.kind;
  return VESSELS[k] || (k === 'lamp' ? LAMP : RIG[k]) || RIG.stopper;
}
function nameOf(k) {
  if (VESSELS[k]) return VESSELS[k].name;
  if (k === 'lamp') return '酒精灯';
  return (RIG[k] && RIG[k].name) || '器材';
}

function liquidGeom(kind, topY) {
  if (kind === 'tube') {
    const t = clamp(topY, 12, 116);
    return { d: `M7,${t.toFixed(1)} V116 A10,10 0 0 0 27,116 V${t.toFixed(1)} Z`, x1: 7, x2: 27 };
  }
  if (kind === 'beaker') {
    const t = clamp(topY, 18, 104);
    return { d: `M14,${t.toFixed(1)} V96 Q14,104 22,104 H78 Q86,104 86,96 V${t.toFixed(1)} Z`, x1: 14, x2: 86 };
  }
  if (kind === 'flask') {
    const t = clamp(topY, 30, 110);
    const k = clamp((t - 30) / 76, 0, 1);
    const xl = (40 - 12 * k).toFixed(1), xr = (72 + 12 * k).toFixed(1);
    return { d: `M${xl},${t.toFixed(1)} L28,102 Q24,112 34,112 H78 Q88,112 84,102 L${xr},${t.toFixed(1)} Z`, x1: 28, x2: 84 };
  }
  if (kind === 'gasjar') {
    const t = clamp(topY, 20, 62);
    return { d: `M16,${t.toFixed(1)} V62 Q16,72 26,72 H46 Q56,72 56,62 V${t.toFixed(1)} Z`, x1: 16, x2: 56 };
  }
  if (kind === 'trough') {
    const t = clamp(topY, 18, 94);
    return { d: `M9,${t.toFixed(1)} H159 V88 Q159,96 151,96 H17 Q9,96 9,88 Z`, x1: 9, x2: 159 };
  }
  if (kind === 'spoon') {
    const t = clamp(topY, 50, 60);
    return { d: `M7,${t.toFixed(1)} A14,11 0 0 0 33,${t.toFixed(1)} Q20,56 7,${t.toFixed(1)} Z`, x1: 7, x2: 33 };
  }
  if (kind === 'funnel') {
    /* 漏斗锥体里的液体：越满越靠上，宽度按锥体比例收窄 */
    const t = clamp(topY, 16, 50);
    const half = (50 - t) * 0.82 + 6;
    return { d: `M${(39 - half).toFixed(1)},${t.toFixed(1)} L39,52 L${(39 + half).toFixed(1)},${t.toFixed(1)} Z`, x1: 39 - half, x2: 39 + half };
  }
  if (kind === 'distflask') {
    /* 圆底烧瓶：液面按圆截面宽度收窄，圆心 (59,92)、半径 41 */
    const t = clamp(topY, 54, 126);
    const half = Math.sqrt(Math.max(0, 1681 - Math.pow(92 - t, 2)));
    const xl = +(59 - half).toFixed(1), xr = +(59 + half).toFixed(1);
    const yb = Math.max(t, 92);
    return { d: `M${xl},${t} V${yb} A41,41 0 0 0 ${xr},${yb} V${t} Z`, x1: xl, x2: xr };
  }
  if (kind === 'burette') {
    /* 滴定管：液柱从液面一直填到管底（管径均匀，直接按刻度换算） */
    const t = clamp(topY, 40, 188);
    return { d: `M11,${t.toFixed(1)} H19 V188 L15,202 L11,188 Z`, x1: 11, x2: 19 };
  }
  if (kind === 'cflask') {
    /* 容量瓶：只画一个大矩形，真正形状由视图层用瓶颈内壁 clipPath 剪裁 */
    const t = clamp(topY, 12, 148);
    return { d: `M8,${t.toFixed(1)} H74 V148 H8 Z`, x1: 8, x2: 74 };
  }
  if (kind === 'uwater') {
    /* 电解器：两腿 + 底部连通，同一液面高度（收气时由视图层按两腿各自气柱另画） */
    const t = clamp(topY, 12, 128);
    return { d: `M8,${t.toFixed(1)} V130 H104 V${t.toFixed(1)} H76 V106 H36 V${t.toFixed(1)} Z`, x1: 8, x2: 104 };
  }
  if (kind === 'cylinder') {
    const t = clamp(topY, 14, 134);
    return { d: `M13,${t.toFixed(1)} V134 Q13,140 18,140 H26 Q31,140 31,134 V${t.toFixed(1)} Z`, x1: 13, x2: 31 };
  }
  const t = clamp(topY, 9, 27);
  return { d: `M8,${t.toFixed(1)} H84 Q80,30 46,30 Q12,30 8,${t.toFixed(1)} Z`, x1: 8, x2: 84 };
}


export { LAMP, RIG, TARE, VESSELS, geomOf, liquidGeom, nameOf };
