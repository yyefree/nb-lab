/* exp/quest.js — 知识闯关（对照 NB 实验室「知识闯关学实验」）
   一条知识路径 = 若干关卡；每关绑定若干教材实验 + 一个章节题池。
   通关条件：本关所有实验都「做完全部步骤」+ 配套练习全对。
   进度存本机 localStorage（键 nbQuest.v1），不联网、不依赖账号。
   关卡顺序即知识顺序，前一关通关才解锁下一关（首关默认解锁）。
   v5.122：光与热补两关（o3 物态变化 / o4 内能与比热容），全库共 chem 8 + phy 5 + mech 7 + opt 4 = 24 关。 */
import { $, toast } from '../core/util.js';
import { EXPS } from './catalog/index.js';
import { QB } from './quiz.js';
import { expStart } from './runner.js';

const QS_KEY = 'nbQuest.v1';

/* ---------------- 关卡定义：章节顺序照教材走 ---------------- */
export const QUESTS = {
  chem: [
    {
      id: 'c1', name: '走进化学实验室', icon: '🧪',
      desc: '量筒、滴管、试管夹——先把手上功夫练对，后面的实验才不出事故。',
      exps: ['加热试管里的液体（试管夹规范操作）', '胶头滴管：吸取与逐滴滴加', '用量筒量取 40 mL 稀盐酸', '仰视与俯视：量筒读数的误差'],
      quiz: ['实验操作'], tip: '读数视线要与凹液面最低处齐平，这条错一次扣 10 分。'
    },
    {
      id: 'c2', name: '我们周围的空气', icon: '💨',
      desc: '测定空气里氧气的含量，再用两种方法各制一瓶氧气。',
      exps: ['测定空气中氧气的含量（红磷 · 水倒吸 1/5）', '加热高锰酸钾制取氧气', '氧气的实验室制取（过氧化氢法）', '排水法收集一瓶氧气'],
      quiz: ['空气', '氧气制取', '燃烧与灭火'], tip: '排水法收集要等气泡连续均匀冒出再收，否则收集的气体不纯。'
    },
    {
      id: 'c3', name: '水与溶液', icon: '💧',
      desc: '电解水看水的组成，再练溶解、饱和与溶质质量分数。',
      exps: ['电解水：U 形管两腿集气，验证 V(H₂):V(O₂)=2:1', '用玻璃棒搅拌加快溶解', '饱和还是不饱和：20 ℃ 还能再溶多少', '配制溶液：5 g 食盐溶进 40 g 水，ω 是多少'],
      quiz: ['水的组成', '溶液', '溶解度', '溶质质量分数', '饱和溶液'], tip: '电解水正氧负氢、体积比 1:2，别记反。'
    },
    {
      id: 'c4', name: '碳和碳的氧化物', icon: '🪨',
      desc: '制 CO₂、验 CO₂、还原氧化铜，把碳的化学性质走一遍。',
      exps: ['二氧化碳的实验室制法', '二氧化碳通入石灰水（气体检验）', '木炭还原氧化铜：黑色变红，石灰水变浑浊', '二氧化碳与水：石蕊变红，加热又变紫'],
      quiz: ['二氧化碳', '一氧化碳还原', '燃烧与灭火'], tip: '石灰水变浑浊是 CO₂ 的特征现象；石蕊变红说明生成碳酸。'
    },
    {
      id: 'c5', name: '金属和金属材料', icon: '🔩',
      desc: '置换反应比活动性，再看铁是怎么生锈、怎么除锈的。',
      exps: ['铁钉浸入硫酸铜溶液', '金属活动性顺序：铁、铜、银的置换验证', '铁生锈的条件：水与氧气缺一不可', '稀盐酸除铁锈：红棕色溶解，溶液变黄'],
      quiz: ['金属锈蚀', '金属活动性'], tip: '铁生锈必须同时接触氧气和水，缺一不可（对照实验最能说明这点）。'
    },
    {
      id: 'c6', name: '酸和碱', icon: '⚗️',
      desc: '指示剂、pH、中和反应，外加复分解反应发生的条件。',
      exps: ['酸碱中和：酚酞由红变无色', '用 pH 试纸测定溶液的酸碱度', '氢氧化钠溶液与硫酸铜溶液', '复分解反应的条件：沉淀、气体、水'],
      quiz: ['酸碱指示剂', '溶液酸碱性', '中和反应', '复分解反应'], tip: 'pH 试纸不能润湿，润湿会把酸/碱稀释，读数失真。'
    },
    {
      id: 'c7', name: '盐 化学肥料', icon: '🧂',
      desc: '粗盐提纯三步走，再练碳酸根与铵根的检验。',
      exps: ['粗盐提纯：溶解 · 过滤 · 蒸发结晶', '碳酸钠与稀盐酸：气体通入石灰水（检验碳酸根）', '铵盐与碱共热：检验 NH₄⁺', '蒸发食盐水得到食盐晶体'],
      quiz: ['化肥', '结晶提纯', '复分解反应'], tip: '蒸发结晶要等出现较多固体就停止加热，用余热蒸干。'
    },
    {
      id: 'c8', name: '质量守恒与反应速率', icon: '⚖️',
      desc: '称量法验证守恒，再用变量控制法看温度、催化剂怎么影响速率。',
      exps: ['质量守恒定律：铁钉与硫酸铜溶液反应前后质量不变', '敞口容器：碳酸钠与盐酸反应后示数变小', '温度对反应速率的影响', '催化剂对过氧化氢分解的影响'],
      quiz: ['质量守恒', '化学反应速率', '催化剂'], tip: '敞口容器示数变小是气体跑掉了，不是质量守恒失效。'
    }
  ],
  phy: [
    {
      id: 'p1', name: '电流和电路', icon: '🔌',      desc: '串、并联的电流规律，再加上双掷开关的实际接法。',
      exps: ['串联电路电流规律', '并联电路电流规律', '用双掷开关控制两条支路'],
      quiz: ['电流', '串联电路', '并联电路', '电荷'], tip: '串联处处相等、并联干路等于各支路之和——先看数据表再下结论。'
    },
    {
      id: 'p2', name: '电压 电阻', icon: '🎚️',
      desc: '滑动变阻器怎么用，灯丝电阻为什么随温度变。',
      exps: ['滑动变阻器的作用', '灯丝电阻随温度的变化', '伏安法测电阻的操作规范：先断后接、滑片置最大'],
      quiz: ['电阻', '滑动变阻器', '串联分压'], tip: '接线前先断开开关、滑片放到阻值最大端，这是操作规范的送分点。'
    },
    {
      id: 'p3', name: '欧姆定律', icon: '📈',
      desc: '伏安法测电阻、画 I–U 图、算并联分流。',
      exps: ['伏安法测小灯泡电阻', '伏安法测未知电阻：5 组数据拟合求 R', '小灯泡的 I–U 图线为什么是弯的', '并联分流：干路电流等于两条支路之和'],
      quiz: ['欧姆定律', '伏安法', '并联分流', '电表读数'], tip: '图线变弯是因为灯丝温度变化导致电阻变化，不是测量误差。'
    },
    {
      id: 'p4', name: '电功率', icon: '💡',
      desc: '额定功率、两挡加热与焦耳定律，都在这一关。',
      exps: ['测量小灯泡的额定功率', '两挡加热：一个开关把 30 Ω 变成 10 Ω', '焦耳定律：电流的热效应'],
      quiz: ['电功率', '额定功率', '焦耳定律', '电功'], tip: '两挡加热要先判断哪挡电阻小——电阻小功率大，是高温挡。'
    },
    {
      id: 'p5', name: '电与磁', icon: '🧲',
      desc: '电磁铁的磁性强弱，以及电动机的转向与转速。',
      exps: ['电磁铁的磁性强弱', '电动机的转速与反转'],
      quiz: ['电磁铁', '电动机', '磁场'], tip: '改变电流方向或对调磁极，电动机反转；改变电流大小只改转速。'
    }
  ],
  mech: [
    {
      id: 'm1', name: '力与重力', icon: '⚖️',
      desc: '先调零再测重，再看弹簧伸长与拉力成正比。',
      exps: ['用弹簧测力计测重力', '弹簧伸长与拉力的关系'],
      quiz: ['力与重力', '弹力与弹簧测力计'],
      tip: '示数等于重力要满足两个条件：测力计调过零、物体静止悬挂。不调零读数会偏大 0.2 N。'
    },
    {
      id: 'm2', name: '简单机械', icon: '🪝',
      desc: '杠杆看力臂，定滑轮改方向，动滑轮省一半力。',
      exps: ['杠杆平衡条件：F₁L₁ = F₂L₂', '定滑轮不省力但改变方向', '动滑轮省一半力'],
      quiz: ['杠杆', '滑轮'],
      tip: '杠杆算的是“力×力臂”，力臂是支点到力的作用线的距离；滑轮看有几段绳承重。'
    },
    {
      id: 'm3', name: '浮力与摩擦力', icon: '💧',
      desc: '称重法测浮力、液体密度对浮力的影响，以及摩擦力与压力、粗糙程度的关系。',
      exps: ['称重法测浮力', '浮力与液体密度有关', '摩擦力与压力有关', '摩擦力与接触面粗糙程度'],
      quiz: ['浮力', '摩擦力'],
      tip: '称重法：F浮 = G − F示。摩擦力必须在“匀速直线”拉动时读数才等于摩擦力。'
    },
    {
      id: 'm4', name: '斜面与机械效率', icon: '📐',
      desc: '斜面省力不省功，η = W有/W总，越陡效率越高。',
      exps: ['斜面省力但不省功', '斜面的机械效率', '斜面倾斜程度对机械效率的影响'],
      quiz: ['机械效率', '功和功率'],
      tip: 'W有 = Gh（把物体举高做的功），W总 = FL（沿斜面拉的总功），二者之差就是克服摩擦的额外功。'
    },
    {
      id: 'm5', name: '压强', icon: '🧱',
      desc: '固体压强看压力与受力面积，液体压强只看密度与深度。',
      exps: ['压强与压力大小有关', '压强与受力面积有关', '液体压强与深度有关', '液体压强与液体密度有关', '液体压强公式 p = ρgh 验证'],
      quiz: ['压强', '液体压强'],
      tip: '固体：p = F/S，压力不一定等于重力；液体：p = ρgh，与容器形状、液体总量无关。'
    },
    {
      id: 'm6', name: '功和功率', icon: '🏋️',
      desc: '做功要有力和距离，功率比的是做功快慢。',
      exps: ['功的计算 W = Gh', '功率表示做功快慢'],
      quiz: ['功和功率'],
      tip: 'W = Fs（力与距离同向才做功）；P = W/t，功率大只说明做功快，不代表做功多。'
    },
    {
      id: 'm7', name: '机械能', icon: '🎢',
      desc: '动能看质量与速度，势能看质量与高度，转化时机械能守恒或有损失。',
      exps: ['动能与速度有关', '动能与质量有关', '重力势能与高度有关', '机械能守恒与阻力损失'],
      quiz: ['机械能'],
      tip: 'Ek = ½mv²（与速度的平方成正比），Ep = mgh；只有动能势能相互转化时机械能守恒，有摩擦则减少。'
    },
    {
      id: 'm8', name: '连通器与大气压', icon: '🫖',
      desc: '连通器静止时液面相平，底部压强只由液面高度决定。',
      exps: ['连通器液面相平', '连通器底部压强与液面高度'],
      quiz: ['连通器', '大气压'],
      tip: '连通器条件是「同种液体、液体静止、上端开口」；茶壶、锅炉水位计、船闸都靠它工作。'
    }
  ],
  opt: [
    {
      id: 'o1', name: '光现象', icon: '🔦',
      desc: '反射、平面镜成像、折射、小孔成像——先弄清光是怎么走的，再谈像在哪。',
      exps: ['探究光的反射规律', '平面镜成像的特点', '光从空气斜射入水中', '小孔成像：像的形状与大小'],
      quiz: ['光的反射', '平面镜成像', '光的折射', '光现象'],
      tip: '反射角、入射角都是与法线的夹角；平面镜成的是正立等大的虚像。'
    },
    {
      id: 'o2', name: '透镜及其应用', icon: '🔍',
      desc: '凸透镜的三条特殊光线决定像的位置与性质，一把尺子按 u 与 f 的关系就能判断。',
      exps: ['凸透镜成倒立缩小的实像（u > 2f）', '凸透镜成倒立放大的实像（f < u < 2f）', '凸透镜成正立放大的虚像（u < f）', '凸透镜成像规律：物距变化时像怎么变'],
      quiz: ['透镜及其应用', '光的折射'],
      tip: '一倍焦距分虚实（u > f 成实像，u < f 成虚像），二倍焦距分大小。'
    },
    /* ---- v5.122 新增：热学两关（物态变化 / 内能与比热容）---- */
    {
      id: 'o3', name: '物态变化', icon: '🌡️',
      desc: '温度计怎么读、晶体熔化时温度为什么停在熔点、水沸腾时温度为什么不再升高——三条曲线回答一个共同问题：吸热不一定升温。',
      exps: ['温度计的使用与读数', '晶体熔化时温度不变（海波）', '水沸腾时温度不变'],
      quiz: ['物态变化', '温度与温度计'], tip: '熔化与沸腾两个阶段都「继续吸热但温度不变」，图像上是一段水平平台。'
    },
    {
      id: 'o4', name: '内能与比热容', icon: '🔥',
      desc: '同样加热，水比油升温慢，是因为水的比热容大；冷热水混合的末温也能用 Q吸 = Q放 算出来。',
      exps: ['比热容：水与食用油加热对比', '热平衡：冷热水混合求末温'],
      quiz: ['比热容', '内能', '热量计算'], tip: 'Δt = Q/(c·m)：热量相同、质量相同时，c 越大温度变化越小。'
    }
  ]
};

/* ---------------- 本机进度 ---------------- */
const QS = { done: {}, quiz: {}, sub: 'chem', open: null, t: {}, ans: {}, res: {} };

function qsLoad() {
  try {
    const raw = localStorage.getItem(QS_KEY);
    if (!raw) return;
    const o = JSON.parse(raw);
    if (o && typeof o === 'object') {
      QS.done = o.done && typeof o.done === 'object' ? o.done : {};
      QS.quiz = o.quiz && typeof o.quiz === 'object' ? o.quiz : {};
    }
  } catch (e) { }
}
function qsSave() {
  try { localStorage.setItem(QS_KEY, JSON.stringify({ done: QS.done, quiz: QS.quiz })); } catch (e) { }
}

const expKey = (sub, name) => sub + '/' + name;
const qsIndexOf = (sub, name) => EXPS[sub].findIndex(e => e.name === name);

/* 关卡状态：locked（上一关没过）/ doing（进行中）/ cleared（已通关） */
export function qsCleared(sub, q) {
  return q.exps.every(n => !!QS.done[expKey(sub, n)]) && !!QS.quiz[q.id];
}
export function qsState(sub, i) {
  const q = QUESTS[sub][i];
  if (qsCleared(sub, q)) return 'cleared';
  if (i > 0 && !qsCleared(sub, QUESTS[sub][i - 1])) return 'locked';
  return 'doing';
}
export function qsProgress(sub) {
  const list = QUESTS[sub];
  let cleared = 0, expDone = 0, expAll = 0;
  list.forEach(q => {
    if (qsCleared(sub, q)) cleared++;
    expAll += q.exps.length;
    expDone += q.exps.filter(n => !!QS.done[expKey(sub, n)]).length;
  });
  return { total: list.length, cleared, expDone, expAll, stars: cleared };
}

/* ---------------- 抽题：同一关每次都抽同一组（按关卡 id 做种子），可手动换题 ---------------- */
function qsSeed(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 99991; return h; }
export function qsDraw(sub, q) {
  const pool = QB.filter(x => x.sub === sub && (x.type === 'choice' || x.type === 'judge') && q.quiz.includes(x.ch));
  if (!pool.length) return [];
  const seed = qsSeed(q.id), out = [], used = {};
  const want = Math.min(2, pool.length);
  for (let k = 0; k < want; k++) {
    let i = (seed + k * 7) % pool.length, guard = 0;
    while (used[i] && guard++ < pool.length) i = (i + 1) % pool.length;
    used[i] = 1; out.push(pool[i]);
  }
  return out;
}
function qsDrawCached(sub, q) {
  if (!QS.t[q.id]) QS.t[q.id] = qsDraw(sub, q);
  return QS.t[q.id];
}

/* ---------------- 渲染 ---------------- */
const qsEsc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function qsCardHTML(sub, q, i) {
  const st = qsState(sub, i), cleared = st === 'cleared';
  const doneN = q.exps.filter(n => !!QS.done[expKey(sub, n)]).length;
  const open = QS.open === q.id;
  const badge = cleared ? '<span class="qs-badge ok">已通关 ★</span>'
    : st === 'locked' ? '<span class="qs-badge lock">未解锁 🔒</span>'
      : '<span class="qs-badge doing">进行中</span>';
  return '<div class="qs-card ' + st + (open ? ' open' : '') + '" data-q="' + q.id + '">' +
    '<div class="qs-head" data-toggle="' + q.id + '">' +
      '<div class="qs-no">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</div>' +
      '<div class="qs-tt"><h4>' + q.icon + ' ' + qsEsc(q.name) + '</h4><p>' + qsEsc(q.desc) + '</p></div>' +
      badge +
      '<span class="qs-arr">' + (open ? '▴' : '▾') + '</span>' +
    '</div>' +
    '<div class="qs-meta">' +
      '<span>实验 <b>' + doneN + '/' + q.exps.length + '</b></span>' +
      '<span>练习 <b>' + (QS.quiz[q.id] ? '全对 ✓' : (QS.res[q.id] ? '未全对' : '未做')) + '</b></span>' +
      '<span class="qs-bar"><i style="width:' + Math.round((doneN / q.exps.length) * 100) + '%"></i></span>' +
    '</div>' +
    (open ? qsDetailHTML(sub, q, st) : '') +
  '</div>';
}

function qsDetailHTML(sub, q, st) {
  const locked = st === 'locked';
  const rows = q.exps.map((n, k) => {
    const idx = qsIndexOf(sub, n);
    const done = !!QS.done[expKey(sub, n)];
    const miss = idx < 0;
    return '<div class="qs-exp' + (done ? ' done' : '') + '">' +
      '<i class="qs-dot">' + (done ? '✓' : (k + 1)) + '</i>' +
      '<div class="qs-exp-t"><b>' + qsEsc(n) + '</b>' +
        '<span>' + (miss ? '模板缺失（请更新版本）' : (done ? '已完成' : '未完成 · 需把全部步骤做完')) + '</span></div>' +
      '<button class="qs-go" data-go="' + qsEsc(n) + '"' + (locked || miss ? ' disabled' : '') + '>开始实验</button>' +
    '</div>';
  }).join('');

  const items = qsDrawCached(sub, q);
  const ans = QS.ans[q.id] || {}, res = QS.res[q.id] || null;
  const pick = (it, v) => 'data-pick="' + q.id + '|' + it.id + '|' + v + '"';
  const quizHTML = items.length ? items.map((it, k) => {
    const picked = ans[it.id];
    let opts = '';
    if (it.type === 'choice') {
      opts = it.opts.map((o, oi) => {
        let cls = 'qs-opt';
        if (res) {
          if (oi === it.a) cls += ' right';
          else if (picked === oi) cls += ' wrong';
        } else if (picked === oi) cls += ' on';
        return '<button class="' + cls + '" ' + pick(it, oi) + (res ? ' disabled' : '') + '>' +
          String.fromCharCode(65 + oi) + '. ' + qsEsc(o) + '</button>';
      }).join('');
    } else {
      const mk = (v, t) => {
        let cls = 'qs-opt';
        if (res) { if (v === it.a) cls += ' right'; else if (picked === v) cls += ' wrong'; }
        else if (picked === v) cls += ' on';
        return '<button class="' + cls + '" ' + pick(it, v) + (res ? ' disabled' : '') + '>' + t + '</button>';
      };
      opts = '<div class="qs-judge">' + mk(true, '正确') + mk(false, '错误') + '</div>';
    }
    return '<div class="qs-q' + (res ? (res.detail[it.id] ? ' ok' : ' bad') : '') + '">' +
      '<div class="qs-q-t"><b>第 ' + (k + 1) + ' 题</b>' + (it.type === 'judge' ? '<span class="qs-tag">判断</span>' : '<span class="qs-tag">单选</span>') +
        '<span class="qs-ch">' + qsEsc(it.ch) + '</span></div>' +
      '<p class="qs-q-q">' + qsEsc(it.q) + '</p>' +
      '<div class="qs-opts">' + opts + '</div>' +
      (res ? '<div class="qs-exp2"><b>答案：</b>' + qsEsc(it.type === 'choice' ? String.fromCharCode(65 + it.a) : (it.a ? '正确' : '错误')) +
        '　<b>解析：</b>' + qsEsc(it.exp || '') + '</div>' : '') +
    '</div>';
  }).join('') : '<div class="qs-empty">这一关暂时没有配套习题（题库章节未覆盖）</div>';

  return '<div class="qs-detail">' +
    '<div class="qs-sec"><h5>① 先做实验</h5>' + rows + '</div>' +
    '<div class="qs-sec"><h5>② 再做练习（全对即通关）<button class="qs-redraw" data-redraw="' + q.id + '">换一组题</button></h5>' + quizHTML +
      (items.length ? '<div class="qs-acts">' +
        (res && res.ok ? '<span class="qs-pass">✓ 练习全对，本关已完成</span>'
          : '<button class="qs-sub" data-sub="' + q.id + '"' + (locked ? ' disabled' : '') + '>提交答案</button>') +
        '</div>' : '') +
    '</div>' +
    (q.tip ? '<div class="qs-tip">💡 ' + qsEsc(q.tip) + '</div>' : '') +
  '</div>';
}

export function qsRender() {
  const sub = QS.sub, list = QUESTS[sub], pg = qsProgress(sub);
  const stat = $('#qs-stat');
  if (stat) {
    stat.innerHTML = '<span class="qs-pill">已通关 <b>' + pg.cleared + '/' + pg.total + '</b></span>' +
      '<span class="qs-pill">实验完成 <b>' + pg.expDone + '/' + pg.expAll + '</b></span>' +
      '<span class="qs-pill">★ <b>' + pg.stars + '</b></span>';
  }
  const body = $('#qs-body');
  if (!body) return;
  body.innerHTML = '<div class="qs-wrap">' +
    '<div class="qs-hero"><div class="qs-hero-t"><b>' + (SUB_CN[sub] || '化学') + '知识路径</b>' +
      '<span>做完全部实验 + 练习全对 = 通关，通关才解锁下一关</span></div>' +
      '<div class="qs-hero-bar"><i style="width:' + Math.round((pg.cleared / pg.total) * 100) + '%"></i></div></div>' +
    list.map((q, i) => qsCardHTML(sub, q, i)).join('') +
    '<div class="qs-foot">进度保存在本机浏览器，换设备/清缓存会从头开始。想重练可点右上「重置进度」。</div>' +
  '</div>';
  qsSync();
}

const SUB_CN = { chem: '化学', phy: '物理电学', mech: '物理力学', opt: '物理光与热' };

/* 顶栏按钮上的通关数（各学科都刷新，切视图时不至于数字过期） */
function qsSync() {
  Object.keys(QUESTS || {}).forEach(sub => {
    const pg = qsProgress(sub);
    const btn = document.getElementById(sub + '-quest');
    if (!btn) return;
    btn.innerHTML = '<i>🏅</i>闯关 ' + pg.cleared + '/' + pg.total;
  });
}

/* ---------------- 交互 ---------------- */
export function qsOpen(sub) {
  if (sub && QUESTS[sub]) QS.sub = sub;
  const mask = $('#qs-mask');
  if (!mask) return;
  mask.classList.add('on');
  Array.prototype.forEach.call($('#qs-tabs').children, b => b.classList.toggle('on', b.dataset.qs === QS.sub));
  qsRender();
}
export function qsClose() { const m = $('#qs-mask'); if (m) m.classList.remove('on'); }

function qsSubmit(id) {
  const sub = QS.sub;
  const q = QUESTS[sub].find(x => x.id === id);
  if (!q) return;
  const items = qsDrawCached(sub, q), ans = QS.ans[id] || {};
  const miss = items.some(it => ans[it.id] === undefined);
  if (miss) { toast('还有题没答，先全部选完'); return; }
  const detail = {}, wrong = [];
  items.forEach(it => {
    const ok = String(ans[it.id]) === String(it.a);
    detail[it.id] = ok;
    if (!ok) wrong.push(it.ch);
  });
  const okAll = wrong.length === 0;
  QS.res[id] = { ok: okAll, detail };
  if (okAll) {
    QS.quiz[id] = Date.now();
    qsSave();
    toast('练习全对！' + (q.exps.every(n => QS.done[expKey(sub, n)]) ? '本关通关 ★' : '再做完实验就通关'));
  } else {
    toast('错 ' + wrong.length + ' 题，看解析再提交一次');
    delete QS.quiz[id];
    qsSave();
  }
  qsRender();
}

/* 实验完成回调：由 main.js 挂到 EXP.onDone */
export function qsOnDone(def) {
  if (!def || !def.name) return;
  let hit = 0;
  Object.keys(QUESTS).forEach(sub => {
    const idx = qsIndexOf(sub, def.name);
    if (idx < 0) return;
    /* 只记「确实属于某关」的实验，避免无关模板污染进度 */
    QUESTS[sub].forEach(q => {
      if (!q.exps.includes(def.name)) return;
      if (QS.done[expKey(sub, def.name)]) return;
      QS.done[expKey(sub, def.name)] = Date.now();
      qsSave(); hit++;
      const allExp = q.exps.every(n => !!QS.done[expKey(sub, n)]);
      if (allExp && QS.quiz[q.id]) toast('《' + q.name + '》通关 ★');
      else if (allExp) toast('《' + q.name + '》实验已做完，去「闯关」答练习');
      else toast('闯关进度：' + q.name + ' 实验 ' + q.exps.filter(n => QS.done[expKey(sub, n)]).length + '/' + q.exps.length);
    });
  });
  if (hit && $('#qs-mask') && $('#qs-mask').classList.contains('on')) qsRender();
  else qsSync();
}

export function initQuest() {
  qsLoad();
  const mask = $('#qs-mask');
  if (!mask) return;
  $('#qs-close').addEventListener('click', qsClose);
  mask.addEventListener('click', e => { if (e.target === mask) qsClose(); });
  Array.prototype.forEach.call($('#qs-tabs').children, b => b.addEventListener('click', () => {
    QS.sub = b.dataset.qs; QS.open = null;
    Array.prototype.forEach.call($('#qs-tabs').children, x => x.classList.toggle('on', x === b));
    qsRender();
  }));
  $('#qs-reset').addEventListener('click', () => {
    if (!confirm('重置所有闯关进度？（实验完成记录与练习成绩都会清空）')) return;
    QS.done = {}; QS.quiz = {}; QS.res = {}; QS.ans = {}; QS.t = {}; QS.open = null;
    qsSave(); qsRender(); toast('闯关进度已重置');
  });
  /* 事件委托：展开 / 开始实验 / 选项 / 提交 / 换题 */
  $('#qs-body').addEventListener('click', e => {
    const tg = e.target.closest('[data-toggle],[data-go],[data-pick],[data-sub],[data-redraw]');
    if (!tg) return;
    const d = tg.dataset;
    if (d.toggle) {
      QS.open = QS.open === d.toggle ? null : d.toggle;
      qsRender(); return;
    }
    if (d.go) {
      const sub = QS.sub, idx = qsIndexOf(sub, d.go);
      if (idx < 0) { toast('这个实验模板在本版本里缺失'); return; }
      qsClose();
      expStart(sub, idx);
      return;
    }
    if (d.pick) {
      const [qid, itemId, raw] = String(d.pick).split('|');
      if (QS.res[qid]) return;
      const qn = QUESTS[QS.sub].find(x => x.id === qid);
      if (!qn) return;
      const it = qsDrawCached(QS.sub, qn).find(x => x.id === itemId);
      if (!it) return;
      if (!QS.ans[qid]) QS.ans[qid] = {};
      QS.ans[qid][itemId] = it.type === 'judge' ? (raw === 'true') : +raw;
      qsRender(); return;
    }
    if (d.sub) { qsSubmit(d.sub); return; }
    if (d.redraw) {
      const qid = d.redraw;
      QS.t[qid] = null; QS.ans[qid] = {}; delete QS.res[qid]; delete QS.quiz[qid];
      qsSave(); qsRender(); toast('已换一组题');
    }
  });
  qsSync();
}

export { QS };

