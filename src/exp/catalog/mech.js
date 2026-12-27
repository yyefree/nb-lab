/* exp/catalog/mech.js — 力学 25 个教材实验
   v5.95 从 exp/catalog.js 拆出（原样搬移，条目与判定条件一字未改）。
   这里只放数据：每条 { name, tag, desc, build(), steps[], check() }，判分逻辑仍在条目自己的 check 里。 */
import { P } from '../../phy/core.js';
import { M, mechCalc } from '../../mech/core.js';
import { mechPick, mechRender } from '../../mech/ui.js';


export const MECH_EXPS = [
    {
      name: '用弹簧测力计测重力', tag: '八年级下 · 力', desc: '给测力计调零，挂上 0.5 kg 砝码，读出拉力并和 G = mg 对照。',
      build() { mechPick('hook', { m: 0.5, stiff: 50 }); mechRender(); },
      warns: [{ m: '测力计没调零就读数，示数比真实重力大 0.2 N', w: () => !M.act.zero && !!M.act.hang }],
      steps: [
        { t: '先<b>调零</b>：不挂任何东西时把指针调到 0 刻度（右侧「调零」）', c: () => !!M.act.zero },
        { t: '挂上砝码（0.5 kg），弹簧被拉长，指针下移', c: () => !!M.act.hang },
        { t: '读出示数：G = mg = 0.5 × 10 = <b>5.00 N</b>，与示数一致', c: () => { const c = mechCalc(); return !!M.act.hang && c.shown > 4.9 && c.shown < 5.1; } },
        { t: '记录一组数据（右侧「记录读数」）', c: () => M.rows.length > 0 }
      ]
    },
    {
      name: '弹簧伸长与拉力的关系', tag: '八年级下 · 力', desc: '同一根弹簧，挂不同质量的砝码，看伸长量与拉力是否成正比（胡克定律）。',
      build() { mechPick('hook', { m: 0.3, stiff: 50 }); mechRender(); },
      warns: [{ m: '弹簧伸长超过了量程，实际测力计会损坏——换小一点的砝码', w: () => { const c = mechCalc(); return c.G > 5; } }],
      steps: [
        { t: '调零，先挂 <b>0.3 kg</b> 砝码，记下伸长量（G = 3 N）', c: () => { const c = mechCalc(); return !!M.act.hang && c.G > 2.9 && c.G < 3.1; } },
        { t: '把质量调到 <b>0.6 kg</b>（拉力加倍），看伸长量是否也加倍', c: () => { const c = mechCalc(); return !!M.act.hang && c.G > 5.9 && c.G < 6.1 && c.ext > 10; } },
        { t: '再调到 <b>0.9 kg</b>：x 与 F 成<b>正比</b>（x = F / k），推一下 0.9 kg 时 x 应约 18 cm', c: () => { const c = mechCalc(); return c.G > 8.9 && c.G < 9.1 && Math.abs(c.ext - 18) < 0.6; } },
        { t: '记录至少两组数据，比较 F / x 是否为同一常数', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '杠杆平衡条件：F₁L₁ = F₂L₂', tag: '八年级下 · 简单机械', desc: '左边 2 个钩码挂在第 3 格，右边 3 个钩码该挂第几格才平衡？',
      build() { mechPick('lever', { n1: 2, l1: 3, n2: 3, l2: 2 }); mechRender(); },
      warns: [{ m: '钩码挂得离支点太远，杠杆翻过去了——力臂要量到支点', w: () => (M.p.l1 > 6 || M.p.l2 > 6) && !!M.act.place }],
      steps: [
        { t: '把两侧钩码挂上去（右侧「挂上两侧钩码」）', c: () => !!M.act.place },
        { t: '点「判断是否平衡」：左 2×3 = 6、右 3×2 = 6，<b>F₁L₁ = F₂L₂</b> 平衡', c: () => !!M.act.judge && mechCalc().bal },
        { t: '把右臂改成 <b>第 6 格</b>（l₂ = 6）：要让 3 个钩码仍平衡，左边力臂该多大？——试出 1 个钩码挂第 2 格或 2 个挂第 1 格以外，验证 6 = 6', c: () => { const c = mechCalc(); return !!M.act.judge && c.bal && (M.p.l2 === 6 || M.p.l1 === 6); } },
        { t: '记录数据', c: () => M.rows.length > 0 }
      ]
    },
    {
      name: '定滑轮不省力但改变方向', tag: '八年级下 · 简单机械', desc: '1 段绳承重：拉力等于物重，但手可以把绳往下拉而把重物提上去。',
      build() { mechPick('pulley', { m: 1, n: 1 }); mechRender(); },
      steps: [
        { t: '绕好绳（右侧「绕好绳」）：这是<b>定滑轮</b>，只有 1 段绳承重', c: () => !!M.act.rig && M.p.n === 1 },
        { t: '缓慢提升重物 1 kg：拉力 F = G = <b>10 N</b>，一点没省', c: () => !!M.act.lift && Math.abs(mechCalc().F - 10) < 0.1 },
        { t: '记录拉力', c: () => M.rows.length > 0 }
      ]
    },
    {
      name: '动滑轮省一半力', tag: '八年级下 · 简单机械', desc: '把承重绳段数改成 2，同一重物的拉力减半，但绳端要多拉一倍距离。',
      build() { mechPick('pulley', { m: 1, n: 2 }); mechRender(); },
      steps: [
        { t: '把绳段数调到 <b>2</b>（动滑轮），重物 1 kg', c: () => M.p.n === 2 },
        { t: '提升：F = G / 2 = <b>5 N</b>，省一半力', c: () => !!M.act.lift && Math.abs(mechCalc().F - 5) < 0.1 },
        { t: '再加一段绳（n = 3）看拉力：F = 10/3 ≈ <b>3.33 N</b>，省力更多但绳要拉更长', c: () => M.p.n === 3 && !!M.act.lift },
        { t: '记录两组拉力做对比', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '称重法测浮力', tag: '八年级下 · 浮力', desc: '测力计挂 0.3 kg 物体，先读空气中的示数，再浸入水中读数变小，两者之差就是浮力。',
      build() { mechPick('buoy', { m: 0.3, vol: 200, rho: 1, sub: 50 }); mechRender(); },
      warns: [{ m: '物体还没挂上测力计就浸入液体，示数会是 0——先悬挂再浸入', w: () => !!M.act.in && !M.act.hang }],
      steps: [
        { t: '悬挂物体（右侧「悬挂物体」）：空气中示数 = G = <b>3 N</b>', c: () => !!M.act.hang && Math.abs(mechCalc().shown - 3) < 0.05 },
        { t: '记录空气中断示数', c: () => M.rows.length >= 1 },
        { t: '浸入液体（一半体积）：示数变小，说明受到竖直向上的浮力', c: () => !!M.act.in },
        { t: '再浸深一点（完全浸没）：F浮 = ρgV排 = 2 N，示数 = 3 − 2 = <b>1 N</b>', c: () => !!M.act.deep && Math.abs(mechCalc().shown - 1) < 0.05 },
        { t: '记录浸没时的示数：F浮 = G − F示 = 2 N', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '浮力与液体密度有关', tag: '八年级下 · 浮力', desc: '同一物体完全浸没，把液体密度从 1.0 调到 1.4 g/cm³，看浮力和示数怎么变。',
      build() { mechPick('buoy', { m: 0.4, vol: 200, rho: 1, sub: 100 }); mechRender(); },
      steps: [
        { t: '悬挂 0.4 kg 物体并完全浸入水中（ρ = 1.0），记下示数', c: () => !!M.act.deep && M.p.rho === 1 && mechCalc().shown > 1.9 && mechCalc().shown < 2.1 },
        { t: '把液体密度改成 <b>1.4 g/cm³</b>（浓盐水）：F浮 变大到 2.8 N', c: () => M.p.rho === 1.4 && !!M.act.deep && Math.abs(mechCalc().Ff - 2.8) < 0.05 },
        { t: '看示数：从 2 N 降到 <b>1.2 N</b>——同一物体，液体密度越大浮力越大', c: () => { const c = mechCalc(); return M.p.rho === 1.4 && Math.abs(c.shown - 1.2) < 0.05; } },
        { t: '记录两组数据对比', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '摩擦力与压力有关', tag: '八年级下 · 运动和力', desc: '水平匀速拉动木块，测力计示数就是滑动摩擦力；把质量加大，摩擦力跟着变大。',
      build() { mechPick('friction', { m: 0.5, mu: 0.3, F: 2 }); mechRender(); },
      warns: [{ m: '拉力小于摩擦力，木块根本没动——读数不等于滑动摩擦力', w: () => !!M.act.pull && mechCalc().F < mechCalc().f }],
      steps: [
        { t: '放上 0.5 kg 木块，μ = 0.3：f = μN = 0.3 × 5 = <b>1.5 N</b>', c: () => !!M.act.place && Math.abs(mechCalc().f - 1.5) < 0.02 },
        { t: '把拉力调到 <b>1.6 N</b> 并水平匀速拉动：示数 ≈ 摩擦力', c: () => !!M.act.pull && M.p.F >= 1.6 && mechCalc().moving },
        { t: '把质量加到 <b>1.0 kg</b>：压力翻倍，f 变成 <b>3.0 N</b>', c: () => M.p.m >= 1 && Math.abs(mechCalc().f - 3) < 0.02 },
        { t: '记录两组数据，说明"压力越大摩擦力越大"', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '摩擦力与接触面粗糙程度', tag: '八年级下 · 运动和力', desc: '压力不变，把动摩擦因数从 0.3 调到 0.6（换成粗糙表面），摩擦力翻倍。',
      build() { mechPick('friction', { m: 0.5, mu: 0.3, F: 2 }); mechRender(); },
      steps: [
        { t: '放上木块并匀速拉动（μ = 0.3），记下 f = <b>1.5 N</b>', c: () => !!M.act.pull && M.p.mu < 0.35 && Math.abs(mechCalc().f - 1.5) < 0.02 },
        { t: '把 μ 调到 <b>0.6</b>（更粗糙）：f = 0.6 × 5 = <b>3 N</b>', c: () => M.p.mu >= 0.55 && Math.abs(mechCalc().f - 3) < 0.02 },
        { t: '记录两组数据：压力不变时，接触面越粗糙摩擦力越大', c: () => M.rows.length >= 2 }
      ]
    },
    /* ---------- v5.85 力学第二批：斜面 / 压强 / 液体压强 ---------- */
    {
      name: '斜面省力但不省功', tag: '八年级下 · 简单机械', desc: '1 kg 物体、斜面高 0.4 m、长 1.2 m：不用斜面直接举高要 4 J，用斜面沿 1.2 m 拉上去总要 4.8 J——省了力，多做了功。',
      build() { mechPick('incline', { m: 1, h: 0.4, L: 1.2, F: 4 }); mechRender(); },
      warns: [{ m: 'incline', w: 'F < mg·h/L 时拉不动，先把拉力调大' }],
      steps: [
        { t: '看清装置：h = <b>0.4 m</b>、L = <b>1.2 m</b>，物体 G = mg = <b>10 N</b>', c: () => Math.abs(mechCalc().G - 10) < 0.01 && Math.abs(mechCalc().L - 1.2) < 0.01 },
        { t: '把物体放上斜面，用 <b>4 N</b> 的力沿斜面匀速拉上顶端', c: () => !!M.act.pull && mechCalc().pullable },
        { t: '算出 W有 = Gh = <b>4 J</b>，W总 = FL = <b>4.8 J</b>：斜面不省功', c: () => Math.abs(mechCalc().Wh - 4) < 0.05 && Math.abs(mechCalc().Wt - 4.8) < 0.05 },
        { t: '记录数据，体会"省力但费距离"', c: () => M.rows.length >= 1 }
      ]
    },
    {
      name: '斜面的机械效率', tag: '八年级下 · 简单机械', desc: '同一斜面、同一物体，拉力越大（摩擦越大）机械效率越低：η = W有/W总。',
      build() { mechPick('incline', { m: 1, h: 0.4, L: 1.2, F: 4 }); mechRender(); },
      warns: [{ m: 'incline', w: '拉力过小会拉不动，η 无意义' }],
      steps: [
        { t: '以 F = 4 N 拉上顶端，算出 η = <b>83.33%</b>', c: () => !!M.act.pull && Math.abs(mechCalc().eta - 83.33) < 0.6 },
        { t: '把拉力调到 <b>6 N</b>（摩擦更大）：W总变大、η 降到 <b>55.56%</b>', c: () => M.p.F >= 5.9 && Math.abs(mechCalc().eta - 55.56) < 0.8 },
        { t: '记录两组数据：额外功越多，机械效率越低', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '斜面倾斜程度对机械效率的影响', tag: '八年级下 · 简单机械', desc: '把斜面高度从 0.2 m 抬到 0.6 m（长度不变），倾斜程度变大，机械效率升高。',
      build() { mechPick('incline', { m: 1, h: 0.2, L: 1.2, F: 4 }); mechRender(); },
      steps: [
        { t: 'h = <b>0.2 m</b> 时拉上去：W有 = 2 J、W总 = 4.8 J、η = <b>41.67%</b>', c: () => !!M.act.pull && M.p.h <= 0.25 && Math.abs(mechCalc().eta - 41.67) < 0.8 },
        { t: '把 h 调到 <b>0.6 m</b> 并把拉力调到 <b>6 N</b>（否则拉不动）：η 升到 <b>83.33%</b>', c: () => M.p.h >= 0.55 && M.p.F >= 5.9 && Math.abs(mechCalc().eta - 83.33) < 0.8 },
        { t: '记录数据：斜面越陡，机械效率越高', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '压强与压力大小有关', tag: '八年级下 · 压强', desc: '受力面积都是 50 cm²，把质量从 2 kg 加到 4 kg，压力翻倍，压强从 4 kPa 变 8 kPa，压痕变深。',
      build() { mechPick('pressure', { m: 2, S: 50 }); mechRender(); },
      steps: [
        { t: '2 kg 物体放在 50 cm² 沙面上：p = 20 N / 0.005 m² = <b>4 kPa</b>', c: () => Math.abs(mechCalc().kPa - 4) < 0.05 },
        { t: '把质量加到 <b>4 kg</b>：p = <b>8 kPa</b>，压痕更深', c: () => M.p.m >= 3.9 && Math.abs(mechCalc().kPa - 8) < 0.1 },
        { t: '记录数据：受力面积不变，压力越大压强越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '压强与受力面积有关', tag: '八年级下 · 压强', desc: '同一 2 kg 物体，受力面积从 50 cm² 换成 200 cm²（平放），压强从 4 kPa 降到 1 kPa。',
      build() { mechPick('pressure', { m: 2, S: 50 }); mechRender(); },
      steps: [
        { t: '侧放：S = 50 cm²，p = <b>4 kPa</b>', c: () => Math.abs(mechCalc().kPa - 4) < 0.05 },
        { t: '平放：S 调到 <b>200 cm²</b>，p 降到 <b>1 kPa</b>', c: () => M.p.S >= 195 && Math.abs(mechCalc().kPa - 1) < 0.05 },
        { t: '记录数据：压力不变时，受力面积越大压强越小', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '液体压强与深度有关', tag: '八年级下 · 压强', desc: '水中探头从 0.1 m 下潜到 0.4 m，压强计液面差从 1 kPa 增到 4 kPa。',
      build() { mechPick('liquid', { rho: 1, h: 0.1 }); mechRender(); },
      steps: [
        { t: '探头放到 h = <b>0.1 m</b>：p = ρgh = <b>1 kPa</b>', c: () => !!M.act.lower && Math.abs(mechCalc().kPa - 1) < 0.05 },
        { t: '下潜到 h = <b>0.4 m</b>：p = <b>4 kPa</b>', c: () => M.p.h >= 0.35 && Math.abs(mechCalc().kPa - 4) < 0.15 },
        { t: '转动探头朝向，同一深度各方向压强相等', c: () => !!M.act.side },
        { t: '记录数据：同种液体，深度越大压强越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '液体压强与液体密度有关', tag: '八年级下 · 压强', desc: '深度都是 0.2 m，水（1.0 g/cm³）1.99 kPa，浓盐水（1.3 g/cm³）2.59 kPa。',
      build() { mechPick('liquid', { rho: 1, h: 0.2 }); mechRender(); },
      steps: [
        { t: '水中 h = 0.2 m：p ≈ <b>2 kPa</b>', c: () => !!M.act.lower && Math.abs(mechCalc().kPa - 2) < 0.1 },
        { t: 'ρ 调到 <b>1.3 g/cm³</b>：同一深度 p ≈ <b>2.6 kPa</b>', c: () => M.p.rho >= 1.25 && mechCalc().kPa > 2.4 },
        { t: '记录数据：深度相同时，液体密度越大压强越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '液体压强公式 p = ρgh 验证', tag: '八年级下 · 压强', desc: '取 ρ = 1.2 g/cm³、h = 0.3 m，理论 p = 3.6 kPa，与压强计读数比对，验证公式。',
      build() { mechPick('liquid', { rho: 1.2, h: 0.3 }); mechRender(); },
      steps: [
        { t: '把 ρ 设为 <b>1.2 g/cm³</b>、h 设为 <b>0.3 m</b>', c: () => M.p.rho >= 1.15 && M.p.h >= 0.25 },
        { t: '把探头放入液体，读出 p = <b>3.6 kPa</b>', c: () => !!M.act.lower && Math.abs(mechCalc().kPa - 3.6) < 0.1 },
        { t: '与理论值 ρgh 对比，误差为零，记录数据', c: () => M.rows.length >= 1 }
      ]
    },
    /* ---------- v5.86 力学第三批：功和功率 / 机械能 / 连通器 ---------- */
    {
      name: '功的计算 W = Gh', tag: '八年级下 · 功和机械能', desc: '5 kg 的物体被匀速提升 2 m：拉力等于重力，做功 W = Gh = 100 J。',
      build() { mechPick('work', { m: 5, h: 2, t: 4 }); mechRender(); },
      steps: [
        { t: '看清物重：G = mg = <b>50 N</b>', c: () => Math.abs(mechCalc().G - 50) < 0.01 },
        { t: '把物体匀速提升到 <b>2 m</b> 高处', c: () => !!M.act.lift && Math.abs(mechCalc().W - 100) < 0.05 },
        { t: '记录数据：W = Gh = 50 N × 2 m = <b>100 J</b>', c: () => M.rows.length >= 1 }
      ]
    },
    {
      name: '功率表示做功快慢', tag: '八年级下 · 功和机械能', desc: '同样做 100 J 的功，用 4 s 完成是 25 W，用 10 s 完成只有 10 W——功率比的是快慢。',
      build() { mechPick('work', { m: 5, h: 2, t: 4 }); mechRender(); },
      steps: [
        { t: '提升 2 m 用时 <b>4 s</b>：P = 100 J ÷ 4 s = <b>25 W</b>', c: () => !!M.act.lift && Math.abs(mechCalc().P - 25) < 0.1 },
        { t: '把时间调到 <b>10 s</b>：功率降到 <b>10 W</b>', c: () => M.p.t >= 9.9 && Math.abs(mechCalc().P - 10) < 0.1 },
        { t: '记录两组数据：做功相同，用时越短功率越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '动能与速度有关', tag: '八年级下 · 功和机械能', desc: '同一小球从 0.4 m 与 1.6 m 处滚下，到底速度 2.83 m/s 与 5.66 m/s，动能与 v² 成正比。',
      build() { mechPick('energy', { m: 1, h: 0.4, loss: 0 }); mechRender(); },
      steps: [
        { t: 'm = 1 kg、h = <b>0.4 m</b>：释放后 v = <b>2.83 m/s</b>', c: () => !!M.act.release && Math.abs(mechCalc().v - 2.83) < 0.02 },
        { t: '把起始高度调到 <b>1.6 m</b>：v 升到 <b>5.66 m/s</b>，Ek 从 4 J 变 16 J', c: () => M.p.h >= 1.55 && Math.abs(mechCalc().v - 5.66) < 0.03 },
        { t: '记录数据：质量不变时，速度越大动能越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '动能与质量有关', tag: '八年级下 · 功和机械能', desc: '同样从 0.8 m 高处滚下，质量从 1 kg 增到 3 kg，动能从 8 J 增到 24 J，到底速度不变。',
      build() { mechPick('energy', { m: 1, h: 0.8, loss: 0 }); mechRender(); },
      steps: [
        { t: '1 kg 小球：Ep = Ek = <b>8 J</b>，v = 4 m/s', c: () => !!M.act.release && Math.abs(mechCalc().Ek - 8) < 0.05 },
        { t: '把质量调到 <b>3 kg</b>：Ek = <b>24 J</b>，v 仍是 4 m/s', c: () => M.p.m >= 2.9 && Math.abs(mechCalc().Ek - 24) < 0.1 && Math.abs(mechCalc().v - 4) < 0.02 },
        { t: '记录数据：同一高度，质量越大动能越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '重力势能与高度有关', tag: '八年级下 · 功和机械能', desc: '同一小球，高度 0.4 m 时 Ep = 4 J，1.6 m 时 Ep = 16 J。',
      build() { mechPick('energy', { m: 1, h: 0.4, loss: 0 }); mechRender(); },
      steps: [
        { t: 'h = <b>0.4 m</b>：Ep = mgh = <b>4 J</b>', c: () => Math.abs(mechCalc().Ep - 4) < 0.05 },
        { t: '把高度调到 <b>1.6 m</b>：Ep = <b>16 J</b>', c: () => M.p.h >= 1.55 && Math.abs(mechCalc().Ep - 16) < 0.1 },
        { t: '记录数据：质量不变时，高度越高重力势能越大', c: () => M.rows.length >= 1 }
      ]
    },
    {
      name: '机械能守恒与阻力损失', tag: '八年级下 · 功和机械能', desc: '无阻力时 Ep 全部转成 Ek；设 30% 阻力损失后，Ep = 8 J 只剩 Ek = 5.6 J，速度从 4 m/s 降到 3.35 m/s。',
      build() { mechPick('energy', { m: 1, h: 0.8, loss: 0 }); mechRender(); },
      steps: [
        { t: '阻力损失 <b>0%</b>：Ep = Ek = 8 J，v = <b>4 m/s</b>（机械能守恒）', c: () => !!M.act.release && Math.abs(mechCalc().v - 4) < 0.02 },
        { t: '把阻力损失调到 <b>30%</b>：Ek 只剩 <b>5.6 J</b>，v = 3.35 m/s', c: () => M.p.loss >= 25 && Math.abs(mechCalc().Ek - 5.6) < 0.15 },
        { t: '记录数据：有摩擦或空气阻力时机械能减少', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '连通器液面相平', tag: '八年级下 · 压强', desc: '粗细不同的三个容器底部连通，静止后液面总在同一水平面上。',
      build() { mechPick('connect', { rho: 1, h: 0.3 }); mechRender(); },
      steps: [
        { t: '向左侧容器倒水，看水在连通管里流动', c: () => !!M.act.pour },
        { t: '静置：三个容器液面<strong>相平</strong>（红色虚线）', c: () => !!M.act.settle },
        { t: '记录读数：各容器底部压强都是 ρgh = <b>3 kPa</b>', c: () => M.rows.length >= 1 }
      ]
    },
    {
      name: '连通器底部压强与液面高度', tag: '八年级下 · 压强', desc: '把液面从 0.1 m 抬到 0.4 m，底部压强从 1 kPa 增到 4 kPa，与容器粗细无关。',
      build() { mechPick('connect', { rho: 1, h: 0.1 }); mechRender(); },
      steps: [
        { t: '液面高 0.1 m：底部压强 <b>1 kPa</b>', c: () => !!M.act.settle && Math.abs(mechCalc().kPa - 1) < 0.05 },
        { t: '把液面抬到 <b>0.4 m</b>：压强 <b>4 kPa</b>', c: () => M.p.h >= 0.35 && Math.abs(mechCalc().kPa - 4) < 0.1 },
        { t: '记录数据：同一液体，底部压强只由液面高度决定', c: () => M.rows.length >= 2 }
      ]
    }
];
