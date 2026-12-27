/* exp/catalog/opt.js — 光学 8 个教材实验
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
    }
];
