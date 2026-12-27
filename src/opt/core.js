/* opt/core.js — 光学实验台（v5.87 第一批：光现象 + 透镜及其应用）
   与力学同样是「参数化实验装置」：右侧调参数（入射角、焦距、物距…），
   画布按模型实时重绘光路，读数由几何/公式给出，操作按钮推进实验动作（发光/观察/记录）。
   本批覆盖 5 个模型：光的反射、平面镜成像、光的折射、凸透镜成像、小孔成像。 */

export const O = {
  model: 'reflect',
  p: {},
  act: {},
  rows: [],
  t: 0
};

/* ---------------- 模型定义 ---------------- */
export const OPT = {
  reflect: {
    name: '光的反射', tag: '八年级上 · 光现象',
    desc: '一条入射光线射到平面镜上被反射：反射光线、入射光线分居法线两侧，反射角等于入射角。',
    params: [
      { k: 'inc', label: '入射角 i', unit: '°', min: 0, max: 80, step: 5, def: 40 }
    ],
    ops: [
      { id: 'emit', label: '发出一条入射光线' },
      { id: 'rec', label: '记录角度', rec: true }
    ]
  },
  mirror: {
    name: '平面镜成像', tag: '八年级上 · 光现象',
    desc: '蜡烛立在平面镜前：像与物到镜面距离相等、大小相等，是正立的虚像，镜后的像并不真实存在。',
    params: [
      { k: 'd', label: '物到镜面距离', unit: 'm', min: 0.2, max: 1.5, step: 0.1, def: 0.5 },
      { k: 'h', label: '物体高度', unit: 'm', min: 0.1, max: 0.5, step: 0.05, def: 0.3 }
    ],
    ops: [
      { id: 'place', label: '把蜡烛立在镜前' },
      { id: 'look', label: '从镜前观察虚像' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  refract: {
    name: '光的折射', tag: '八年级上 · 光现象',
    desc: '光从空气斜射入水或玻璃时传播方向发生偏折：折射角小于入射角，入射角越大折射角也越大。',
    params: [
      { k: 'inc', label: '入射角 i', unit: '°', min: 0, max: 80, step: 5, def: 45 },
      { k: 'n', label: '介质折射率 n', unit: '', min: 1.3, max: 1.9, step: 0.05, def: 1.33 }
    ],
    ops: [
      { id: 'shine', label: '让光射到分界面' },
      { id: 'rec', label: '记录角度', rec: true }
    ]
  },
  lens: {
    name: '凸透镜成像', tag: '八年级上 · 透镜及其应用',
    desc: '移动蜡烛改变物距 u：u > 2f 成倒立缩小的实像，f < u < 2f 成倒立放大的实像，u < f 成正立放大的虚像。',
    params: [
      { k: 'f', label: '焦距 f', unit: 'cm', min: 5, max: 20, step: 1, def: 10 },
      { k: 'u', label: '物距 u', unit: 'cm', min: 4, max: 60, step: 1, def: 30 }
    ],
    ops: [
      { id: 'place', label: '放好蜡烛、透镜与光屏' },
      { id: 'adjust', label: '移动光屏找到清晰的像' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  },
  pinhole: {
    name: '小孔成像', tag: '八年级上 · 光现象',
    desc: '光在同种均匀介质中沿直线传播：烛焰的光穿过小孔在光屏上形成倒立的实像，像高 = 物高 × 像距/物距。',
    params: [
      { k: 'H', label: '烛焰高度 H', unit: 'cm', min: 2, max: 8, step: 0.5, def: 4 },
      { k: 'u', label: '物到小孔距离 u', unit: 'cm', min: 5, max: 40, step: 1, def: 15 },
      { k: 'v', label: '光屏到小孔距离 v', unit: 'cm', min: 5, max: 40, step: 1, def: 15 }
    ],
    ops: [
      { id: 'light', label: '点燃蜡烛' },
      { id: 'observe', label: '看光屏上的像' },
      { id: 'rec', label: '记录数据', rec: true }
    ]
  }
};

/* ---------------- 参数与状态 ---------------- */
export function optDefaults(model) {
  const spec = OPT[model] || OPT.reflect;
  const p = {};
  spec.params.forEach(o => { p[o.k] = o.def; });
  return p;
}
export function optSet(model, patch) {
  if (!OPT[model]) return false;
  O.model = model;
  O.p = Object.assign(optDefaults(model), patch || {});
  O.act = {};
  ORENDER(); return true;
}
export function optParam(k, v) {
  if (!(k in O.p)) return;
  const cur = OPT[O.model] || OPT.reflect;
  const o = cur.params.find(x => x.k === k);
  let val = Number(v);
  if (!isFinite(val)) return;
  if (o) val = Math.min(o.max, Math.max(o.min, val));
  O.p[k] = val;
  ORENDER();
}
export function optAct(id) {
  const spec = OPT[O.model];
  const op = spec.ops.find(o => o.id === id);
  if (!op) return null;
  if (op.rec) return optRecord();
  O.act[id] = (O.act[id] || 0) + 1;
  /* 动作联动：观察虚像前必须先把蜡烛立起来；看像前必须已发光 */
  if (id === 'look' && !O.act.place) O.act.place = 1;
  if (id === 'adjust' && !O.act.place) O.act.place = 1;
  if (id === 'observe' && !O.act.light) O.act.light = 1;
  ORENDER();
  return true;
}
export function optReset(model) { optSet(model || O.model, {}); O.rows = []; }

/* ---------------- 计算与读数 ---------------- */
const q2 = v => Math.round(v * 100) / 100;
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

/* 凸透镜成像公式：1/f = 1/u + 1/v → v = uf/(u−f) */
export function lensImage(f, u) {
  if (!(f > 0) || !(u > 0)) return { v: 0, mag: 0, real: false, none: true, inv: false, big: false };
  if (Math.abs(u - f) < 1e-6) return { v: Infinity, mag: Infinity, real: false, none: true, inv: false, big: false };
  const v = u * f / (u - f);
  const mag = Math.abs(v / u);
  const real = v > 0;
  return { v: q2(v), mag: q2(mag), real, none: false, inv: real, big: mag > 1.02, small: mag < 0.98 };
}

export function optCalc() {
  const p = O.p, a = O.act, m = O.model;
  if (m === 'reflect') {
    const inc = p.inc || 0;
    return { inc: q2(inc), ref: q2(inc), sum: q2(inc * 2), norm: inc === 0 };
  }
  if (m === 'mirror') {
    const d = p.d || 0, h = p.h || 0;
    return { d: q2(d), dh: q2(d), h: q2(h), hh: q2(h), equal: true };
  }
  if (m === 'refract') {
    const inc = p.inc || 0, n = p.n || 1.33;
    const s = Math.sin(rad(inc)) / n;
    const r = deg(Math.asin(Math.min(1, s)));
    return { inc: q2(inc), ref: q2(r), n: q2(n), dev: q2(inc - r), smaller: r < inc || inc === 0 };
  }
  if (m === 'lens') {
    const f = p.f || 10, u = p.u || 30;
    const im = lensImage(f, u);
    const kind = im.none ? '不成像' :
      (im.real ? '倒立' + (im.big ? '放大' : (im.small ? '缩小' : '等大')) + '的实像'
        : '正立放大的虚像');
    return {
      f: q2(f), u: q2(u), v: im.none ? 0 : Math.abs(im.v), mag: im.none ? 0 : im.mag,
      real: im.real, none: im.none, kind,
      zone: u > 2 * f ? 'u > 2f' : (Math.abs(u - 2 * f) < 0.5 ? 'u = 2f' : (u > f ? 'f < u < 2f' : 'u < f'))
    };
  }
  /* pinhole */
  const H = p.H || 4, u = p.u || 15, v = p.v || 15;
  const hi = H * v / Math.max(0.1, u);
  return { H: q2(H), u: q2(u), v: q2(v), hi: q2(hi), ratio: q2(v / Math.max(0.1, u)), inverted: true };
}

export function optReadout() {
  const c = optCalc(), m = O.model;
  if (m === 'reflect') return [
    { label: '入射角 i', v: c.inc, u: '°' },
    { label: '反射角 r', v: c.ref, u: '°' },
    { label: 'i 与 r 的关系', v: c.inc === 0 ? '沿法线返回' : 'r = i', u: '', hi: true }
  ];
  if (m === 'mirror') return [
    { label: '物到镜面 d', v: c.d, u: 'm' },
    { label: '像到镜面 d′', v: c.dh, u: 'm' },
    { label: '像高 h′（虚像）', v: c.hh, u: 'm', hi: true }
  ];
  if (m === 'refract') return [
    { label: '入射角 i', v: c.inc, u: '°' },
    { label: '折射角 r', v: c.ref, u: '°' },
    { label: 'r < i（偏折）', v: c.smaller ? '✓' : '✗', u: '', hi: true }
  ];
  if (m === 'lens') return [
    { label: '物距 u', v: c.u, u: 'cm' },
    { label: '像距 v', v: c.v, u: 'cm' },
    { label: '像的性质', v: c.kind, u: '', hi: true }
  ];
  return [
    { label: '物高 H', v: c.H, u: 'cm' },
    { label: '物距 u / 像距 v', v: c.u + ' / ' + c.v, u: 'cm' },
    { label: '像高 h′（倒立实像）', v: c.hi, u: 'cm', hi: true }
  ];
}

/* ---------------- 数据记录 ---------------- */
export function optRecord() {
  const c = optCalc();
  const name = (OPT[O.model] || {}).name || '';
  O.rows.push(Object.assign({ model: O.model, name, at: Date.now() }, c));
  ORENDER();
  return { name };
}
export function optClearRows() { O.rows = []; ORENDER(); }
export function optCSV() {
  if (!O.rows.length) return '';
  const head = '序号,实验,读数\n';
  return '\ufeff' + head + O.rows.map((r, i) => (i + 1) + ',' + r.name + ',' + optRowText(r).replace(/,/g, '，')).join('\n');
}
export function optRowText(r) {
  if (r.model === 'reflect') return 'i=' + r.inc + '° · r=' + r.ref + '°';
  if (r.model === 'mirror') return 'd=' + r.d + 'm · d′=' + r.dh + 'm · h=h′=' + r.hh + 'm';
  if (r.model === 'refract') return 'i=' + r.inc + '° · r=' + r.ref + '° · n=' + r.n;
  if (r.model === 'lens') return 'u=' + r.u + 'cm · v=' + r.v + 'cm · ' + r.kind;
  return 'H=' + r.H + 'cm · u=' + r.u + 'cm · v=' + r.v + 'cm · h′=' + r.hi + 'cm';
}

/* ---------------- 画布（620×520） ---------------- */
let ORENDER = () => { };
export function optSetRenderer(fn) { ORENDER = fn || (() => { }); }

const oText = (x, y, s, o) => {
  o = o || {};
  return '<text x="' + x + '" y="' + y + '" fill="' + (o.fill || '#5b6c86') + '" font-size="' + (o.size || 13) +
    '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + (o.weight ? ' font-weight="' + o.weight + '"' : '') +
    (o.style ? ' style="' + o.style + '"' : '') + '>' + s + '</text>';
};
const oArrow = (x1, y1, x2, y2, color, w) =>
  '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color +
  '" stroke-width="' + (w || 2.5) + '" stroke-linecap="round" marker-end="url(#ah-' + color.replace('#', '') + ')"/>';
const ODEFS = ['#e8543f', '#2f8f4e', '#3f8cff', '#8a5cf6', '#e0a020'].map(c =>
  '<marker id="ah-' + c.replace('#', '') + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">' +
  '<path d="M0 0 L10 5 L0 10 z" fill="' + c + '"/></marker>').join('');

function svgOpen() {
  return '<defs>' + ODEFS + '</defs>' +
    '<rect x="0" y="0" width="620" height="520" fill="none"/>';
}
/* 法线：虚线 + 直角符号 */
function oNormal(x, y1, y2) {
  return '<line x1="' + x + '" y1="' + y1 + '" x2="' + x + '" y2="' + y2 + '" stroke="#9aa8bb"' +
    ' stroke-width="1.6" stroke-dasharray="7 6"/>';
}

function reflectScene() {
  const c = optCalc();
  const ox = 310, oy = 386, L = 240;
  const i = c.inc, ic = '#e8543f', rc = '#2f8f4e';
  const dx = Math.sin(rad(i)) * L, dy = Math.cos(rad(i)) * L;
  const si = Math.sin(rad(i)), ci = Math.cos(rad(i));
  let s = svgOpen();
  /* 镜面 + 背面斜线 */
  s += '<rect x="90" y="' + oy + '" width="440" height="14" fill="#cfe0f2" stroke="#8aa4c4"/>';
  for (let x = 96; x < 528; x += 14) {
    s += '<line x1="' + x + '" y1="' + (oy + 14) + '" x2="' + (x - 10) + '" y2="' + (oy + 26) + '" stroke="#b3c6dd" stroke-width="2"/>';
  }
  s += oNormal(ox, oy - L - 30, oy);
  s += oText(ox + 8, oy - L - 26, '法线', { size: 11.5, fill: '#8493a8' });
  s += oText(ox + 14, oy - 8, 'O', { size: 12, fill: '#5b6c86' });
  /* 入射光线（左上来） */
  s += oArrow(ox - dx, oy - dy, ox - 8 * si, oy - 8 * ci, ic, 2.6);
  /* 反射光线（右上走） */
  s += oArrow(ox + 8 * si, oy - 8 * ci, ox + dx, oy - dy, rc, 2.6);
  /* 角弧与标注 */
  if (i > 3) {
    const r1 = 58, r2 = 80;
    const a1 = -Math.PI / 2 - rad(i), a2 = -Math.PI / 2 + rad(i);
    s += '<path d="M' + (ox + r1 * Math.cos(a1)) + ' ' + (oy + r1 * Math.sin(a1)) + ' A' + r1 + ' ' + r1 + ' 0 0 0 ' + (ox + r1 * Math.cos(a2)) + ' ' + (oy + r1 * Math.sin(a2)) + '" fill="none" stroke="' + ic + '" stroke-width="1.4" opacity=".8"/>';
    s += '<path d="M' + (ox + r2 * Math.cos(a1)) + ' ' + (oy + r2 * Math.sin(a1)) + ' A' + r2 + ' ' + r2 + ' 0 0 1 ' + (ox + r2 * Math.cos(a2)) + ' ' + (oy + r2 * Math.sin(a2)) + '" fill="none" stroke="' + rc + '" stroke-width="1.4" opacity=".8"/>';
  }
  /* 标签沿各自光线外移，避免压在光线上 */
  const di = 0.70 * L;
  s += oText(ox - di * si - 22 * ci, oy - di * ci + 22 * si + 5, 'i = ' + c.inc + '°', { fill: ic, size: 13, anchor: 'end', weight: 600 });
  s += oText(ox + di * si + 22 * ci, oy - di * ci + 22 * si + 5, 'r = ' + c.ref + '°', { fill: rc, size: 13, weight: 600 });
  s += oText(310, 470, '反射角 r 总等于入射角 i，两条光线分居法线两侧、和法线在同一平面内', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  if (c.inc === 0) s += oText(310, 120, '垂直入射：入射角 0°，反射光线沿法线原路返回', { anchor: 'middle', size: 12.5, fill: '#8a5cf6' });
  return s;
}

function mirrorScene() {
  const c = optCalc();
  const mx = 310, top = 122, bot = 378;
  const SC = 110;                                  /* px / m */
  const hpx = Math.max(46, c.h * 240);
  const baseY = 378;
  const ox = Math.max(52, mx - c.d * SC), ix = mx + c.d * SC;
  const flameY = baseY - hpx;
  let s = svgOpen();
  /* 台面 */
  s += '<line x1="60" y1="' + baseY + '" x2="560" y2="' + baseY + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 镜面（立在台面上） */
  s += '<rect x="' + (mx - 5) + '" y="' + top + '" width="10" height="' + (bot - top) + '" fill="#dfeaf6" stroke="#8aa4c4"/>';
  for (let y = top + 4; y < bot - 4; y += 13) {
    s += '<line x1="' + (mx + 5) + '" y1="' + y + '" x2="' + (mx + 15) + '" y2="' + (y + 10) + '" stroke="#b3c6dd" stroke-width="1.8"/>';
  }
  s += oText(mx, top - 14, '平面镜', { anchor: 'middle', size: 12, fill: '#5b6c86' });
  if (!O.act.place) {
    s += oText(310, 250, '点操作栏「把蜡烛立在镜前」开始实验', { anchor: 'middle', size: 13, fill: '#8493a8' });
    return s;
  }
  /* 实物蜡烛 */
  s += '<rect x="' + (ox - 10) + '" y="' + flameY + '" width="20" height="' + hpx + '" rx="5" fill="#f6e4b8" stroke="#c9a86a"/>';
  s += '<path d="M' + ox + ' ' + (flameY - 22) + ' q8 10 0 20 q-8 -10 0 -20" fill="#f2a13c"/>';
  /* 虚像（镜后，虚线） */
  s += '<g opacity="' + (O.act.look ? '.95' : '.45') + '">' +
    '<rect x="' + (ix - 10) + '" y="' + flameY + '" width="20" height="' + hpx + '" rx="5" fill="none" stroke="#8a5cf6" stroke-width="1.8" stroke-dasharray="6 5"/>' +
    '<path d="M' + ix + ' ' + (flameY - 22) + ' q8 10 0 20 q-8 -10 0 -20" fill="none" stroke="#8a5cf6" stroke-width="1.6" stroke-dasharray="4 4"/></g>';
  /* 观察者与一条成像光路 */
  if (O.act.look) {
    const ex = Math.max(56, ox - 96), ey = Math.max(132, flameY - 96);
    const my = flameY + hpx * 0.55;
    s += '<line x1="' + (ox + 8) + '" y1="' + (flameY + 2) + '" x2="' + (mx - 6) + '" y2="' + my + '" stroke="#e8543f" stroke-width="1.8"/>';
    s += oArrow(mx - 4, my, ex + 10, ey + 9, '#e8543f', 1.8);
    s += '<line x1="' + (mx + 6) + '" y1="' + my + '" x2="' + ix + '" y2="' + (flameY + 2) + '" stroke="#e8543f" stroke-width="1.3" stroke-dasharray="5 4" opacity=".6"/>';
    s += '<circle cx="' + ex + '" cy="' + ey + '" r="7" fill="#fff" stroke="#3f8cff" stroke-width="2"/>';
    s += oText(ex, ey - 13, '眼睛', { anchor: 'middle', size: 11.5, fill: '#3f8cff' });
    s += oText(ix + 16, flameY + hpx * 0.8, '沿虚像方向射来', { size: 10.5, fill: '#b8923f' });
  }
  /* 物 / 像 标签 */
  s += oText(ox - 14, flameY - 4, '物', { anchor: 'end', size: 12.5, fill: '#8a6a30', weight: 600 });
  s += oText(ix, flameY - 34, '像（虚像）', { anchor: 'middle', size: 12.5, fill: '#8a5cf6', weight: 600 });
  /* 距离标注：左右各一条箭头，读数合并成一行，避免两个标签挤在一起 */
  const dy = baseY + 30;
  s += '<line x1="' + ox + '" y1="' + dy + '" x2="' + (mx - 2) + '" y2="' + dy + '" stroke="#3f8cff" stroke-width="1.6" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + (mx + 2) + '" y1="' + dy + '" x2="' + ix + '" y2="' + dy + '" stroke="#8a5cf6" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#ah-8a5cf6)" marker-start="url(#ah-8a5cf6)"/>';
  s += oText(310, dy + 22, 'd = ' + c.d + ' m　d′ = ' + c.dh + ' m（物像到镜面等距）', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  s += oText(310, 486, '像与物大小相等（h′ = ' + c.hh + ' m），是正立的虚像，不能用光屏承接', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  return s;
}

function refractScene() {
  const c = optCalc();
  const ox = 310, oy = 258, L = 210;
  const i = c.inc, r = c.ref;
  let s = svgOpen();
  /* 上方空气 / 下方介质 */
  s += '<rect x="54" y="' + oy + '" width="512" height="' + (452 - oy) + '" fill="#dceafb"/>';
  s += '<rect x="54" y="' + oy + '" width="512" height="' + (452 - oy) + '" fill="none" stroke="#a8c4e0"/>';
  s += '<line x1="34" y1="' + oy + '" x2="586" y2="' + oy + '" stroke="#7fa6cf" stroke-width="2.2"/>';
  s += oText(70, oy - 14, '空气', { size: 12.5, fill: '#7b8ba4', weight: 600 });
  s += oText(70, oy + 28, O.p.n >= 1.5 ? '玻璃' : '水', { size: 12.5, fill: '#3f6f9f', weight: 600 });
  s += oNormal(ox, oy - L - 26, oy + L);
  s += oText(ox + 8, oy - L - 30, '法线', { size: 11.5, fill: '#8493a8' });
  s += oText(ox - 15, oy - 10, 'O', { size: 12, fill: '#5b6c86' });
  const syn = Math.sin(rad(i)), cosn = Math.cos(rad(i));
  /* 入射光 */
  s += oArrow(ox - syn * L, oy - cosn * L, ox - 8 * syn, oy - 8 * cosn, '#e8543f', 2.6);
  /* 反射光（次要，虚线） */
  s += '<line x1="' + (ox + 8 * syn) + '" y1="' + (oy - 8 * cosn) + '" x2="' + (ox + syn * L) + '" y2="' + (oy - cosn * L) +
    '" stroke="#c9a86a" stroke-width="1.6" stroke-dasharray="8 6"/>';
  const di = 0.62 * L, dr = 0.62 * L;
  s += oText(ox + syn * L + 8, oy - cosn * L + 14, '反射光（次要）', { size: 11, fill: '#b8923f' });
  /* 折射光 */
  const sr = Math.sin(rad(r)), cr = Math.cos(rad(r));
  s += oArrow(ox + 8 * sr, oy + 8 * cr, ox + sr * L, oy + cr * L, '#2f8f4e', 2.6);
  /* 角度标签：沿光线外移，避开光路 */
  s += oText(ox - di * syn - 24 * cosn, oy - di * cosn + 24 * syn + 4, 'i = ' + c.inc + '°', { fill: '#e8543f', size: 13, anchor: 'end', weight: 600 });
  s += oText(ox + dr * sr + 22 * cr, oy + dr * cr + 22 * sr + 4, 'r = ' + c.ref + '°', { fill: '#2f8f4e', size: 13, weight: 600 });
  s += oText(310, 484, 'r < i：光从空气斜射入水/玻璃时，折射光线向法线偏折（垂直入射时不偏折）', { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  if (c.inc === 0) s += oText(310, 120, '垂直入射：i = r = 0°，光的传播方向不变', { anchor: 'middle', size: 12.5, fill: '#8a5cf6' });
  return s;
}

function lensScene() {
  const c = optCalc();
  const ax = 286;                                  /* 主光轴 y */
  const f = c.f, u = c.u;
  const isReal = c.real && !c.none;
  const isVirt = !c.real && !c.none;
  /* 自适应比例：把「物—透镜—像」全跨度塞进画布 */
  const leftCm = isReal || c.none ? u : u + Math.abs(c.v);
  const rightCm = isReal ? Math.abs(c.v) : Math.max(2 * f, u * 0.6);
  const sc = Math.min(6.2, 420 / Math.max(leftCm + 8, rightCm + 8));
  const lx = 34 + leftCm * sc + 12;
  const fpx = f * sc;
  const objX = lx - u * sc;
  const objH = 56;
  const tipY = ax - objH;
  let s = svgOpen();
  /* 主光轴 */
  s += '<line x1="26" y1="' + ax + '" x2="600" y2="' + ax + '" stroke="#b7c4d4" stroke-width="1.6"/>';
  s += oText(596, ax + 19, '主光轴', { size: 11, fill: '#a3b2c4', anchor: 'end' });
  /* 凸透镜 */
  s += '<path d="M' + lx + ' ' + (ax - 98) + ' q 26 98 0 196 q -26 -98 0 -196 z" fill="rgba(63,140,255,.14)" stroke="#3f8cff" stroke-width="2"/>';
  s += oText(lx, ax - 110, '凸透镜', { anchor: 'middle', size: 12, fill: '#3f8cff', weight: 600 });
  s += oText(lx, ax + 5, 'O', { size: 11.5, fill: '#3f8cff' });
  /* 焦点 / 二倍焦距 */
  [['F', -1], ['F′', 1]].forEach(function (pair) {
    const nm = pair[0], sg = pair[1];
    s += '<line x1="' + (lx + sg * fpx) + '" y1="' + (ax - 9) + '" x2="' + (lx + sg * fpx) + '" y2="' + (ax + 9) + '" stroke="#5b6c86" stroke-width="2"/>';
    s += oText(lx + sg * fpx, ax + 23, nm, { anchor: 'middle', size: 11.5, fill: '#5b6c86', weight: 600 });
    s += '<line x1="' + (lx + sg * 2 * fpx) + '" y1="' + (ax - 6) + '" x2="' + (lx + sg * 2 * fpx) + '" y2="' + (ax + 6) + '" stroke="#9aa8bb" stroke-width="1.5"/>';
    s += oText(lx + sg * 2 * fpx, ax + 23, '2' + nm, { anchor: 'middle', size: 10.5, fill: '#9aa8bb' });
  });
  if (!O.act.place) {
    s += oText(310, 150, '点操作栏「放好蜡烛、透镜与光屏」开始实验', { anchor: 'middle', size: 13, fill: '#8493a8' });
    return s;
  }
  /* 物（红色箭头） */
  s += oArrow(objX, ax, objX, tipY, '#e8543f', 3);
  s += oText(objX - 10, tipY - 6, '物', { anchor: 'end', size: 12, fill: '#e8543f', weight: 600 });
  /* ① 平行于主光轴 → 折射后过焦点 F′ */
  s += '<line x1="' + objX + '" y1="' + tipY + '" x2="' + lx + '" y2="' + tipY + '" stroke="#2f8f4e" stroke-width="1.8"/>';
  /* ② 过光心 → 方向不变 */
  s += '<line x1="' + objX + '" y1="' + tipY + '" x2="' + lx + '" y2="' + ax + '" stroke="#8a5cf6" stroke-width="1.6"/>';
  if (isReal) {
    const imgX = lx + c.v * sc;
    const imgH = Math.min(160, objH * c.mag);
    const iy = ax + imgH;
    s += oArrow(lx, tipY, imgX, iy, '#2f8f4e', 1.8);
    s += oArrow(lx, ax, imgX, iy, '#8a5cf6', 1.6);
    s += oArrow(imgX, ax, imgX, iy, '#e0a020', 3);
    s += oText(imgX + 12, iy + 26, '实像（倒立）', { size: 11.5, fill: '#b8923f', weight: 600 });
  } else if (c.none) {
    s += oArrow(lx, tipY, 588, tipY, '#2f8f4e', 1.6);
    s += oArrow(lx, ax, 588, ax + (ax - tipY) * 0 + 0, '#8a5cf6', 1.2);
    s += oText(lx + 150, tipY - 20, 'u = f：出射光线平行，不成像', { size: 12.5, fill: '#8a5cf6' });
  } else {
    /* 虚像：出射光线向右发散，反向延长线在物同侧交于虚像 */
    const imgX = lx - Math.abs(c.v) * sc;
    const imgH = Math.min(170, objH * c.mag);
    const iy = ax - imgH;
    s += oArrow(lx, tipY, 588, tipY - (tipY - ax) * 0.55, '#2f8f4e', 1.7);
    s += oArrow(lx, ax, 588, ax + 34, '#8a5cf6', 1.5);
    s += '<line x1="' + lx + '" y1="' + tipY + '" x2="' + imgX + '" y2="' + iy + '" stroke="#2f8f4e" stroke-width="1.3" stroke-dasharray="6 5" opacity=".8"/>';
    s += '<line x1="' + lx + '" y1="' + ax + '" x2="' + imgX + '" y2="' + iy + '" stroke="#8a5cf6" stroke-width="1.3" stroke-dasharray="6 5" opacity=".8"/>';
    s += '<line x1="' + imgX + '" y1="' + ax + '" x2="' + imgX + '" y2="' + iy + '" stroke="#e0a020" stroke-width="3" stroke-dasharray="8 5"/>';
    s += oText(imgX, iy - 12, '虚像（正立放大）', { anchor: 'middle', size: 11.5, fill: '#b8923f', weight: 600 });
  }
  /* 物距 / 像距标注：放在轴下方两条不同高度，避免与 F 标记相撞 */
  const uy = ax + 112;
  s += '<line x1="' + (objX + 6) + '" y1="' + uy + '" x2="' + (lx - 6) + '" y2="' + uy + '" stroke="#3f8cff" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + objX + '" y1="' + (ax + 16) + '" x2="' + objX + '" y2="' + (uy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += '<line x1="' + lx + '" y1="' + (ax + 16) + '" x2="' + lx + '" y2="' + (uy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += oText((objX + lx) / 2, uy + 18, 'u = ' + c.u + ' cm', { anchor: 'middle', size: 12, fill: '#3f8cff' });
  if (!c.none) {
    const imgX2 = isReal ? lx + c.v * sc : lx - Math.abs(c.v) * sc;
    const vy = isReal ? uy : uy + 44;
    s += '<line x1="' + lx + '" y1="' + vy + '" x2="' + imgX2 + '" y2="' + vy + '" stroke="#b8923f" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-e0a020)" marker-start="url(#ah-e0a020)"/>';
    s += oText((lx + imgX2) / 2, vy + 18, 'v = ' + Math.abs(c.v) + ' cm', { anchor: 'middle', size: 12, fill: '#b8923f' });
  }
  s += oText(310, 486, c.zone + '：' + c.kind + (c.none ? '' : '，放大率 ' + c.mag + ' 倍'), { anchor: 'middle', size: 12.5, fill: '#4b5f74' });
  return s;
}

function pinholeScene() {
  const c = optCalc();
  const tableY = 452, cy = 250;                    /* 台面 y / 小孔中心 y */
  const bx = 300;                                  /* 挡板 x */
  const upx = Math.max(70, Math.min(180, c.u * 5.2));
  const vpx = Math.max(80, Math.min(200, c.v * 5.2));
  const cx = bx - upx, sx = bx + vpx;
  const Hpx = Math.max(22, c.H * 8);               /* 物高（像素） */
  const hpx = Math.max(16, Math.min(150, Hpx * (c.v / Math.max(1, c.u))));
  const objTip = tableY - Hpx - 18;                /* 物（火焰尖） */
  let s = svgOpen();
  /* 台面 */
  s += '<line x1="28" y1="' + tableY + '" x2="592" y2="' + tableY + '" stroke="#c3d1e0" stroke-width="3"/>';
  /* 挡板与小孔 */
  s += '<rect x="' + (bx - 6) + '" y="128" width="12" height="' + (tableY - 128) + '" fill="#dbe6f2" stroke="#8aa4c4"/>';
  s += '<rect x="' + (bx - 9) + '" y="' + (cy - 6) + '" width="18" height="12" fill="#fff" stroke="#3f8cff" stroke-width="1.6"/>';
  s += oText(bx, 118, '带小孔的挡板', { anchor: 'middle', size: 12, fill: '#5b6c86' });
  /* 光屏 */
  s += '<rect x="' + (sx - 5) + '" y="150" width="10" height="' + (tableY - 150) + '" fill="#fdf6e6" stroke="#c9a86a"/>';
  s += oText(sx, 140, '光屏', { anchor: 'middle', size: 12, fill: '#8a6a30', weight: 600 });
  /* 蜡烛 */
  s += '<rect x="' + (cx - 14) + '" y="' + (tableY - 54) + '" width="28" height="54" rx="4" fill="#f6e4b8" stroke="#c9a86a"/>';
  s += '<path d="M' + cx + ' ' + (tableY - 54) + ' q9 12 0 24 q-9 -12 0 -24" fill="#f2a13c"/>';
  /* 物高标注 */
  s += '<line x1="' + (cx - 30) + '" y1="' + objTip + '" x2="' + (cx - 30) + '" y2="' + tableY + '" stroke="#e8543f" stroke-width="1.4" marker-end="url(#ah-e8543f)" marker-start="url(#ah-e8543f)"/>';
  s += oText(cx - 36, (objTip + tableY) / 2, 'H', { anchor: 'end', size: 11.5, fill: '#e8543f', weight: 600 });
  if (!O.act.light) {
    s += oText(cx, objTip - 16, '点操作栏「点燃蜡烛」', { anchor: 'middle', size: 12, fill: '#8493a8' });
  } else {
    /* 光路：物的上下端点经小孔到达光屏，上下颠倒 */
    const yA = objTip, yB = tableY;
    const imgTop = cy - (yB - cy) * (vpx / upx) * (hpx / Math.max(1, (yB - objTip) * vpx / upx)) - hpx / 2;
    const top = cy - hpx / 2, bot = cy + hpx / 2;
    s += '<line x1="' + cx + '" y1="' + yA + '" x2="' + (bx - 1) + '" y2="' + cy + '" stroke="#e8543f" stroke-width="1.8"/>';
    s += oArrow(bx + 1, cy, sx - 6, bot, '#e8543f', 1.8);
    s += '<line x1="' + (cx + 4) + '" y1="' + yB + '" x2="' + (bx - 1) + '" y2="' + cy + '" stroke="#e0a020" stroke-width="1.8"/>';
    s += oArrow(bx + 1, cy, sx - 6, top, '#e0a020', 1.8);
    if (O.act.observe) {
      s += '<rect x="' + (sx - 12) + '" y="' + top + '" width="8" height="' + hpx + '" fill="rgba(138,92,246,.28)" stroke="#8a5cf6"/>';
      s += oText(sx - 20, top - 10, '倒立的像 h′ = ' + c.hi + ' cm', { anchor: 'end', size: 12, fill: '#8a5cf6', weight: 600 });
    } else {
      s += oText(sx - 14, cy - hpx / 2 - 12, '点「看光屏上的像」', { anchor: 'end', size: 12, fill: '#8493a8' });
    }
  }
  /* 物距 / 像距：带箭头的尺寸线 */
  const dy = 486;
  s += '<line x1="' + cx + '" y1="' + dy + '" x2="' + (bx - 4) + '" y2="' + dy + '" stroke="#3f8cff" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + (bx + 4) + '" y1="' + dy + '" x2="' + sx + '" y2="' + dy + '" stroke="#3f8cff" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#ah-3f8cff)" marker-start="url(#ah-3f8cff)"/>';
  s += '<line x1="' + cx + '" y1="' + (tableY + 6) + '" x2="' + cx + '" y2="' + (dy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += '<line x1="' + bx + '" y1="' + (tableY + 6) + '" x2="' + bx + '" y2="' + (dy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += '<line x1="' + sx + '" y1="' + (tableY + 6) + '" x2="' + sx + '" y2="' + (dy + 6) + '" stroke="#cdd8e6" stroke-width="1"/>';
  s += oText((cx + bx) / 2, dy + 18, 'u = ' + c.u + ' cm', { anchor: 'middle', size: 12, fill: '#3f8cff' });
  s += oText((bx + sx) / 2, dy + 18, 'v = ' + c.v + ' cm', { anchor: 'middle', size: 12, fill: '#3f8cff' });
  s += oText(310, 516, '像高 h′ = H · v / u = ' + c.H + ' × ' + c.v + ' / ' + c.u + ' = ' + c.hi + ' cm（倒立实像，像的形状与孔的形状无关）', { anchor: 'middle', size: 11.5, fill: '#4b5f74' });
  return s;
}

export function optSVG() {
  const m = O.model;
  if (m === 'mirror') return mirrorScene();
  if (m === 'refract') return refractScene();
  if (m === 'lens') return lensScene();
  if (m === 'pinhole') return pinholeScene();
  return reflectScene();
}
