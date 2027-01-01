/* exp/catalog/opt.js — 光与热 18 个教材实验（v5.95 光学 8；v5.97 追加光学 5 + 热学 4；v5.122 追加热学 1）
   v5.95 从 exp/catalog.js 拆出（原样搬移，条目与判定条件一字未改）。
   这里只放数据：每条 { name, tag, desc, build(), steps[], check() }，判分逻辑仍在条目自己的 check 里。 */
import { O, optCalc } from '../../opt/core.js';
import { optPick, optRender } from '../../opt/ui.js';


export const OPT_EXPS = [
    {
      name: '探究光的反射规律', tag: '八年级上 · 光现象', desc: '改变入射角，量出对应的反射角：两条光线分居法线两侧，反射角始终等于入射角。',
      build() { optPick('reflect', { inc: 40 }); optRender(); },
      steps: [
        { t: '发出一条入射光线（右侧「发出一条入射光线」），入射角 40°', c: () => !!O.act.emit && O.p.inc > 35 && O.p.inc < 45 },
        { t: '读出反射角：也是 <b>40°</b>，反射角等于入射角', c: () => { const c = optCalc(); return !!O.act.emit && Math.abs(c.ref - 40) < 0.5; } },
        { t: '把入射角改成 <b>20°</b>：反射角同步变成 20°，两者一起变小', c: () => { const c = optCalc(); return O.p.inc <= 20 && Math.abs(c.ref - 20) < 0.5; } },
        { t: '再改成 <b>70°</b>：反射角仍与之相等，说明 r = i 是普遍规律', c: () => { const c = optCalc(); return O.p.inc >= 70 && Math.abs(c.ref - 70) < 0.5; } },
        { t: '记录至少两组数据', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '平面镜成像的特点', tag: '八年级上 · 光现象', desc: '蜡烛在镜前 0.5 m 处，镜后的像也在 0.5 m 处、大小一样，而且是正立的虚像。',
      build() { optPick('mirror', { d: 0.5, h: 0.3 }); optRender(); },
      warns: [{ m: '平面镜成的是虚像，拿光屏到镜后去接是接不到的', w: () => !!O.act.look && O.p.d > 1.2 }],
      steps: [
        { t: '把蜡烛立在镜前（右侧「把蜡烛立在镜前」），物距 0.5 m', c: () => !!O.act.place && O.p.d > 0.45 && O.p.d < 0.55 },
        { t: '从镜前观察虚像：像距 <b>0.5 m</b>，与物距相等', c: () => { const c = optCalc(); return !!O.act.look && Math.abs(c.dh - c.d) < 0.01; } },
        { t: '把物距改成 <b>1.0 m</b>：像距同步变 1.0 m，像的大小不变', c: () => { const c = optCalc(); return O.p.d >= 0.95 && Math.abs(c.dh - c.d) < 0.01; } },
        { t: '记录数据：物像等距、等大、正立虚像', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '光从空气斜射入水中', tag: '八年级上 · 光现象', desc: '光斜射到水面上，一部分反射、一部分折射进入水中，折射角比入射角小。',
      build() { optPick('refract', { inc: 45, n: 1.33 }); optRender(); },
      steps: [
        { t: '让光射到水面（入射角 45°），观察光线在水面 <b>偏折</b>', c: () => !!O.act.shine && Math.abs(O.p.inc - 45) < 0.5 },
        { t: '读出折射角：约 <b>32°</b>，比入射角小', c: () => { const c = optCalc(); return c.ref > 30 && c.ref < 34; } },
        { t: '把入射角减到 <b>0°</b>（垂直入射）：光不偏折，r = i = 0°', c: () => { const c = optCalc(); return O.p.inc === 0 && c.ref === 0; } },
        { t: '换玻璃（n = 1.5），入射角 45°：折射角更小，约 <b>28°</b>', c: () => { const c = optCalc(); return O.p.n >= 1.5 && O.p.inc >= 44 && c.ref > 27 && c.ref < 29; } },
        { t: '记录至少两组数据', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '小孔成像：像的形状与大小', tag: '八年级上 · 光现象', desc: '光沿直线传播，烛焰的光穿过小孔在光屏上成倒立的实像，像的大小由像距与物距之比决定。',
      build() { optPick('pinhole', { H: 4, u: 15, v: 15 }); optRender(); },
      steps: [
        { t: '点燃蜡烛并看光屏上的像：<b>倒立</b>的实像', c: () => !!O.act.light && !!O.act.observe },
        { t: '物距 = 像距 = 15 cm 时，像高等于物高 <b>4 cm</b>', c: () => { const c = optCalc(); return Math.abs(c.hi - 4) < 0.1; } },
        { t: '把光屏移远到 <b>30 cm</b>：像高变成 <b>8 cm</b>，像变大但仍倒立', c: () => { const c = optCalc(); return O.p.v >= 30 && Math.abs(c.hi - 8) < 0.2; } },
        { t: '把物距也拉到 30 cm（v = 30）：像高回到 4 cm，说明关键看 v/u 的比', c: () => { const c = optCalc(); return O.p.u >= 30 && Math.abs(c.ratio - 1) < 0.05; } },
        { t: '记录数据', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '凸透镜成倒立缩小的实像（u > 2f）', tag: '八年级上 · 透镜及其应用', desc: 'f = 10 cm、物距 30 cm（u > 2f）：光屏上得到倒立缩小的实像，照相机就是这个原理。',
      build() { optPick('lens', { f: 10, u: 30 }); optRender(); },
      steps: [
        { t: '放好蜡烛、透镜与光屏（f = 10 cm，u = 30 cm）', c: () => !!O.act.place && O.p.u > 29 && O.p.u < 31 },
        { t: '移动光屏找到清晰的像：像距约 <b>15 cm</b>', c: () => { const c = optCalc(); return !!O.act.adjust && Math.abs(c.v - 15) < 0.5; } },
        { t: '看像的性质：<b>倒立、缩小的实像</b>（放大率 0.5）', c: () => { const c = optCalc(); return c.kind.indexOf('缩小') > -1 && Math.abs(c.mag - 0.5) < 0.02; } },
        { t: '记录数据', c: () => O.rows.length >= 1 }
      ]
    },
    {
      name: '凸透镜成倒立放大的实像（f < u < 2f）', tag: '八年级上 · 透镜及其应用', desc: '物距从 30 cm 移到 15 cm（f < u < 2f）：像变成倒立放大的实像，像距大于 2f。',
      build() { optPick('lens', { f: 10, u: 15 }); optRender(); },
      steps: [
        { t: '把物距调到 <b>15 cm</b>（f < u < 2f）', c: () => !!O.act.place && O.p.u > 14 && O.p.u < 16 },
        { t: '移动光屏找像：像距约 <b>30 cm</b>，比物距还大', c: () => { const c = optCalc(); return !!O.act.adjust && Math.abs(c.v - 30) < 1; } },
        { t: '像的性质：<b>倒立、放大</b>的实像（放大率 2 倍）——投影仪原理', c: () => { const c = optCalc(); return c.kind.indexOf('放大') > -1 && Math.abs(c.mag - 2) < 0.06; } },
        { t: '记录数据', c: () => O.rows.length >= 1 }
      ]
    },
    {
      name: '凸透镜成正立放大的虚像（u < f）', tag: '八年级上 · 透镜及其应用', desc: '物距 6 cm（u < f）：光屏上得不到像，从透镜另一侧看过去是正立放大的虚像，这就是放大镜。',
      build() { optPick('lens', { f: 10, u: 6 }); optRender(); },
      warns: [{ m: 'u < f 时折射光线不相交，光屏上永远接不到像——只能透过透镜看虚像', w: () => O.p.u < O.p.f && !!O.act.adjust }],
      steps: [
        { t: '把物距调到 <b>6 cm</b>（u < f）', c: () => !!O.act.place && O.p.u > 5 && O.p.u < 7 },
        { t: '看读数：像的性质是 <b>正立放大的虚像</b>，与物同侧', c: () => { const c = optCalc(); return c.kind.indexOf('虚像') > -1; } },
        { t: '把物距减到 <b>4 cm</b>：仍是正立放大的虚像，但放大率反而变小——<b>越靠近焦点像越大</b>', c: () => { const c = optCalc(); return O.p.u <= 4 && c.kind.indexOf('虚像') > -1 && c.mag < 1.8; } },
        { t: '记录数据', c: () => O.rows.length >= 1 }
      ]
    },
    {
      name: '凸透镜成像规律：物距变化时像怎么变', tag: '八年级上 · 透镜及其应用', desc: '把物距从 30 cm 一路调到 6 cm，看像距与像的大小怎么连续变化，把规律串成一条线。',
      build() { optPick('lens', { f: 10, u: 30 }); optRender(); },
      steps: [
        { t: 'f = 10 cm，u = 30 cm：倒立缩小的实像，v ≈ 15 cm', c: () => { const c = optCalc(); return Math.abs(c.u - 30) < 0.5 && Math.abs(c.v - 15) < 0.5 && c.real; } },
        { t: 'u 减到 <b>20 cm</b>（= 2f）：像距也是 20 cm，倒立等大的实像（放大率 1）', c: () => { const c = optCalc(); return Math.abs(c.u - 20) < 0.5 && Math.abs(c.mag - 1) < 0.03; } },
        { t: 'u 再减到 <b>15 cm</b>：倒立放大的实像，v = 30 cm', c: () => { const c = optCalc(); return Math.abs(c.u - 15) < 0.5 && Math.abs(c.v - 30) < 1; } },
        { t: 'u 减到 <b>10 cm</b>（= f）：折射光平行射出，<b>不成像</b>', c: () => { const c = optCalc(); return Math.abs(c.u - 10) < 0.5 && c.none; } },
        { t: 'u 减到 <b>6 cm</b>（< f）：变正立放大的虚像——一倍焦距分虚实', c: () => { const c = optCalc(); return O.p.u <= 6 && c.kind.indexOf('虚像') > -1; } },
        { t: '记录至少三组数据，把 u、v、像的性质列在一起', c: () => O.rows.length >= 3 }
      ]
    },
    /* ================= v5.97 新增：光（影子 / 色散 / 凹透镜 / 全反射） ================= */
    {
      name: '光的直线传播与影子', tag: '八年级上 · 光现象', desc: '点光源的光沿直线传播，被不透明物体挡住形成影子：光源越近、屏越远，影子越大。',
      build() { optPick('shadow', { H: 4, u: 20, v: 20 }); optRender(); },
      steps: [
        { t: '打开点光源，在物体后放光屏：屏上出现影子，长 <b>8 cm</b>', c: () => { const c = optCalc(); return !!O.act.light && !!O.act.screen && Math.abs(c.L - 8) < 0.2; } },
        { t: '把光源移近到 u = <b>10 cm</b>：影子变长到 <b>12 cm</b>（光张得更开）', c: () => { const c = optCalc(); return O.p.u <= 10 && Math.abs(c.L - 12) < 0.3; } },
        { t: '光源回 20 cm、光屏移远到 v = <b>40 cm</b>：影子同样变长到 <b>12 cm</b>', c: () => { const c = optCalc(); return O.p.u >= 20 && O.p.v >= 40 && Math.abs(c.L - 12) < 0.3; } },
        { t: '记录至少两组数据（H、u、v、影长 L）', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '光的色散：白光分解成七色', tag: '八年级上 · 光现象', desc: '白光斜射入三棱镜，被分解成红橙黄绿蓝靛紫：玻璃对紫光折射率最大，紫光偏折最厉害。',
      build() { optPick('disperse', { inc: 50 }); optRender(); },
      steps: [
        { t: '让白光斜射入三棱镜（入射角 50°）', c: () => !!O.act.shine && O.p.inc > 45 && O.p.inc < 55 },
        { t: '看光屏上的彩色光带：<b>红在最上、紫在最下</b>', c: () => !!O.act.screen },
        { t: '读读数：紫光折射角比红光<b>更小</b>（偏折更大）—— 色散的原因', c: () => { const c = optCalc(); return c.rviolet < c.rred && c.spread > 0.2; } },
        { t: '把入射角加到 <b>70°</b>：各种色光偏折都变大，色散更明显', c: () => { const c = optCalc(); return O.p.inc >= 70 && c.spread > 0.5; } },
        { t: '记录数据', c: () => O.rows.length >= 1 }
      ]
    },
    {
      name: '凹透镜成像：永远正立缩小', tag: '八年级上 · 透镜及其应用', desc: '凹透镜对光发散，无论物距多大都成正立缩小的虚像，像与物同侧——近视眼镜就是凹透镜。',
      build() { optPick('concave', { f: 10, u: 20 }); optRender(); },
      steps: [
        { t: '放好蜡烛与凹透镜（f = 10 cm，u = 20 cm）', c: () => !!O.act.place && O.p.f >= 10 && O.p.u >= 20 },
        { t: '透过凹透镜看像：<b>正立、缩小的虚像</b>，虚像距约 <b>6.7 cm</b>', c: () => { const c = optCalc(); return !!O.act.look && c.mag < 1 && c.v > 6 && c.v < 7; } },
        { t: '把物距拉到 <b>40 cm</b>：放大率更小（约 0.2），还是正立缩小的虚像', c: () => { const c = optCalc(); return O.p.u >= 40 && c.mag < 0.25 && c.kind.indexOf('缩小') > -1; } },
        { t: '记录数据', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '全反射与临界角', tag: '八年级上 · 光现象', desc: '光从玻璃射向空气时，入射角超过临界角 C = arcsin(1/n)，折射光消失、光全部反射——光导纤维的原理。',
      build() { optPick('totrefl', { inc: 30, n: 1.5 }); optRender(); },
      warns: [{ m: '临界角只跟介质和空气的折射率有关：n 越大，临界角越小', w: () => O.p.n >= 1.9 }],
      steps: [
        { t: '让光从玻璃（n = 1.5）射向空气，入射角 30°：有折射光也有反射光', c: () => { const c = optCalc(); return !!O.act.shine && !c.tot && Math.abs(c.crit - 41.8) < 1; } },
        { t: '把入射角加到 <b>45°</b>（> 临界角 41.8°）：折射光消失，发生<b>全反射</b>', c: () => { const c = optCalc(); return O.p.inc >= 45 && c.tot; } },
        { t: '把折射率换成 <b>2.0</b>：临界角降到 <b>30°</b>，入射角 45° 仍全反射', c: () => { const c = optCalc(); return O.p.n >= 2 && c.tot && Math.abs(c.crit - 30) < 1; } },
        { t: '记录数据（i、n、临界角、是否全反射）', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '近视眼镜：凹透镜的矫正作用', tag: '八年级上 · 透镜及其应用', desc: '近视眼像成在视网膜前，需要凹透镜先把光发散一点。比较不同焦距的凹透镜对像的位置的影响。',
      build() { optPick('concave', { f: 15, u: 25 }); optRender(); },
      steps: [
        { t: '换一副「度数低」的凹透镜（f = 15 cm），物距 25 cm，看虚像位置', c: () => { const c = optCalc(); return !!O.act.look && O.p.f >= 15 && c.v > 9 && c.v < 10; } },
        { t: '换成「度数高」的凹透镜（f = <b>5 cm</b>）：虚像更靠近透镜，发散能力更强', c: () => { const c = optCalc(); return O.p.f <= 5 && c.v < 5; } },
        { t: '记录两组数据对比', c: () => O.rows.length >= 2 }
      ]
    },
    /* ================= v5.97 新增：热（温度计 / 熔化 / 沸腾 / 热平衡） ================= */
    {
      name: '温度计的使用与读数', tag: '八年级上 · 物态变化', desc: '液体温度计靠热胀冷缩工作：读数时视线要与液柱上表面相平，玻璃泡要全部浸入液体。',
      build() { optPick('thermo', { t: 20 }); optRender(); },
      warns: [{ m: '读数时温度计不能离开被测液体，也不能当搅拌棒用', w: () => !!O.act.read && O.p.t > 90 }],
      steps: [
        { t: '把温度计插入液体（玻璃泡全部浸入，不碰杯壁杯底）', c: () => !!O.act.insert },
        { t: '平视读出温度：液柱在 <b>20 ℃</b> 刻度处', c: () => { const c = optCalc(); return !!O.act.read && Math.abs(c.t - 20) < 0.5; } },
        { t: '液体升温到 <b>80 ℃</b>：液柱上升，读数变 80 ℃', c: () => { const c = optCalc(); return O.p.t >= 80 && Math.abs(c.t - 80) < 0.5; } },
        { t: '换成冰水混合物 <b>0 ℃</b> 附近（−10 ℃）：液柱降到 0 以下，说明量程要够', c: () => { const c = optCalc(); return O.p.t <= -10 && c.t < 0; } },
        { t: '记录至少两组读数', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '晶体熔化时温度不变（海波）', tag: '八年级上 · 物态变化', desc: '海波熔点 48 ℃：加热到熔点后继续吸热，温度却停在 48 ℃ 不变，直到全部熔化完才继续升温。',
      build() { optPick('melt', { tt: 0 }); optRender(); },
      steps: [
        { t: '开始加热，观察温度升高（0~2 min：20 ℃ → 48 ℃）', c: () => !!O.act.heat && O.p.tt >= 1.5 && O.p.tt <= 2.5 },
        { t: '温度到 <b>48 ℃</b> 后进入熔化阶段：温度<b>不再升高</b>', c: () => { const c = optCalc(); return O.p.tt >= 3 && O.p.tt <= 7 && c.plateau && c.t === 48; } },
        { t: '观察状态：<b>固液共存</b>，说明熔化过程吸热但温度不变', c: () => { const c = optCalc(); return O.p.tt >= 3 && c.state.indexOf('固液') > -1; } },
        { t: '熔完后（t > 8 min）继续吸热，温度重新升高', c: () => { const c = optCalc(); return O.p.tt > 8 && c.t > 48; } },
        { t: '记录 48 ℃ 平台前后各一组数据', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '水沸腾时温度不变', tag: '八年级上 · 物态变化', desc: '水沸腾时不断吸热，温度却保持沸点不变；沸腾在液体内部和表面同时发生，比蒸发剧烈。',
      build() { optPick('boil', { tt: 0, p: 1 }); optRender(); },
      steps: [
        { t: '给水加热：温度从 20 ℃ 一路升到 <b>100 ℃</b>', c: () => !!O.act.heat && O.p.tt >= 7 && Math.abs(optCalc().bp - 100) < 0.5 },
        { t: '继续加热到 8 min 之后：温度停在 <b>100 ℃ 不变</b>，水中大量气泡上升变大', c: () => { const c = optCalc(); return O.p.tt >= 9 && c.boiling && c.t === 100; } },
        { t: '把气压调到 <b>0.8 标准大气压</b>：沸点降到约 <b>80 ℃</b>（气压越低沸点越低）', c: () => { const c = optCalc(); return O.p.p <= 0.8 && c.bp < 85; } },
        { t: '记录沸点前后各一组数据', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '热平衡：冷热水混合求末温', tag: '九年级上 · 内能', desc: '不计热损失时高温物体放出的热量等于低温物体吸收的热量：末温由质量与初温共同决定。',
      build() { optPick('heatmix', { m1: 100, t1: 80, m2: 100, t2: 20 }); optRender(); },
      steps: [
        { t: '100 g 80 ℃ 热水 + 100 g 20 ℃ 冷水，把冷水倒入热水', c: () => !!O.act.mix && O.p.m1 === 100 && O.p.m2 === 100 },
        { t: '读末温：<b>50 ℃</b>（等质量时正好取中间值）', c: () => { const c = optCalc(); return Math.abs(c.tmix - 50) < 0.5; } },
        { t: '把热水加到 <b>300 g</b>（冷水仍是 100 g）：末温升到 <b>65 ℃</b> 左右，靠近热水初温', c: () => { const c = optCalc(); return O.p.m1 >= 300 && c.tmix > 63 && c.tmix < 67; } },
        { t: '读放热与吸热：Q放 = Q吸，验证热平衡', c: () => { const c = optCalc(); return !!O.act.read && Math.abs(c.qout - c.qin) < 0.05; } },
        { t: '记录至少两组数据', c: () => O.rows.length >= 2 }
      ]
    },
    /* ---- v5.122 新增：比热容对比 ---- */
    {
      name: '比热容：水与食用油加热对比', tag: '九年级上 · 内能与比热容', desc: '质量相同的水和食用油，用同样的电加热器加热同样的时间：水升温慢、油升温快，说明水的比热容大。',
      build() { optPick('specheat', { mass: 200, P: 100, tt: 0 }); optRender(); },
      warns: [{ m: '两杯液体的质量要相同、加热功率要相同，否则比较不出比热容的差别', w: () => O.p.mass !== 200 }],
      steps: [
        { t: '点「同时给水和油加热」，把时间调到 <b>2 min</b>', c: () => !!O.act.heat && O.p.tt >= 2 - 0.01 },
        { t: '读两支温度计：水约 <b>34 ℃</b>、油约 <b>49 ℃</b>，油升得更快', c: () => { const c = optCalc(); return !!O.act.observe && c.to > c.tw + 10; } },
        { t: '继续加热到 <b>6 min</b>：油升到 <b>100 ℃ 以上</b>，水才 63 ℃ 左右', c: () => { const c = optCalc(); return c.tt >= 6 && c.to > 100 && c.tw < 70; } },
        { t: '比一比：油升高的温度约为水的 <b>2 倍</b>（Δt = Q/(c·m)，c 越大升温越慢）', c: () => { const c = optCalc(); return c.dtw > 0 && Math.abs(c.dto / c.dtw - 2) < 0.12; } },
        { t: '记录至少两组数据', c: () => O.rows.length >= 2 }
      ]
    }
];
