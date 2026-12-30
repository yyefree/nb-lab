import { P, PARTS, TB, addTable, groupAllParts, groupDesc, key, renderPhy, setPhyView, solveCircuit, syncTbLayer } from './core.js';
import { ctlClearAll } from './ctl.js';
import { energyReset } from './energy.js';
let PHY_INSP_RENDER = () => {};
/* 属性卡渲染由 insp.js 注册，避免 presets ↔ insp 循环依赖 */
export function setPhyInspRender(fn) { PHY_INSP_RENDER = fn; }
import { $, clamp, toast } from '../core/util.js';
/* phy/presets.js — 物理台的小工具与实验预设（v5.120 从 phy/ui.js 拆出）
   器材尺寸、图标、复制/批量复制、加器材，以及各实验的预设摆位；status 也在这里。 */
const CTL_SZ_UI = p => { const d = PARTS[p.type] || { w: 60, h: 40 }; return { w: d.w, h: d.h }; };

/* 哪些元件需要显示电能/发热量（纯电阻类） */
function needEnergy(type) { return type === 'bulb' || type === 'bulbt' || type === 'resistor' || type === 'rheostat' || type === 'motor' || type === 'electromagnet'; }

/* ---------- 物理：交互 ---------- */
const PHY_TOOLS = ['battery', 'battery2', 'acsource', 'switch', 'spdt', 'bulb', 'bulbt', 'resistor', 'rheostat', 'ammeter', 'voltmeter', 'electromagnet', 'motor', 'transistor', 'ohmmeter'];

/* 红表笔插孔 × 挡位 的说明文字 */
function getJackHint(jr, mode) {
  const voltMode = mode === 'dcv' || mode === 'acv';
  if (mode === 'dca') return jr === 'a' ? '测电流：红表笔插 <b>A 孔</b>，表笔<b>串联</b>在电路里。' : '测电流应把红表笔改插 <b>A 孔</b>。';
  if (mode === 'hfe') return 'hFE 挡不用表笔，靠表面右下角的八孔插座测三极管。';
  return jr === 'v' ? `测${voltMode ? '电压' : '电阻/通断'}：红表笔插 <b>VΩ 孔</b>${voltMode ? '，表笔<b>并联</b>在被测元件两端' : ''}。` : `测${voltMode ? '电压' : '电阻/通断'}应用 <b>VΩ 孔</b>，插在 A 孔会短路。`;
}
const PHY_ICONS = {
  battery: '<line x1="12" y1="7" x2="12" y2="23" stroke="#9dc2ff" stroke-width="2.4"/><line x1="19" y1="11" x2="19" y2="19" stroke="#9dc2ff" stroke-width="2.4"/><line x1="26" y1="7" x2="26" y2="23" stroke="#9dc2ff" stroke-width="2.4"/><line x1="33" y1="11" x2="33" y2="19" stroke="#9dc2ff" stroke-width="2.4"/>',
  acsource: '<circle cx="22" cy="15" r="9" fill="none" stroke="#ff9d8f" stroke-width="2"/><path d="M15,15 q1.8,-5 3.5,0 t3.5,0 t3.5,0 t3.5,0" fill="none" stroke="#ff9d8f" stroke-width="1.6"/>',
  switch: '<circle cx="12" cy="20" r="2.2" fill="#9dc2ff"/><circle cx="30" cy="20" r="2.2" fill="#9dc2ff"/><line x1="12" y1="20" x2="28" y2="9" stroke="#ffb27a" stroke-width="2.2" stroke-linecap="round"/>',
  spdt: '<circle cx="9" cy="11" r="2.2" fill="#9dc2ff"/><circle cx="31" cy="11" r="2.2" fill="#9dc2ff"/><circle cx="20" cy="27" r="2.2" fill="#9dc2ff"/><line x1="20" y1="27" x2="9" y2="11" stroke="#63dfa1" stroke-width="2.2" stroke-linecap="round"/>',
  battery2: '<line x1="9" y1="10" x2="9" y2="24" stroke="#ffd166" stroke-width="2"/><line x1="14" y1="14" x2="14" y2="20" stroke="#ffd166" stroke-width="2"/><line x1="19" y1="10" x2="19" y2="24" stroke="#ffd166" stroke-width="2"/><line x1="24" y1="14" x2="24" y2="20" stroke="#ffd166" stroke-width="2"/><line x1="29" y1="10" x2="29" y2="24" stroke="#ffd166" stroke-width="2"/>',
  bulb: '<circle cx="20" cy="14" r="7.5" fill="none" stroke="#ffd166" stroke-width="1.8"/><line x1="15" y1="9" x2="25" y2="19" stroke="#ffd166" stroke-width="1.6"/><line x1="25" y1="9" x2="15" y2="19" stroke="#ffd166" stroke-width="1.6"/>',
  bulbt: '<circle cx="18" cy="15" r="7" fill="none" stroke="#ffb27a" stroke-width="1.8"/><path d="M14,10 l4,5 l-2,1 l4,4" fill="none" stroke="#ffb27a" stroke-width="1.4"/><text x="28" y="12" font-size="9" font-weight="700" fill="#e08a3c">°</text><text x="12" y="30" font-size="7" fill="#c1761a">R∝T</text>',
  resistor: '<rect x="8" y="12" width="24" height="10" fill="none" stroke="#9dc2ff" stroke-width="1.8"/><line x1="4" y1="17" x2="8" y2="17" stroke="#9dc2ff" stroke-width="1.8"/><line x1="32" y1="17" x2="36" y2="17" stroke="#9dc2ff" stroke-width="1.8"/>',
  rheostat: '<rect x="7" y="13" width="26" height="9" fill="none" stroke="#9dc2ff" stroke-width="1.8"/><polygon points="20,3 16.5,8 23.5,8" fill="#5b9bff"/><line x1="20" y1="8" x2="20" y2="13" stroke="#5b9bff" stroke-width="1.8"/>',
  ammeter: '<circle cx="20" cy="16" r="9" fill="none" stroke="#7fb2ff" stroke-width="1.8"/><text x="20" y="20" font-size="10" font-weight="700" fill="#7fb2ff" text-anchor="middle">A</text>',
  voltmeter: '<circle cx="20" cy="16" r="9" fill="none" stroke="#ffc46b" stroke-width="1.8"/><text x="20" y="20" font-size="10" font-weight="700" fill="#ffc46b" text-anchor="middle">V</text>',
  electromagnet: '<rect x="9" y="9" width="22" height="14" rx="2" fill="none" stroke="#9dc2ff" stroke-width="1.5"/><path d="M12,9 a2.6,7 0 0 0 0,14 M17,9 a2.6,7 0 0 0 0,14 M22,9 a2.6,7 0 0 0 0,14 M27,9 a2.6,7 0 0 0 0,14" fill="none" stroke="#61d2ad" stroke-width="1.4"/><line x1="4" y1="16" x2="9" y2="16" stroke="#9dc2ff" stroke-width="1.5"/><line x1="31" y1="16" x2="36" y2="16" stroke="#9dc2ff" stroke-width="1.5"/>',
  ohmmeter: '<rect x="7" y="6" width="26" height="21" rx="3" fill="none" stroke="#ffc46b" stroke-width="1.6"/><text x="20" y="21" font-size="10" font-weight="700" fill="#ffc46b" text-anchor="middle">Ω</text>',
  transistor: '<circle cx="17" cy="17" r="8" fill="none" stroke="#a98bf0" stroke-width="1.6"/><line x1="9" y1="17" x2="3" y2="17" stroke="#a98bf0" stroke-width="1.6"/><line x1="13" y1="14" x2="13" y2="20" stroke="#a98bf0" stroke-width="2"/><line x1="13" y1="15" x2="21" y2="9" stroke="#a98bf0" stroke-width="1.5"/><line x1="13" y1="19" x2="21" y2="25" stroke="#a98bf0" stroke-width="1.5"/><line x1="21" y1="9" x2="35" y2="9" stroke="#a98bf0" stroke-width="1.5"/><line x1="21" y1="25" x2="35" y2="25" stroke="#a98bf0" stroke-width="1.5"/>',
  motor: '<circle cx="20" cy="17" r="9.5" fill="none" stroke="#9dc2ff" stroke-width="1.6"/><text x="20" y="21" font-size="10" font-weight="700" fill="#9fe3bd" text-anchor="middle">M</text><path d="M25,6 a9,9 0 0 1 5,5" fill="none" stroke="#61d2ad" stroke-width="1.4" stroke-linecap="round"/>'
};

/* ---------- 复制：单个元件（含内部设定，不带导线）/ 整套器材（带导线 + 画布表格） ---------- */
function clonePartObj(src, dx, dy) {
  const d = PARTS[src.type];
  return {
    id: P.next++, type: src.type,
    x: clamp(src.x + dx, 8, 692 - d.w), y: clamp(src.y + dy, 8, 552 - d.h),
    rot: src.rot || 0, scale: src.scale || 1, mirror: src.mirror || 0,
    props: Object.assign({}, src.props)
  };
}
function duplicatePart(id) {
  const src = P.parts.find(x => x.id === id);
  if (!src) return null;
  const p = clonePartObj(src, 26, 26);
  P.parts.push(p); P.sel = p.id; P.selWire = null; P.selPt = null;
  P.res = solveCircuit(); renderPhy(); PHY_INSP_RENDER();
  setStatus2(`已复制元件 ${PARTS[src.type].name}（#${p.id}，不含导线，请自行接线）`, true);
  return p;
}
/* 复制一个分组：连同子组一起复制，只带组内元件与组内导线（跨组的导线不复制，避免误并联） */
function duplicateGroup(g, dx = 44, dy = 44) {
  if (!g) return null;
  const gs = groupDesc(g);
  const ps = groupAllParts(g);
  if (!ps.length) return null;
  const maxX = Math.max.apply(null, ps.map(p => p.x + PARTS[p.type].w));
  if (maxX + dx > 692) dx = -dx;
  const gmap = {};
  gs.forEach(x => {
    const ng = { id: P.gid++, name: x.id === g.id ? '组' + (P.groups.length + 1) : x.name, parent: 0 };
    P.groups.push(ng);
    gmap[x.id] = ng.id;
  });
  /* 子组在新的一套里挂回新的父组；复制出来的根组不继承原父组 */
  gs.forEach(x => {
    if (x.id === g.id) return;
    const ng = P.groups.find(y => y.id === gmap[x.id]);
    if (ng) ng.parent = gmap[x.parent || 0] || 0;
  });
  const ngRoot = P.groups.find(y => y.id === gmap[g.id]);
  const idMap = {};
  ps.forEach(src => {
    const c = clonePartObj(src, dx, dy);
    c.gid = gmap[src.gid] || ngRoot.id;
    idMap[src.id] = c.id;
    P.parts.push(c);
  });
  P.wires.slice().forEach(w => {
    const sa = String(w.a), sb = String(w.b);
    const ia = sa.slice(0, sa.indexOf(':')), ta = sa.slice(sa.indexOf(':') + 1);
    const ib = sb.slice(0, sb.indexOf(':')), tb = sb.slice(sb.indexOf(':') + 1);
    if (!idMap[ia] || !idMap[ib]) return;
    const nw1 = { a: key(idMap[ia], +ta), b: key(idMap[ib], +tb), route: w.route || 0 };
    if (w.pts && w.pts.length) nw1.pts = w.pts.map(q => ({ x: q.x + dx, y: q.y + dy }));
    P.wires.push(nw1);
  });
  P.sel = P.parts[P.parts.length - 1].id;
  P.res = solveCircuit(); renderPhy(); PHY_INSP_RENDER();
  setStatus2(`已复制${g.name} → ${ngRoot.name}（${ps.length} 个元件${gs.length > 1 ? '、' + (gs.length - 1) + ' 个子组' : ''}，组内导线一起复制）`, true);
  return ngRoot;
}

function duplicateAll() {  if (!P.parts.length) { setStatus2('画布是空的，没有可复制的内容', true); return null; }
  /* 找整组的空隙：整体右移 + 下移，越界则改成向左上偏移 */
  let dx = 40, dy = 40;
  const maxX = Math.max.apply(null, P.parts.map(p => p.x + PARTS[p.type].w));
  if (maxX + dx > 692) dx = -Math.max(20, Math.min(60, Math.min.apply(null, P.parts.map(p => p.x)) - 10));
  const idMap = {}, copies = [];
  P.parts.slice().forEach(src => {
    const c = clonePartObj(src, dx, dy);
    idMap[src.id] = c.id;
    P.parts.push(c);
    copies.push(c);
  });
  /* 内部导线一起复制（只复制两端都在本组里的导线） */
  P.wires.slice().forEach(w => {
    const sa = String(w.a), sb = String(w.b);
    const ia = sa.slice(0, sa.indexOf(':')), ta = sa.slice(sa.indexOf(':') + 1);
    const ib = sb.slice(0, sb.indexOf(':')), tb = sb.slice(sb.indexOf(':') + 1);
    if (idMap[ia] && idMap[ib]) {
      const nw2 = { a: key(idMap[ia], +ta), b: key(idMap[ib], +tb), route: w.route || 0 };
      if (w.pts && w.pts.length) nw2.pts = w.pts.map(q => ({ x: q.x + dx, y: q.y + dy }));
      P.wires.push(nw2);
    }
  });
  /* 画布表格也复制一份 */
  TB.tables.slice().forEach(t => {
    const nt = addTable(t.x + dx, t.y + dy);
    nt.cols = t.cols; nt.rows = t.rows; nt.head = t.head;
    nt.names = t.names.slice(); nt.cells = t.cells.map(r => r.slice()); nt.rev = (nt.rev || 0) + 1;
  });
  P.sel = null; P.selWire = null; P.selPt = null;
  P.res = solveCircuit(); renderPhy(); PHY_INSP_RENDER(); syncTbLayer();
  /* 复制后整体缩放一次，让两套装置都看得见 */
  const xs = P.parts.map(p => p.x), ys = P.parts.map(p => p.y);
  const xe = P.parts.map(p => p.x + PARTS[p.type].w), ye = P.parts.map(p => p.y + PARTS[p.type].h);
  const bw = Math.max.apply(null, xe) - Math.min.apply(null, xs), bh = Math.max.apply(null, ye) - Math.min.apply(null, ys);
  const z = Math.min(3, Math.max(0.6, Math.min(660 / Math.max(120, bw), 528 / Math.max(120, bh))));
  setPhyView(z, (Math.min.apply(null, xs) + Math.max.apply(null, xe)) / 2, (Math.min.apply(null, ys) + Math.max.apply(null, ye)) / 2);
  setStatus2(`已复制整套器材：${copies.length} 个元件 + 内部导线 + 表格（偏移 ${dx},${dy}，视图已缩放到 ${Math.round(z * 100)}%）`, true);
  return copies;
}

function addPart(type) {
  const d = PARTS[type];
  const x = 40 + (P.parts.length % 3) * 205, y = 50 + Math.floor(P.parts.length / 3) * 150;
  const p = { id: P.next++, type, x: clamp(x, 8, 692 - d.w), y: clamp(y, 8, 552 - d.h), rot: 0, scale: 1, props: Object.assign({}, d.def) };
  P.parts.push(p);
  P.sel = p.id;
  P.res = solveCircuit();
  renderPhy(); PHY_INSP_RENDER();
  return p;
}

function preset(kind, silent) {
  P.parts = []; P.wires = []; P.groups = []; P.sel = null; P.pending = null; ctlClearAll();
  energyReset();
  const mk = (type, x, y, props) => {
    const d = PARTS[type];
    const p = { id: P.next++, type, x, y, props: Object.assign({}, d.def, props || {}) };
    P.parts.push(p); return p;
  };
  const wire = (a, ta, b, tb) => P.wires.push({ a: key(a.id, ta), b: key(b.id, tb) });
  if (kind === 'series') {
    const bat = mk('battery', 36, 56, { voltage: 3 });
    const sw = mk('switch', 180, 62, { closed: true });
    const am = mk('ammeter', 310, 52, { range: 0.6 });
    const bulb = mk('bulb', 470, 44);
    const rhe = mk('rheostat', 250, 336, { rmax: 20, ratio: 0.5 });
    wire(bat, 1, sw, 0); wire(sw, 1, am, 0); wire(am, 1, bulb, 0);
    wire(bulb, 1, rhe, 1); wire(rhe, 0, bat, 0);
    setStatus2('串联电路：电流处处相等，移动滑动变阻器滑片可观察灯泡亮度变化', silent);
  } else if (kind === 'parallel') {
    const bat = mk('battery', 30, 248, { voltage: 3 });
    const sw = mk('switch', 172, 254, { closed: true });
    const b1 = mk('bulb', 458, 56);
    const b2 = mk('bulb', 458, 300);
    wire(bat, 1, sw, 0); wire(sw, 1, b1, 0); wire(b1, 0, b2, 0);
    wire(b1, 1, b2, 1); wire(b2, 1, bat, 0);
    setStatus2('并联电路：两支路电压相等，干路电流等于各支路电流之和', silent);
  } else if (kind === 'motor') {
    const bat = mk('battery', 30, 66, { voltage: 3 });
    const sw = mk('switch', 186, 72, { closed: true });
    const mo = mk('motor', 330, 62, { r: 8, rev: 0 });
    const am = mk('ammeter', 500, 66, { range: 0.6 });
    const rhe = mk('rheostat', 300, 344, { rmax: 20, ratio: 0.3 });
    wire(bat, 1, sw, 0); wire(sw, 1, mo, 0); wire(mo, 1, am, 0);
    wire(am, 1, rhe, 1); wire(rhe, 0, bat, 0);
    setStatus2('电动机：闭合开关电动机转动，移动滑片改变电流可调转速，交换接线可反转', silent);
  } else if (kind === 'magnet') {
    const bat = mk('battery', 30, 66, { voltage: 3 });
    const sw = mk('switch', 186, 72, { closed: false });
    const em = mk('electromagnet', 330, 58, { turns: 150 });
    const am = mk('ammeter', 500, 66, { range: 0.6 });
    const rhe = mk('rheostat', 300, 344, { rmax: 20, ratio: 0.3 });
    wire(bat, 1, sw, 0); wire(sw, 1, em, 0); wire(em, 1, am, 0);
    wire(am, 1, rhe, 1); wire(rhe, 0, bat, 0);
    setStatus2('电磁铁：闭合开关线圈通电产生磁性，改变匝数或滑片位置可改变磁性强弱', silent);
  } else if (kind === 'ac') {
    /* 交流电路：交流电源 + 开关 + 电阻 + 多用电表（交流电压挡） */
    const ac = mk('acsource', 40, 76, { rms: 6, freq: 50, r: 0 });
    const sw = mk('switch', 200, 82, { closed: true });
    const rs = mk('resistor', 480, 72, { r: 10 });
    const mm = mk('ohmmeter', 440, 320, { mode: 'acv', acv: 10 });
    wire(ac, 1, sw, 0); wire(sw, 1, rs, 0); wire(rs, 1, ac, 0);
    wire(mm, 0, rs, 0); wire(mm, 1, rs, 1);
    setStatus2('交流电路：多用电表切到交流电压挡，并联在电阻两端读出的就是有效值', silent);
  } else if (kind === 'amr') {
    /* 电流表内接 / 外接对比：两种接法只有电压表左端接点不同 */
    const bat = mk('battery', 40, 70, { voltage: 2.5, r: 0 });
    const sw = mk('switch', 190, 76, { closed: true });
    const am = mk('ammeter', 330, 66, { range: 0.6 });
    const rx = mk('resistor', 500, 70, { r: 100 });
    const vm = mk('voltmeter', 470, 300, { range: 3 });
    wire(bat, 1, sw, 0); wire(sw, 1, am, 0); wire(am, 1, rx, 0); wire(rx, 1, bat, 0);
    wire(vm, 0, am, 0); wire(vm, 1, rx, 1);
    setStatus2('内接法（电压表跨电流表+电阻）：R测 = U/I ≈ 100.1 Ω 偏大；把电压表左端改接到电流表右侧即变外接法，R测 ≈ 96.9 Ω 偏小', silent);
  } else if (kind === 'ohm5') {
    /* 伏安法取多组数据：电源 + 开关 + 电流表 + 待测 10 Ω + 滑动变阻器，电压表并接在待测电阻两端 */
    const bat = mk('battery', 30, 70, { voltage: 4.5, r: 0.2 });
    const sw = mk('switch', 176, 76, { closed: false });
    const am = mk('ammeter', 320, 70, { range: 0.6 });
    const rx = mk('resistor', 486, 66, { r: 10 });
    const rhe = mk('rheostat', 300, 330, { rmax: 20, ratio: 1 });
    const vm = mk('voltmeter', 452, 320, { range: 3 });
    wire(bat, 1, sw, 0); wire(sw, 1, am, 0); wire(am, 1, rx, 0);
    wire(rx, 1, rhe, 1); wire(rhe, 0, bat, 0);
    wire(vm, 0, rx, 0); wire(vm, 1, rx, 1);
    setStatus2('伏安法测未知电阻：滑片先放在阻值最大端，闭合开关后逐步减小阻值，每次记一组 U、I', silent);
    P.sel = rx.id;
  } else if (kind === 'bulb5') {
    /* 小灯泡伏安特性：电源 + 开关 + 电流表 + 随温度变化灯泡（冷态 10 Ω）+ 滑动变阻器，电压表并接在灯泡两端
       与 ohm5 的区别只在负载：把定值电阻换成钨丝灯泡，得到的 U–I 数据不再是直线 */
    const bat = mk('battery', 30, 70, { voltage: 4.5, r: 0.2 });
    const sw = mk('switch', 176, 76, { closed: false });
    const am = mk('ammeter', 320, 70, { range: 0.6 });
    const bl = mk('bulbt', 486, 66, { burned: false });
    const rhe = mk('rheostat', 300, 330, { rmax: 20, ratio: 1 });
    const vm = mk('voltmeter', 452, 320, { range: 15 });
    wire(bat, 1, sw, 0); wire(sw, 1, am, 0); wire(am, 1, bl, 0);
    wire(bl, 1, rhe, 1); wire(rhe, 0, bat, 0);
    wire(vm, 0, bl, 0); wire(vm, 1, bl, 1);
    setStatus2('小灯泡的伏安特性：滑片先置最大端再闭合，逐次减小阻值取 5 组 U、I，看灯丝电阻是不是定值', silent);
    P.sel = bl.id;
  } else if (kind === 'heat2') {
    /* 两挡加热（电热毯/电饭锅原理）：S1 主开关，R1(10 Ω) 与 R2(20 Ω) 串联；
       S2 并联在 R2 两端，闭合即把 R2 短路 → 总电阻 30 Ω 变 10 Ω，功率翻三倍 */
    const bat = mk('battery', 30, 70, { voltage: 6, r: 0.1 });
    const s1 = mk('switch', 168, 76, { closed: false });
    const am = mk('ammeter', 300, 70, { range: 0.6 });
    const r1 = mk('resistor', 430, 62, { r: 10 });
    const r2 = mk('resistor', 580, 62, { r: 20 });
    const s2 = mk('switch', 505, 300, { closed: false });
    const vm = mk('voltmeter', 400, 316, { range: 15 });
    wire(bat, 1, s1, 0); wire(s1, 1, am, 0); wire(am, 1, r1, 0);
    wire(r1, 1, r2, 0); wire(r2, 1, bat, 0);
    /* S2 与 R2 并联：闭合后 R2 被短路，电流全走开关 */
    wire(s2, 0, r2, 0); wire(s2, 1, r2, 1);
    /* 电压表接 15 V 接线柱（下标 2），高温挡 5.9 V 才不会超量程 */
    wire(vm, 2, r1, 0); wire(vm, 1, r1, 1);
    setStatus2('两挡加热：先只闭合 S1（低温挡，R₁+R₂=30 Ω），再闭合 S2 把 R₂ 短路（高温挡，只剩 10 Ω）——电压不变，电阻变小，功率变大', silent);
    P.sel = s2.id;
  } else if (kind === 'par2') {
    /* 并联分流：6 V 电源，干路一只 3 A 电流表，R1(10 Ω) 支路串一只 3 A 电流表，R2(20 Ω) 另一支路 */
    const bat = mk('battery', 30, 74, { voltage: 6, r: 0.1 });
    const s1 = mk('switch', 168, 80, { closed: false });
    const a0 = mk('ammeter', 292, 68, { range: 3 });
    const a1 = mk('ammeter', 424, 156, { range: 3 });
    const r1 = mk('resistor', 552, 150, { r: 10 });
    const r2 = mk('resistor', 552, 36, { r: 20 });
    wire(bat, 1, s1, 0); wire(s1, 1, a0, 2); wire(a0, 1, r2, 0); wire(r2, 1, bat, 0);
    wire(a0, 1, a1, 2); wire(a1, 1, r1, 0); wire(r1, 1, bat, 0);
    setStatus2('并联分流：干路电流表读总电流，下方电流表只读 10 Ω 那条支路。两条支路电压相同，电流按电阻反比分配', silent);
    P.sel = a0.id;
  } else if (kind === 'spdt') {
    /* 双掷开关切换两条支路：3V 电源 + 双掷开关，两掷分别接 10 Ω 与 20 Ω */
    const bat = mk('battery', 40, 90, { voltage: 3, r: 0 });
    const sd = mk('spdt', 250, 120, { pos: 0 });
    const r1 = mk('resistor', 470, 90, { r: 10 });
    const r2 = mk('resistor', 470, 250, { r: 20 });
    /* 端子：0=第1掷(左上) 1=公共(下中) 2=第2掷(右上) */
    wire(sd, 0, r1, 0); wire(r1, 1, bat, 0);
    wire(sd, 2, r2, 0); wire(r2, 1, bat, 0);
    wire(sd, 1, bat, 1);
    setStatus2('双掷开关：公共端接电源正极，两个静触点各接一条支路。扳向第 1 掷走 10 Ω，扳向第 2 掷走 20 Ω——两路电流不同', silent);
    P.sel = sd.id;
  } else if (kind === 'cell') {
    /* 电池组：电池组 + 开关 + 电流表 + 10 Ω，改节数看电流与路端电压 */
    const bt = mk('battery2', 40, 84, { cells: 3, voltage: 4.5, r: 0.9 });
    const sw = mk('switch', 230, 90, { closed: true });
    const am = mk('ammeter', 360, 84, { range: 3 });
    const rx = mk('resistor', 520, 88, { r: 10 });
    wire(bt, 1, sw, 0); wire(sw, 1, am, 2); wire(am, 1, rx, 0); wire(rx, 1, bt, 0);   /* am:2 = 3 A 大量程柱 */
    setStatus2('电池组：3 节串联（4.5 V、内阻 0.9 Ω）。在属性卡里改成 6 节看看——电流并不会成倍增加，因为内阻也一起变大了', silent);
    P.sel = bt.id;
  } else if (kind === 'temp') {
    /* 灯丝电阻随温度变化：电池 + 开关 + 电流表 + 钨丝灯泡，闭合后电流先大后小 */
    const bat = mk('battery', 40, 76, { voltage: 3, r: 0 });
    const sw = mk('switch', 180, 82, { closed: false });
    const am = mk('ammeter', 300, 76, { range: 3 });
    const bl = mk('bulbt', 470, 76, { burned: false });
    wire(bat, 1, sw, 0); wire(sw, 1, am, 0); wire(am, 1, bl, 0); wire(bl, 1, bat, 0);
    setStatus2('随温度变化灯泡：闭合开关后先记下电流，等灯丝热起来再看电流变小——灯丝电阻随温度升高而变大', silent);
    P.sel = bl.id;
  } else if (kind === 'hfe') {
    /* hFE 挡测三极管：一个 NPN 管放在旁边（尚未插入插座），多用电表已切到 hFE 挡 */
    const tb = mk('transistor', 120, 120, { beta: 180, pnp: 0 });
    const mm = mk('ohmmeter', 400, 300, { mode: 'hfe', hfePol: 'npn' });
    setStatus2('hFE 挡测放大倍数：先把三极管从电路上拆下来，再在属性卡里点「把三极管插入插座」，读出 β', silent);
    P.sel = mm.id;
  } else {
    const bat = mk('battery', 30, 76, { voltage: 3, r: 0 });
    const sw = mk('switch', 180, 82, { closed: true });
    const am = mk('ammeter', 320, 76, { range: 0.6 });
    const rs = mk('resistor', 476, 72, { r: 10 });
    const vm = mk('voltmeter', 448, 316, { range: 3 });
    wire(bat, 1, sw, 0); wire(sw, 1, am, 0); wire(am, 1, rs, 0); wire(rs, 1, bat, 0);
    wire(vm, 0, rs, 0); wire(vm, 1, rs, 1);
    setStatus2('伏安法测电阻：电压表并联在电阻两端，电流表串联，R = U / I', silent);
  }
  P.res = solveCircuit();
  renderPhy(); PHY_INSP_RENDER();
}

function setStatus2(txt, silent) {
  /* 模板步骤/提示里带 <b> 强调，状态栏按内联 HTML 渲染；toast 保持纯文本 */
  $('#phy-status').innerHTML = txt;
  if (!silent) toast(txt.replace(/<[^>]+>/g, ''));
}

export { CTL_SZ_UI, PHY_ICONS, PHY_TOOLS, addPart, clonePartObj, duplicateAll, duplicateGroup, duplicatePart, getJackHint, needEnergy, preset, setStatus2 };
