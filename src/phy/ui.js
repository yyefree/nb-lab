/* phy/ui.js — 物理元件库、属性卡、数据表与导出 */
import { svgPt } from '../chem/interact.js';
import { CLOCK, clamp, fmtI, toast } from '../core/util.js';
import { DT, P, PARTS, MEAS, key, phyPan, phyZoom, renderPhy, setPhyView, setPhyZoom, solveCircuit, partRot, partScale, partTf, measSnap, measPush, measSetMode, measValue, groupOf, groupParts, groupAllParts, groupChildren, groupParentOf, groupDesc, groupDepth, groupPath, groupNew, groupJoin, groupDisband, groupLeave, groupPrune, groupRotate, groupMirror, groupScale, groupRename, groupMerge, groupNest, groupUnnest, groupFromParts, partsInBox, selList, selBox, selRotate, selMirror, selDelete, wireInsertPoint, wireMovePoint, wireSnapPoint, wireDelPoint, wireClearPoints, wireAutoRoute, wireAutoRouteAll, wireCurrentOf, wireLock, wireCornerAt, wireSetCornerAt, wireHopList, wireHopPairs, wireHopToggle, wireHopR, wireHopSide, wirePathRich, wireLenOf, wireBranchAt, wireDrop, jMake, jParse, isJKey, TB, addTable, syncTbLayer } from './core.js';
import { EN, energyOf, energyReset, energyStep, fmtE } from './energy.js';
import { $, $$ } from '../core/util.js';
/* 控件层器材尺寸（按 PARTS） */
import { CTL, CTL_TOOLS, ctlSetTool, ctlToggle, ctlIsPinned, ctlClearAll, ctlUndoPath, ctlPathStart, ctlPathMove, ctlPathEnd, ctlStep, ctlSummary, segHit } from './ctl.js';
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
  P.res = solveCircuit(); renderPhy(); renderPhyInspector();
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
  P.res = solveCircuit(); renderPhy(); renderPhyInspector();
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
  P.res = solveCircuit(); renderPhy(); renderPhyInspector(); syncTbLayer();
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
  renderPhy(); renderPhyInspector();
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
  renderPhy(); renderPhyInspector();
}

function setStatus2(txt, silent) {
  /* 模板步骤/提示里带 <b> 强调，状态栏按内联 HTML 渲染；toast 保持纯文本 */
  $('#phy-status').innerHTML = txt;
  if (!silent) toast(txt.replace(/<[^>]+>/g, ''));
}

function bindPhyStage() {
  const svg = $('#phy-svg');
  let drag = null, moved = false, marq = null, wdrag = null;
  svg.addEventListener('pointerdown', e => {
    /* 控件工具优先：绘制/切割是拖一条线，其余是点器材挂控件 */
    if (CTL.tool) {
      const pt0 = svgPt(svg, e);
      if (CTL.tool === 'draw' || CTL.tool === 'cut') {
        ctlPathStart(pt0.x, pt0.y);
        try { svg.setPointerCapture(e.pointerId); } catch (err) { }
        renderPhy();
        return;
      }
      const pg = e.target.closest('.part-g');
      const cp = pg ? P.parts.find(x => x.id === +pg.dataset.id) : null;
      const tool = CTL_TOOLS.find(t => t.id === CTL.tool);
      if (!cp) { setStatus2(`「${tool.name}」只能作用在器材上：请点画布里的元件`, true); return; }
      const it = ctlToggle(cp.id, CTL.tool, cp, P.parts, CTL_SZ_UI);
      P.sel = cp.id; P.selWire = null; P.selPt = null;
      renderPhy(); renderPhyInspector();
      setStatus2(it ? `${tool.name}已作用在「${PARTS[cp.type].name}」上（再点一次取消）` : `已取消「${PARTS[cp.type].name}」的${tool.name}`, true);
      return;
    }
    /* 导线折点手柄：点「＋」插入折点并开始拖，拖圆柄改形状 */
    const wh = e.target.closest('.wh');
    if (wh) {
      const w = P.wires[+wh.dataset.wi];
      if (!w) return;
      let k;
      if (wh.dataset.pt != null) k = +wh.dataset.pt;
      else {
        const q0 = svgPt(svg, e);
        wireInsertPoint(w, +wh.dataset.seg, q0.x, q0.y);
        k = +wh.dataset.seg;
      }
      wdrag = { w, k, wasPt: wh.dataset.pt != null, moved: false };
      P.selWire = +wh.dataset.wi;
      try { svg.setPointerCapture(e.pointerId); } catch (err) { }
      renderPhy();
      return;
    }
    const term = e.target.closest('.term');
    if (term) {
      const id = +term.dataset.part, t = +term.dataset.term;
      if (P.pending && (P.pending.id !== id || P.pending.term !== t)) {
        const a = key(P.pending.id, P.pending.term), b = key(id, t);
        const dup = P.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a));
        if (!dup) P.wires.push({ a, b });
        P.pending = null;
        P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      } else {
        P.pending = P.pending ? null : { id, term: t };
        renderPhy();
      }
      return;
    }
    /* 点交叉处的小圆：换成另一条线鼓包跨过（默认序号小的鼓） */
    const hh = e.target.closest('[data-hop]');
    if (hh) {
      const m = String(hh.dataset.hop).match(/^(\d+)>(\d+)(?:#(\d+))?$/);
      const who = m ? wireHopToggle(+m[1], +m[2], m[3] == null ? null : +m[3]) : 0;
      renderPhy(); renderPhyInspector();
      setStatus2(`交叉处改由导线 #${who + 1} 鼓包跨过（再点一下换回去）`, true);
      return;
    }
    const wg = e.target.closest('.wire-g');
    if (wg) {
      const wi = +wg.dataset.wire;
      /* 正在拉线（已点了一个接线柱）时点到导线上 = 从导线中段引出分支（T 接） */
      if (P.pending) {
        const q = svgPt(svg, e);
        const br = wireBranchAt(wi, q);
        const a = key(P.pending.id, P.pending.term);
        if (br) {
          const bk = jMake(br.wi, br.pi);
          const dup = P.wires.some(w => (w.a === a && w.b === bk) || (w.a === bk && w.b === a));
          if (!dup) P.wires.push({ a, b: bk });
          P.pending = null;
          P.res = solveCircuit(); renderPhy(); renderPhyInspector();
          setStatus2(`已从导线中段引出支线（T 接点，与主线同电位）`, true);
        } else {
          P.pending = null; renderPhy();
          toast('这条导线本身已经是分支线，不能再从它引出分支');
        }
        return;
      }
      /* 单击选中导线：属性卡里可换走向 / 删除（Del） */
      P.selWire = wi; P.selPt = null;
      P.sel = null;
      P.pending = null;
      renderPhy(); renderPhyInspector();
      return;
    }
    const g = e.target.closest('.part-g');
    if (!g) {
      P.sel = null; P.selWire = null; P.selPt = null;
      /* 空白处按住 Shift / Ctrl 拖 = 框选多件器材 */
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        const pt0 = svgPt(svg, e);
        marq = { x0: pt0.x, y0: pt0.y, x1: pt0.x, y1: pt0.y };
        try { svg.setPointerCapture(e.pointerId); } catch (err) { }
        renderPhy();
        return;
      }
      P.selMulti = [];
      renderPhy(); renderPhyInspector(); return;
    }
    P.selMulti = [];
    P.selWire = null; P.selPt = null;
    const p = P.parts.find(x => x.id === +g.dataset.id);
    if (!p) return;
    moved = false;
    const pt = svgPt(svg, e);
    /* 被「固定」控件钉住的器材不参与拖动，但仍可点选/切换通断 */
    const pinned = ctlIsPinned(p.id);
    if (pinned) {
      drag = null;
      P.sel = p.id; P.selWire = null; P.selPt = null;
      if (p.type !== 'switch' && p.type !== 'spdt') {
        renderPhy(); renderPhyInspector();
        setStatus2(`「${PARTS[p.type].name}」已被固定控件钉住：在控件工具栏再点一次可解除`, true);
        return;
      }
    }
    /* 组内元件：整组一起拖（子组元件也要跟，先记下整棵子树成员的起始位置） */
    const gp = groupOf(p);
    const mates = gp ? groupAllParts(gp).filter(o => o.id !== p.id).map(o => ({ p: o, ox: o.x, oy: o.y })) : [];
    drag = pinned ? null : { p, mx: pt.x, my: pt.y, ox: p.x, oy: p.y, mates, gp };
    try { svg.setPointerCapture(e.pointerId); } catch (err) { }
    g.classList.add('dragging');
  });
  svg.addEventListener('pointermove', e => {
    if (CTL.cut && (CTL.tool === 'draw' || CTL.tool === 'cut')) {
      const q = svgPt(svg, e);
      ctlPathMove(q.x, q.y);
      renderPhy();
      return;
    }
    if (wdrag) {
      const q = svgPt(svg, e);
      wdrag.moved = true;
      wdrag.moved = true;
      wireMovePoint(wdrag.w, wdrag.k, q.x, q.y);
      /* 默认吸附成正交（和相邻点共线才好看）；按住 Shift 拖 = 自由斜线 */
      if (!e.shiftKey && P.snap !== false) wireSnapPoint(wdrag.w, wdrag.k, 10);
      renderPhy();
      return;
    }
    if (marq) {
      const q = svgPt(svg, e);
      marq.x1 = q.x; marq.y1 = q.y;
      drawMarq(svg, marq);
      return;
    }
    if (!drag) return;
    const pt = svgPt(svg, e);
    const d = PARTS[drag.p.type];
    const dx = pt.x - drag.mx, dy = pt.y - drag.my;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
    drag.p.x = clamp(drag.ox + dx, -4, 700 - d.w + 4);
    drag.p.y = clamp(drag.oy + dy, -4, 560 - d.h + 4);
    if (P.snap !== false) {
      drag.p.x = Math.round(drag.p.x / 10) * 10;
      drag.p.y = Math.round(drag.p.y / 10) * 10;
      P.parts.forEach(o => {
        if (o.id === drag.p.id) return;
        if (Math.abs(o.x - drag.p.x) < 9) drag.p.x = o.x;
        if (Math.abs(o.y - drag.p.y) < 9) drag.p.y = o.y;
      });
    }
    const g = svg.querySelector(`.part-g[data-id="${drag.p.id}"]`);
    if (g) g.setAttribute('transform', partTf(drag.p));
    /* 同组其他成员按同样的位移跟随，导线端点基于接线柱自然重算 */
    if (drag.mates && drag.mates.length) {
      const ddx = drag.p.x - drag.ox, ddy = drag.p.y - drag.oy;
      drag.mates.forEach(m => {
        const md = PARTS[m.p.type];
        m.p.x = clamp(m.ox + ddx, -4, 700 - md.w + 4);
        m.p.y = clamp(m.oy + ddy, -4, 560 - md.h + 4);
        const mg = svg.querySelector(`.part-g[data-id="${m.p.id}"]`);
        if (mg) mg.setAttribute('transform', partTf(m.p));
      });
      /* 组框跟着走，不必整幅重绘 */
      const box = svg.querySelector(`.gbox[data-gbox="${drag.gp.id}"] rect`);
      if (box) {
        const gp2 = drag.gp, ps = groupParts(gp2);
        const x1 = Math.min(...ps.map(o => o.x - 2)), y1 = Math.min(...ps.map(o => o.y - 2));
        const x2 = Math.max(...ps.map(o => o.x + PARTS[o.type].w + 2)), y2 = Math.max(...ps.map(o => o.y + PARTS[o.type].h + 2));
        box.setAttribute('x', (x1 - 8).toFixed(1)); box.setAttribute('y', (y1 - 8).toFixed(1));
        box.setAttribute('width', (x2 - x1 + 16).toFixed(1)); box.setAttribute('height', (y2 - y1 + 16).toFixed(1));
      }
    }
  });
  svg.addEventListener('pointerup', e => {
    if (CTL.cut) {
      const res = ctlPathEnd();
      if (CTL.tool === 'cut' && res && res.segs) {
        /* 按导线实际路径采样，判定是否被切割线扫过 */
        const paths = Array.from(svg.querySelectorAll('.wire-g'));
        const dead = [];
        paths.forEach(g => {
          const el = g.querySelector('.wire');
          if (!el || !el.getTotalLength) return;
          const pth = el;
          const L = pth.getTotalLength();
          const samples = [];
          for (let i = 0; i <= 18; i++) {
            const q = pth.getPointAtLength((L * i) / 18);
            samples.push({ x: q.x, y: q.y });
          }
          const hit = res.segs.some(seg => samples.some((s, i) => i && segHit(seg[0], seg[1], samples[i - 1], s)));
          if (hit) dead.push(+g.dataset.wire);
        });
        if (dead.length) {
          dead.sort((a, b) => b - a).forEach(i => wireDrop(i));
          P.selWire = null; P.selPt = null;
          P.res = solveCircuit();
          renderPhy(); renderPhyInspector();
          setStatus2(`切割完成：剪断 ${dead.length} 根导线（电流已重算）`, true);
        } else {
          renderPhy();
          setStatus2('切割线没有扫到任何导线', true);
        }
      } else {
        renderPhy();
      }
      try { svg.releasePointerCapture(e.pointerId); } catch (err) { }
      return;
    }
    if (wdrag) {
      const n = (wdrag.w.pts || []).length;
      const wasPt = wdrag.wasPt, kk = wdrag.k, ww = wdrag.w;
      wdrag = null;
      try { svg.releasePointerCapture(e.pointerId); } catch (err) { }
      if (wasPt && !wdrag.moved) {
        /* 单击折点圆柄（没拖动）= 选中这个折点，属性卡里就能只改它自己的圆角 */
        P.selPt = P.selPt === kk ? null : kk;
        renderPhy(); renderPhyInspector();
        setStatus2(P.selPt == null
          ? `已取消折点选中（圆角按整线 ${(ww.corner != null ? ww.corner : 10)} 走）`
          : `已选中第 ${kk + 1} 个折点：属性卡里的圆角按钮只改这一个点`, true);
        return;
      }
      renderPhy(); renderPhyInspector();
      setStatus2(`导线折点已调整（共 ${n} 个折点，双击圆柄可删）`, true);
      return;
    }
    if (marq) {
      const m = marq; marq = null;
      try { svg.releasePointerCapture(e.pointerId); } catch (err) { }
      const hit = partsInBox(m.x0, m.y0, m.x1, m.y1);
      P.selMulti = hit.map(o => o.id);
      P.sel = null; P.selWire = null; P.selPt = null;
      renderPhy(); renderPhyInspector();
      if (hit.length) setStatus2(`框选到 ${hit.length} 个元件：可「成组」「批量旋转 / 镜像 / 复制 / 删除」`, true);
      else setStatus2('框选范围内没有元件', true);
      return;
    }
    if (!drag) return;
    const p = drag.p, wasMoved = moved;
    const gpDrag = drag.gp;
    drag = null;
    try { svg.releasePointerCapture(e.pointerId); } catch (err) { }
    /* Shift + 单击另一个元件 = 把它并进当前选中元件所在的分组（没有就新建一组） */
    if (!wasMoved && e.shiftKey && P.sel && P.sel !== p.id) {
      const a = P.parts.find(x => x.id === P.sel);
      if (a) {
        let gp = groupOf(a) || groupOf(p);
        if (!gp) { gp = groupNew(); groupJoin(gp, a); }
        groupJoin(gp, p);
        P.res = solveCircuit(); renderPhy(); renderPhyInspector();
        setStatus2(`${gp.name}：已把「${PARTS[p.type].name}」并入，共 ${groupParts(gp).length} 个元件（拖动任一成员整组跟随）`, true);
        return;
      }
    }
    if (wasMoved) { P.res = solveCircuit(); renderPhy(); if (gpDrag) setStatus2(`已整组移动（${gpDrag.name}，${groupParts(gpDrag).length} 个元件同步位移）`, true); return; }
    P.sel = p.id;
    /* 点开关 / 双掷开关 = 直接通断或扳向另一掷（NB 里也是这样点） */
    if (p.type === 'switch') {
      p.props.closed = !p.props.closed;
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(p.props.closed ? '开关已闭合，电路接通' : '开关已断开，电路断路', true);
      return;
    }
    if (p.type === 'spdt') {
      p.props.pos = p.props.pos ? 0 : 1;
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(`双掷开关已扳向第 ${p.props.pos ? 2 : 1} 掷`, true);
      return;
    }
    renderPhy(); renderPhyInspector();
  });
  svg.addEventListener('pointercancel', () => { drag = null; marq = null; });
  /* 双击组框标签：选中组内首个元件并把光标放到「组名」输入框，直接改名 */
  svg.addEventListener('dblclick', e => {
    const gb = e.target.closest('.gbox');
    if (!gb) return;
    const g = P.groups.find(x => x.id === +gb.dataset.gbox);
    if (!g) return;
    const first = groupAllParts(g)[0];
    if (!first) return;
    P.sel = first.id; P.selWire = null; P.selPt = null; P.selMulti = [];
    renderPhy(); renderPhyInspector();
    const inp = document.querySelector('#grp-name');
    if (inp) { inp.focus(); inp.select(); }
    setStatus2(`正在重命名「${g.name}」：改好后回车或点「改名」`, true);
  });
  bindPhyViewport(svg);
  bindPhyKeys();
  /* 画布表格：按钮 + 窗口尺寸变化时重新对齐 */
  const sheetBtn = document.getElementById('phy-sheet');
  if (sheetBtn && !sheetBtn.__b) {
    sheetBtn.__b = true;
    sheetBtn.addEventListener('click', () => {
      const t = addTable(150 + (TB.tables.length % 3) * 30, 110 + (TB.tables.length % 3) * 26);
      syncTbLayer();
      setStatus2(`已插入画布表格 #${t.id}：拖表头移动、双击单元格填数、表头按钮增删行列`, true);
    });
    window.addEventListener('resize', () => syncTbLayer());
  }
  const dupBtn = document.getElementById('phy-dup');
  if (dupBtn && !dupBtn.__b) {
    dupBtn.__b = true;
    dupBtn.addEventListener('click', () => duplicateAll());
  }
  /* 一键让所有导线自动避障（正交绕开器材） */
  const arBtn = document.getElementById('phy-autoroute');
  if (arBtn && !arBtn.__b) {
    arBtn.__b = true;
    arBtn.addEventListener('click', () => {
      if (!P.wires.length) { toast('画布上还没有导线'); return; }
      const r = wireAutoRouteAll();
      renderPhy(); renderPhyInspector();
      const sk = r.skipped ? `，${r.skipped} 根已锁定走向（跳过）` : '';
      setStatus2(r.fail
        ? `已避障布线 ${r.ok} 根，${r.fail} 根绕不开（器材把路堵住了）${sk}`
        : `全部 ${r.ok} 根导线已按正交避障重新走线（共 ${r.pts} 个折点）${sk}`, true);
    });
  }
  /* 测量工具：关 → 测距 → 测角 → 关（循环） */
  const measBtn = document.getElementById('phy-measure');
  if (measBtn && !measBtn.__b) {
    measBtn.__b = true;
    measBtn.addEventListener('click', () => {
      const next = MEAS.mode === null ? 'dist' : (MEAS.mode === 'dist' ? 'angle' : null);
      measSetMode(next);
      if (next) { P.pending = []; P.selWire = null; P.selPt = null; renderPhy(); }
      const svg = $('#phy-svg');
      if (svg) svg.classList.toggle('meas-on', !!next);
      measBtn.classList.toggle('on', !!next);
      measBtn.innerHTML = next === 'angle' ? '<i>∠</i>测角中' : (next === 'dist' ? '<i>📐</i>测距中' : '<i>📐</i>测量');
      if (!next) setStatus2('已退出测量模式', true);
      else setStatus2(next === 'dist' ? '测距：在画布上点两个点（自动吸附接线柱，右键或 Esc 取消）' : '测角：依次点三个点，中间那个是顶点', true);
    });
  }
  /* 暂停 / 继续 */
  const pauseBtn = document.getElementById('phy-pause');
  if (pauseBtn && !pauseBtn.__b) {
    pauseBtn.__b = true;
    pauseBtn.addEventListener('click', () => {
      CLOCK.paused = !CLOCK.paused;
      document.body.classList.toggle('paused', CLOCK.paused);
      pauseBtn.classList.toggle('on', CLOCK.paused);
      pauseBtn.innerHTML = CLOCK.paused ? '<i>▶</i>继续' : '<i>⏸</i>暂停';
      setStatus2(CLOCK.paused ? '已暂停：电流动画、电能累积、加热与速率采样都停住' : '已继续', true);
    });
  }
  bindCtlPanel();
}

/* ---------- 控件工具栏（固定 / 弹簧 / 推力 / 挥动 / 绘制 / 切割） ---------- */
function bindCtlPanel() {
  const panel = document.getElementById('phy-ctlpanel');
  const box = document.getElementById('phy-ctltools');
  const btn = document.getElementById('phy-ctl');
  if (!panel || !box || !btn) return;
  if (!box.__b) {
    box.__b = true;
    box.innerHTML = CTL_TOOLS.map(t => `<button class="ctl-tool" data-ctltool="${t.id}" title="${t.hint}"><i>${t.icon}</i>${t.name}</button>`).join('');
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-ctltool]');
      if (!b) return;
      const tool = ctlSetTool(b.dataset.ctltool);
      paintCtlPanel();
      const t = CTL_TOOLS.find(x => x.id === tool);
      const svg = $('#phy-svg');
      if (svg) svg.classList.toggle('ctl-on', !!tool);
      setStatus2(t ? `${t.name}：${t.hint}` : '已退出控件模式', true);
    });
    panel.querySelectorAll('[data-ctlact]').forEach(b => {
      b.addEventListener('click', () => {
        const act = b.dataset.ctlact;
        if (act === 'clearall') { ctlClearAll(); }
        else if (act === 'clearpath') { CTL.paths = []; }
        else if (act === 'undopath') { if (!ctlUndoPath()) { setStatus2('没有可撤销的笔画', true); return; } }
        renderPhy();
        const s = ctlSummary(P.parts);
        setStatus2(`控件：固定 ${s.pin} · 弹簧 ${s.spring} · 推力 ${s.push} · 挥动 ${s.wave} · 笔画 ${s.draw}`, true);
      });
    });
    const close = document.getElementById('phy-ctlclose');
    if (close) close.addEventListener('click', () => { panel.hidden = true; btn.classList.remove('on'); });
  }
  if (!btn.__b) {
    btn.__b = true;
    btn.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      btn.classList.toggle('on', !panel.hidden);
      if (!panel.hidden) paintCtlPanel();
    });
  }
  /* 运动循环：有弹簧/推力/挥动时才逐帧推进（暂停时也停） */
  if (!window.__ctlLoop) {
    window.__ctlLoop = setInterval(() => {
      if (CLOCK.paused) return;
      if (!CTL.items.some(it => it.kind === 'spring' || it.kind === 'push' || it.kind === 'wave')) return;
      if (ctlStep(P.parts, 0.033, CTL_SZ_UI)) renderPhy();
    }, 33);
  }
  paintCtlPanel();
}
export function paintCtlPanel() {
  const box = document.getElementById('phy-ctltools');
  if (!box) return;
  Array.prototype.forEach.call(box.children, b => b.classList.toggle('on', b.dataset.ctltool === CTL.tool));
  const tip = document.getElementById('phy-ctltip');
  if (tip) {
    const t = CTL_TOOLS.find(x => x.id === CTL.tool);
    tip.textContent = t ? t.hint : '选一个控件，再点画布上的器材。';
  }
  const btn = document.getElementById('phy-ctl');
  if (btn) btn.classList.toggle('on', !!CTL.tool || !(document.getElementById('phy-ctlpanel') || {}).hidden);
}

/* ---------- 画布快捷键：R 旋转 / [ ] 缩放 / W 换走向 / Delete 删除 ---------- */
function bindPhyKeys() {
  if (window.__phyKeysBound) return;
  window.__phyKeysBound = true;
  window.addEventListener('keydown', e => {
    const t = e.target;
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    const tab = document.querySelector('.tab[data-view="phy"]');
    if (!tab || !tab.classList.contains('active')) return;
    const k = e.key.toLowerCase();
    const p = P.parts.find(x => x.id === P.sel);
    const multi = (P.selMulti || []).length >= 2 ? selList() : null;
    /* 多选状态下的批量快捷键 */
    if (multi && k === 'r') {
      e.preventDefault();
      const n = selRotate(multi);
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(`已对 ${n} 个元件批量旋转 90°`, true);
      return;
    }
    if (multi && k === 'm') {
      e.preventDefault();
      const n = selMirror(multi);
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(`已对 ${n} 个元件批量左右镜像`, true);
      return;
    }
    if (multi && (k === 'delete' || k === 'backspace')) {
      e.preventDefault();
      const n = selDelete(multi);
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(`已批量删除 ${n} 个元件`, true);
      return;
    }
    if (multi && k === 'escape') {
      P.selMulti = []; renderPhy(); renderPhyInspector();
      setStatus2('已取消框选', true);
      return;
    }
    /* 测量模式：Esc 先撤销未完成取点，再退出模式 */
    if (k === 'escape' && MEAS.mode) {
      if (MEAS.pending.length) { MEAS.pending = []; renderPhy(); setStatus2('已取消未完成的取点', true); }
      else {
        measSetMode(null);
        document.getElementById('phy-svg').classList.remove('meas-on');
        const mb = document.getElementById('phy-measure');
        if (mb) { mb.classList.remove('on'); mb.innerHTML = '<i>📐</i>测量'; }
        setStatus2('已退出测量模式', true);
      }
      return;
    }
    if (k === 'r' && p) {
      e.preventDefault();
      const gp = groupOf(p);
      if (gp) { groupRotate(gp); renderPhy(); renderPhyInspector(); setStatus2(`已整组旋转 90°（${gp.name}，${groupAllParts(gp).length} 个元件）`, true); return; }
      p.rot = (partRot(p) + 90) % 360;
      renderPhy(); renderPhyInspector();
      setStatus2(`已旋转到 ${partRot(p)}°`, true);
      return;
    }
    if ((k === '=' || k === '+') && p) {
      e.preventDefault();
      const gp = groupOf(p);
      if (gp) groupScale(gp, 0.1); else p.scale = +clamp(partScale(p) + 0.1, 0.6, 1.8).toFixed(2);
      renderPhy(); renderPhyInspector(); return;
    }
    if (k === '-' && p) {
      e.preventDefault();
      const gp = groupOf(p);
      if (gp) groupScale(gp, -0.1); else p.scale = +clamp(partScale(p) - 0.1, 0.6, 1.8).toFixed(2);
      renderPhy(); renderPhyInspector(); return;
    }
    if (k === 'w' && P.selWire != null && P.wires[P.selWire]) {
      e.preventDefault();
      const w = P.wires[P.selWire];
      wireClearPoints(w);
      w.route = (((w.route || 0) + 1) % 4);
      renderPhy(); renderPhyInspector();
      setStatus2(`导线走向：${ROUTE_NAMES[w.route]}`, true);
      return;
    }
    if (k === 'm' && p) {
      e.preventDefault();
      const gp = groupOf(p);
      if (gp) { groupMirror(gp); renderPhy(); renderPhyInspector(); setStatus2(`已整组左右镜像（${gp.name}）`, true); return; }
      p.mirror = p.mirror ? 0 : 1;
      renderPhy(); renderPhyInspector();
      setStatus2(p.mirror ? '已左右镜像（接线柱位置随之翻转，电路拓扑不变）' : '已取消镜像', true);
      return;
    }
    if (k === 'd' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (p) duplicatePart(p.id);
      else duplicateAll();
      return;
    }
    if ((k === 'delete' || k === 'backspace')) {
      if (P.selWire != null && P.wires[P.selWire]) {
        e.preventDefault();
        wireDrop(P.selWire); P.selWire = null; P.selPt = null;
        P.res = solveCircuit(); renderPhy(); renderPhyInspector();
        setStatus2('已删除该导线', true);
      }
    }
  });
}

/* ---------- 画布手势：滚轮以指针为中心缩放，中键/空白拖拽平移，双指捏合 ---------- */
function bindPhyViewport(svg) {
  const W = 700, H = 560;
  /* 测量模式：空白处取点（吸附接线柱 / 栅格），点测得的 × 删掉该测量 */
  svg.addEventListener('click', e => {
    const del = e.target.closest && e.target.closest('.meas-del');
    if (del) {
      e.stopPropagation();
      MEAS.items.splice(+del.dataset.mdel, 1);
      renderPhy();
      setStatus2('已删除该测量', true);
      return;
    }
    if (!MEAS.mode) return;
    /* 测量时允许点在器材/导线上（会吸附到最近的接线柱），只避开已有测量标记与画布表格 */
    if (e.target.closest('.meas-g') || e.target.closest('.nbt') || e.target.closest('.tb-layer') || e.target.closest('.tb-')) return;
    const pt = svgPt(svg, e);
    const q = measSnap(pt.x, pt.y);
    const r = measPush(q);
    renderPhy();
    if (r.done) {
      const v = measValue(r.item);
      setStatus2(`测量完成：${v.text}${q.snap === 'term' ? '（已吸附接线柱）' : ''}`, true);
    } else {
      setStatus2(`已取第 ${MEAS.pending.length} 点，还需 ${r.need} 点${q.snap === 'term' ? '（已吸附接线柱）' : ''}`, true);
    }
  });
  /* Esc：先取消未完成的取点，再退出测量模式 */
  const zoomAt = (wx, wy, k) => {
    const z = phyZoom, nz = clamp(z * k, 0.6, 3);
    if (nz === z) return;
    setPhyView(nz, wx - (wx - phyPan.x) * (z / nz), wy - (wy - phyPan.y) * (z / nz));
  };
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    const pt = svgPt(svg, e);
    zoomAt(pt.x, pt.y, e.deltaY < 0 ? 1.14 : 1 / 1.14);
  }, { passive: false });

  /* 中键 / 空格 / 空白处左键拖动 → 平移 */
  const pts = new Map();
  let pan = null, pinch = null;

  svg.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: phyZoom,
        cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, px: phyPan.x, py: phyPan.y };
      pan = null;
      return;
    }
    if (e.button === 1 || e.button === 0 && (!e.target.closest('.part-g') && !e.target.closest('.term') && !e.target.closest('.wire-g') || e.shiftKey)) {
      if (MEAS.mode) return;   /* 测量模式下空白处左键是取点，不平移 */
      pan = { sx: e.clientX, sy: e.clientY, px: phyPan.x, py: phyPan.y };
      svg.classList.add('panning');
      try { svg.setPointerCapture(e.pointerId); } catch (err) { }
    }
  }, true);

  const endPan = () => { pan = null; svg.classList.remove('panning'); };

  svg.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size >= 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const r = svg.getBoundingClientRect();
      const k = clamp(pinch.z * (d / pinch.d), 0.6, 3);
      const w = W / k, ws = W / pinch.z;
      const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      const wx = pinch.px + (pinch.cx - r.left - r.width / 2) / r.width * ws + (mx - (pinch.cx - r.left)) / r.width * w;
      const wy = pinch.py + (pinch.cy - r.top - r.height / 2) / r.height * ws + (my - (pinch.cy - r.top)) / r.height * w;
      setPhyView(k, wx, wy);
      return;
    }
    if (!pan) return;
    const r = svg.getBoundingClientRect();
    const w = W / phyZoom, h = H / phyZoom;
    setPhyView(phyZoom, pan.px - (e.clientX - pan.sx) / r.width * w, pan.py - (e.clientY - pan.sy) / r.height * h);
  });

  svg.addEventListener('pointerup', e => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (pan) { endPan(); try { svg.releasePointerCapture(e.pointerId); } catch (err) { } }
  });
  svg.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; endPan(); });

  /* 双击空白 → 复位视图 */
  svg.addEventListener('dblclick', e => {
    const hp = e.target.closest('.wh.mv');
    if (hp) {
      const w = P.wires[+hp.dataset.wi];
      if (w && wireDelPoint(w, +hp.dataset.pt)) {
        renderPhy(); renderPhyInspector();
        setStatus2(`已删除 1 个折点（剩 ${(w.pts || []).length} 个）`, true);
      }
      e.stopPropagation();
      return;
    }
    if (e.target.closest('.part-g')) return;
    setPhyView(1, 350, 280);
    toast('视图已复位');
  });
}

/* ---------- 电能 / 发热的实时刷新 ---------- */
function refreshEnergyUI() {
  const el = $('#phy-energy');
  if (el) el.textContent = 'P ' + EN.totalW.toFixed(2) + ' W · 电能 ' + fmtE(EN.totalJ) + ' · ' + EN.t.toFixed(0) + ' s';
  /* 电池属性卡：路端电压随负载实时变化 */
  const bu = $('#bat-u');
  if (bu) {
    const bat = P.parts.find(x => x.type === 'battery' || x.type === 'battery2' || x.type === 'acsource');
    if (bat && P.res && P.res.ok) {
      const E = bat.type === 'acsource' ? (bat.props.rms || 0) : bat.props.voltage, r = bat.props.r || 0, I = Math.abs(P.res.battI || 0);
      const U = P.res.battU == null ? E : P.res.battU;
      bu.textContent = U.toFixed(2) + ' V';
      const ir = $('#bat-ir'); if (ir) ir.textContent = (I * r).toFixed(2) + ' V';
      const po = $('#bat-pout'); if (po) po.textContent = (U * I).toFixed(2) + ' W';
      const pi = $('#bat-pin'); if (pi) pi.textContent = (I * I * r).toFixed(2) + ' W';
    }
  }
  const w = $('#ei-w');
  if (!w) return;
  const p = P.parts.find(x => x.id === P.sel);
  if (!p) return;
  const it = energyOf(p.id);
  w.textContent = fmtE(it.W);
  const q = $('#ei-q'); if (q) q.textContent = fmtE(it.Q);
  const t = $('#ei-t'); if (t) t.textContent = (p.props.heatT || 0).toFixed(1) + ' ℃';
}
let enLast = 0, enTimer = null;
function energyLoopStart() {
  if (enTimer) return;
  enLast = performance.now();
  enTimer = setInterval(() => {
    const now = performance.now();
    if (CLOCK.paused) { enLast = now; refreshEnergyUI(); return; }
    const dt = Math.min(0.6, Math.max(0, (now - enLast) / 1000));
    enLast = now;
    energyStep(dt);
    /* 灯丝电阻随温度变化：只有「物理电学视图正显示着、页面也没进后台、且电路里有钨丝灯泡」时才重解电路并重绘，
       手机/平板切到别的学科或切后台时不再白算（v5.88） */
    const vp = document.getElementById('view-phy');
    const vis = !document.hidden && vp && vp.classList.contains('active');
    if (vis && P.parts.some(p => p.type === 'bulbt' && !p.props.burned)) {
      P.res = solveCircuit();
      renderPhy();
    }
    refreshEnergyUI();
  }, 300);
}

/* ---------- 导线属性卡：线路切换（四向循环）+ 删除 ---------- */
const ROUTE_NAMES = ['顺滑弯线', '向上绕行', '向下绕行', '正交折线'];
const ROUTE_SHORT = ['弯线', '上绕', '下绕', '折线'];
/* 导线属性卡里的「交叉」一行：每个交点一个按钮，谁鼓包可单独换 */
function hopRow(i) {
  const pairs = wireHopPairs().filter(x => x.i === i || x.j === i);
  if (!pairs.length) return '<div class="kv"><span class="k">交叉</span><span class="v">与别的导线没有交叉</span></div>';
  const mine = pairs.filter(x => x.owner === i).length;
  const w = P.wires[i];
  /* 只管本线鼓包的那几处：每处可以单独选弧向，不选就跟整线默认 */
  const at = pairs.filter(x => x.owner === i).map(x => {
    const sd = wireHopSide(w, x.key);
    const own = !!(w && w.hopSideAt && w.hopSideAt[x.key] != null);
    return `<div class="kv"><span class="k">弧向 #${x.i + 1}×#${x.j + 1}</span><span class="v">${sd ? '↻ 顺时针' : '↺ 逆时针'} · ${own ? '单独设' : '跟整线'}</span></div>
      <div class="seg"><button data-hopsideat="${x.key}" data-sideat="1" class="${sd ? 'on' : ''}" title="这一处交叉单独改成顺时针鼓">↻</button>
      <button data-hopsideat="${x.key}" data-sideat="0" class="${sd ? '' : 'on'}" title="这一处交叉单独改成逆时针鼓">↺</button>
      ${own ? `<button data-sideat-reset="${x.key}" title="这一处交叉恢复跟整线默认">跟整线</button>` : ''}</div>`;
  }).join('');
  return `<div class="kv"><span class="k">交叉</span><span class="v">${pairs.length} 处 · 本线鼓 ${mine} · 对方鼓 ${pairs.length - mine}</span></div>
    <div class="seg">${pairs.map((x, n) => {
      const on = x.owner === i, o = x.i === i ? x.j : x.i;
      return `<button data-hopflip="${x.key}" class="${on ? 'on' : ''}" title="第 ${n + 1} 个交叉（导线 #${x.i + 1} × #${x.j + 1}）：点一下换成另一条线鼓包">${on ? '本线鼓' : '#' + (o + 1) + ' 鼓'}</button>`;
    }).join('')}</div>${at}`;
}

function renderWireInspector(box) {
  const i = P.selWire, w = P.wires[i];
  if (!w) { P.selWire = null; P.selPt = null; box.classList.remove('on'); box.innerHTML = ''; return; }
  /* 选中的折点（单击圆柄选中）只在它还有效时起作用，否则按整线圆角处理 */
  const ptSel = (P.selPt != null && w.pts && w.pts[P.selPt]) ? P.selPt : null;
  if (P.selPt != null && ptSel == null) P.selPt = null;
  const pa = String(w.a).split(':'), pb = String(w.b).split(':');
  const A = P.parts.find(x => x.id === +pa[0]), B = P.parts.find(x => x.id === +pb[0]);
  const endLab = k => {
    if (isJKey(k)) { const h = jParse(k); return `主线 #${h.wi + 1} 第 ${h.pi + 1} 折点`; }
    const s = String(k).split(':');
    return `#${s[0]} 柱${s[1]}`;
  };
  const nm = p => p ? PARTS[p.type].name : '?';
  const I = wireCurrentOf(w);
  const r = ((w.route || 0) % 4 + 4) % 4;
  box.classList.add('on');
  box.innerHTML = `
    <div class="insp-title"><span class="k">导线</span><span class="b">#${i + 1}</span>
      <button class="x" data-act="close">✕</button></div>
    <div class="kv"><span class="k">连接</span><span class="v">${endLab(w.a)} ↔ ${endLab(w.b)}</span></div>
    <div class="kv"><span class="k">走向</span><span class="v">${(w.pts || []).length ? `自由折线 · ${w.pts.length} 折点` : ROUTE_NAMES[r]}${w.lock ? ' · 已锁定' : ''}</span></div>
    <div class="kv"><span class="k">线长</span><span class="v">${wireLenOf(w).toFixed(0)} 单位</span></div>
    <div class="kv"><span class="k">通过电流</span><span class="v">${I == null ? '—' : fmtI(I) + ' A'}</span></div>
    <div class="kv"><span class="k">拐角</span><span class="v">${(w.corner != null ? w.corner : 10) === 0 ? '尖角（直角）' : `圆角 R${w.corner != null ? w.corner : 10}`}${(w.corners && Object.keys(w.corners).length) ? ` · ${Object.keys(w.corners).length} 点单设` : ''}</span></div>
    <div class="seg">${[0, 6, 10, 16, 24].map(v => `<button data-corner="${v}" class="${(ptSel == null ? ((w.corner != null ? w.corner : 10) === v) : (wireCornerAt(w, ptSel) === v))}" title="${v === 0 ? '尖角' : '圆角半径 ' + v}">${v === 0 ? '尖' : 'R' + v}</button>`).join('')}</div>
    <div class="seg"><label class="num">自定义 R<input type="number" data-crin min="0" max="40" step="1" value="${ptSel == null ? (w.corner != null ? w.corner : 10) : wireCornerAt(w, ptSel)}" title="可以填任意半径（0~40），改的是${ptSel == null ? '整条线' : '当前选中的这个折点'}"></label></div>
    ${ptSel != null ? `<div class="kv"><span class="k">本点</span><span class="v">第 ${ptSel + 1} 个折点：${wireCornerAt(w, ptSel) === 0 ? '尖角' : 'R' + wireCornerAt(w, ptSel)}（其余点跟整线 ${(w.corner != null ? w.corner : 10) === 0 ? '尖角' : 'R' + (w.corner != null ? w.corner : 10)}）</span></div>
      <div class="seg"><button data-ptcorner="reset" title="这个点恢复跟整线圆角走">本点跟整线</button></div>` : ''}
    <div class="seg">${ROUTE_SHORT.map((n, k) => `<button data-route="${k}" class="${k === r && !(w.pts || []).length ? 'on' : ''}" title="${ROUTE_NAMES[k]}">${n}</button>`).join('')}</div>
    <div class="seg"><button data-wlock="${w.lock ? 0 : 1}" class="${w.lock ? 'on' : ''}" title="锁定后这条线的形状不再随器材移动，自动避障也会跳过它">${w.lock ? '🔒 已锁定走向（点击解除）' : '🔓 锁定走向'}</button></div>
    <div class="kv"><span class="k">跳弧半径</span><span class="v">R${wireHopR(w)} · ${w.hopR != null ? '单独设' : '默认'}</span></div>
    <div class="seg">${[4, 6, 10, 14].map(v => `<button data-hopr="${v}" class="${wireHopR(w) === v ? 'on' : ''}" title="跨过别的导线时鼓包的半径 ${v}">R${v}</button>`).join('')}
      <label class="num">自定义<input type="number" data-hoprin min="2" max="20" step="1" value="${wireHopR(w)}" title="鼓包半径可以填任意值（2~20）"></label></div>
    <div class="seg"><button data-hopside="1" class="${wireHopSide(w) ? 'on' : ''}" title="整条线默认：弧朝前进方向的右侧鼓（顺时针）；单独设过的交点不受影响">整线 ↻</button>
      <button data-hopside="0" class="${wireHopSide(w) ? '' : 'on'}" title="整条线默认：弧朝前进方向的左侧鼓（逆时针）；单独设过的交点不受影响">整线 ↺</button></div>
    ${hopRow(i)}
    <div class="insp-actions"><button class="btn sm" data-act="wroute">自动避障（绕开器材）</button>
      <button class="btn sm" data-act="wclear">清空折点（回自动走向）</button></div>
    <div class="hint-box">导线选中时每段中点有青色「＋」：点住拖出即加折点；拖圆柄改形状、双击圆柄删折点。拖动折点时默认吸附成正交，<b>Shift</b> 拖是自由斜线。折点是跟着器材走的：移动器材或整组，导线形状一起跟。</div>
    <div class="insp-actions"><button class="btn sm danger" data-act="delwire">删除该导线</button></div>`;
  box.querySelector('[data-act="close"]').onclick = () => { P.selWire = null; P.selPt = null; renderPhy(); renderPhyInspector(); };
  box.querySelector('[data-act="wroute"]').onclick = () => {
    const n = wireAutoRoute(w);
    if (n == null) { toast('这条导线暂时绕不开：器材把路堵死了，移一移再试'); return; }
    renderPhy(); renderPhyInspector();
    setStatus2(n ? `已自动避障布线（${n} 个折点，绕开器材）` : '两端之间没有障碍，直接连直线', true);
  };
  box.querySelector('[data-act="wclear"]').onclick = () => {
    if (wireClearPoints(w)) { renderPhy(); renderPhyInspector(); setStatus2('已清空折点，回到自动走向', true); }
    else toast('这条导线没有折点');
  };
  box.querySelector('[data-act="delwire"]').onclick = () => {
    wireDrop(i); P.selWire = null; P.selPt = null;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector(); toast('已删除该导线');
  };
  box.querySelectorAll('[data-route]').forEach(b => b.onclick = () => {
    wireClearPoints(w);
    w.route = +b.dataset.route;
    renderPhy(); renderPhyInspector();
    setStatus2(`导线走向改为「${ROUTE_NAMES[w.route]}」`, true);
  });
  box.querySelectorAll('[data-corner]').forEach(b => b.onclick = () => {
    const v = +b.dataset.corner;
    if (ptSel != null) {
      wireSetCornerAt(w, ptSel, v);
      renderPhy(); renderPhyInspector();
      setStatus2(`第 ${ptSel + 1} 个折点改成${v ? '圆角 R' + v : '尖角（直角）'}（其余点仍跟整线）`, true);
      return;
    }
    w.corner = v;
    renderPhy(); renderPhyInspector();
    setStatus2(w.corner ? `拐角改成圆角 R${w.corner}` : '拐角改成尖角（直角）', true);
  });
  box.querySelectorAll('[data-ptcorner]').forEach(b => b.onclick = () => {
    wireSetCornerAt(w, ptSel, null);
    renderPhy(); renderPhyInspector();
    setStatus2(`第 ${ptSel + 1} 个折点恢复跟整线圆角走`, true);
  });
  /* 圆角半径可以填任意数值（0 就是尖角），选中折点时只改那一点 */
  box.querySelectorAll('[data-crin]').forEach(inp => inp.onchange = () => {
    const v = clamp(Math.round(+inp.value || 0), 0, 40);
    if (ptSel != null) {
      wireSetCornerAt(w, ptSel, v);
      renderPhy(); renderPhyInspector();
      setStatus2(`第 ${ptSel + 1} 个折点改成${v ? '圆角 R' + v : '尖角（直角）'}`, true);
      return;
    }
    w.corner = v;
    renderPhy(); renderPhyInspector();
    setStatus2(v ? `整条线的拐角改成圆角 R${v}` : '整条线的拐角改成尖角（直角）', true);
  });
  /* 跳弧半径：档位或任意数值，都记在 w.hopR（等于默认值就清掉，保持数据干净） */
  const setHopR = v => {
    const r = clamp(Math.round(v), 2, 20);
    if (r === 6) delete w.hopR; else w.hopR = r;
    renderPhy(); renderPhyInspector();
    setStatus2(`这条线跨过别的导线时鼓包半径改为 R${r}`, true);
  };
  box.querySelectorAll('[data-hopr]').forEach(b => b.onclick = () => setHopR(+b.dataset.hopr));
  box.querySelectorAll('[data-hoprin]').forEach(inp => inp.onchange = () => setHopR(+inp.value || 6));
  /* 弧向前进方向的哪一侧鼓：换一边等于把弧翻个面 */
  box.querySelectorAll('[data-hopside]').forEach(b => b.onclick = () => {
    const v = b.dataset.hopside === '1' ? 1 : 0;
    if (v === 1) delete w.hopSide; else w.hopSide = 0;
    renderPhy(); renderPhyInspector();
    setStatus2(v ? '跳弧改成顺时针方向鼓（弧向 ↻）' : '跳弧改成逆时针方向鼓（弧向 ↺）', true);
  });
  box.querySelectorAll('[data-hopsideat]').forEach(b => b.onclick = () => {
    const k = b.dataset.hopsideat, v = b.dataset.sideat === '1' ? 1 : 0;
    const base = (w.hopSide != null ? w.hopSide : 1) ? 1 : 0;
    w.hopSideAt = w.hopSideAt || {};
    if (v === base) delete w.hopSideAt[k]; else w.hopSideAt[k] = v;
    if (!Object.keys(w.hopSideAt).length) delete w.hopSideAt;
    renderPhy(); renderPhyInspector();
    setStatus2(v ? '这一处交叉单独改成顺时针鼓' : '这一处交叉单独改成逆时针鼓', true);
  });
  box.querySelectorAll('[data-sideat-reset]').forEach(b => b.onclick = () => {
    const k = b.dataset.sideatReset;
    if (w.hopSideAt) { delete w.hopSideAt[k]; if (!Object.keys(w.hopSideAt).length) delete w.hopSideAt; }
    renderPhy(); renderPhyInspector();
    setStatus2('这一处交叉的弧向恢复跟整线默认', true);
  });
  box.querySelectorAll('[data-hopflip]').forEach(b => b.onclick = () => {
    const m = String(b.dataset.hopflip).match(/^(\d+)>(\d+)(?:#(\d+))?$/);
    if (!m) return;
    const who = wireHopToggle(+m[1], +m[2], m[3] == null ? null : +m[3]);
    renderPhy(); renderPhyInspector();
    setStatus2(`交叉处改由导线 #${who + 1} 鼓包跨过`, true);
  });
  box.querySelectorAll('[data-wlock]').forEach(b => b.onclick = () => {
    const on = b.dataset.wlock === '1';
    const now = wireLock(w, on);
    if (now == null) { toast('这条导线两端已不通，无法锁定'); return; }
    renderPhy(); renderPhyInspector();
    setStatus2(now
      ? '已锁定走向：这条线不再随器材移动，自动避障也会跳过它'
      : '已解除锁定：折点重新跟着器材走', true);
  });
}

/* 框选矩形：直接叠在 SVG 上，不参与电路，松手即消失 */
function drawMarq(svg, m) {
  let r = svg.querySelector('.marq');
  if (!r) {
    r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('class', 'marq');
    svg.appendChild(r);
  }
  r.setAttribute('x', Math.min(m.x0, m.x1).toFixed(1));
  r.setAttribute('y', Math.min(m.y0, m.y1).toFixed(1));
  r.setAttribute('width', Math.abs(m.x1 - m.x0).toFixed(1));
  r.setAttribute('height', Math.abs(m.y1 - m.y0).toFixed(1));
  r.setAttribute('rx', '4');
}

/* 多选（框选）属性卡：成组 / 批量旋转镜像 / 批量复制 / 批量删除 */
function renderMultiInspector(box) {
  const ps = selList();
  if (ps.length < 2) { box.classList.remove('on'); box.innerHTML = ''; return; }
  const b = selBox(ps);
  const names = {};
  ps.forEach(p => { names[PARTS[p.type].name] = (names[PARTS[p.type].name] || 0) + 1; });
  const summary = Object.keys(names).map(n => `${n}×${names[n]}`).join('、');
  box.classList.add('on');
  box.innerHTML = `
    <div class="insp-title"><span class="k">已选 ${ps.length} 个元件</span><span class="b">框选</span>
      <button class="x" data-multi="clear">✕</button></div>
    <div class="kv"><span class="k">包含</span><span class="v">${summary}</span></div>
    <div class="kv"><span class="k">选区范围</span><span class="v">${Math.round(b.w)} × ${Math.round(b.h)} 单位</span></div>
    <div class="seg wrap"><button data-multi="group" title="把这 ${ps.length} 个元件合成一个新分组">合成分组</button>
      <button data-multi="rot" title="绕选区中心旋转 90°（快捷键 R）">批量旋转</button>
      <button data-multi="mir" title="绕选区竖直中线左右镜像（快捷键 M）">批量镜像</button>
      <button data-multi="dup">批量复制</button>
      <button data-multi="del" class="danger" title="连同两端都被选中的导线一起删除（Del）">批量删除</button></div>
    <div class="hint-box">框选：按住 <b>Shift</b> 在空白处拖出一个框，框到的元件全部选中。批量旋转 / 镜像按<b>整个选区的包围盒</b>算，不改电学参数。</div>`;
  box.querySelectorAll('[data-multi]').forEach(btn => btn.addEventListener('click', () => {
    const act = btn.dataset.multi;
    if (act === 'clear') { P.selMulti = []; renderPhy(); renderPhyInspector(); return; }
    if (act === 'group') {
      const g = groupFromParts(ps);
      P.selMulti = []; P.sel = ps[0] ? ps[0].id : null;
      renderPhy(); renderPhyInspector();
      setStatus2(g ? `已把 ${ps.length} 个元件合成 ${g.name}（拖动任一成员整组跟随）` : '至少需要 2 个元件才能成组', true);
      return;
    }
    if (act === 'rot' || act === 'mir') {
      const n = act === 'rot' ? selRotate(ps) : selMirror(ps);
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(`已对 ${n} 个元件批量${act === 'rot' ? '旋转 90°' : '左右镜像'}`, true);
      return;
    }
    if (act === 'dup') {
      const adds = [];
      ps.forEach(src => { const c = clonePartObj(src, 40, 40); P.parts.push(c); adds.push(c.id); });
      P.selMulti = adds; P.sel = null;
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(`已批量复制 ${adds.length} 个元件（含在偏移处，导线不复制）`, true);
      return;
    }
    if (act === 'del') {
      const n = selDelete(ps);
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(`已批量删除 ${n} 个元件（两端都在选区内的导线一并删除）`, true);
    }
  }));
}

function renderPhyInspector() {
  const box = $('#phy-inspector');
  if (P.selWire != null && P.wires[P.selWire]) return renderWireInspector(box);
  if ((P.selMulti || []).length >= 2 && P.sel === null) return renderMultiInspector(box);
  if (P.sel === null) { box.classList.remove('on'); box.innerHTML = ''; return; }
  const p = P.parts.find(x => x.id === P.sel);
  if (!p) { box.classList.remove('on'); box.innerHTML = ''; return; }
  const d = PARTS[p.type];
  const br = (P.res && P.res.branch[p.id]) || { I: 0, U: 0, P: 0 };
  let ctrl = '';
  if (p.type === 'battery') {
    const E = p.props.voltage, rint = p.props.r || 0;
    const I = Math.abs(br.I), Uterm = P.res && P.res.ok ? (P.res.battU || E) : E;
    ctrl = `<div class="slider-row"><label>电动势 E <b>${E.toFixed(1)} V</b></label>
      <input type="range" min="1.5" max="12" step="0.5" value="${E}" data-k="voltage"></div>
      <div class="slider-row"><label>内阻 r <b>${rint.toFixed(1)} Ω</b></label>
      <input type="range" min="0" max="5" step="0.1" value="${rint}" data-k="r"></div>
      <div class="kv"><span class="k">路端电压 U</span><span class="v" id="bat-u">${Uterm.toFixed(2)} V</span></div>
      <div class="kv"><span class="k">内阻压降 Ir</span><span class="v" id="bat-ir">${(I * rint).toFixed(2)} V</span></div>
      <div class="kv"><span class="k">输出功率 P=UI</span><span class="v" id="bat-pout">${(Uterm * I).toFixed(2)} W</span></div>
      <div class="kv"><span class="k">内耗功率 I²r</span><span class="v" id="bat-pin">${(I * I * rint).toFixed(2)} W</span></div>
      <div class="hint-box">真实电池有内阻：电流越大，内阻上分掉的电压 Ir 越多，<b>路端电压 U = E − Ir</b> 越低。把内阻拖到 0 就是理想电源。</div>`;
  } else if (p.type === 'acsource') {
    const U = p.props.rms, f = p.props.freq || 50, rint = p.props.r || 0;
    const Um = U * Math.SQRT2;
    ctrl = `<div class="slider-row"><label>有效值 U <b>${U.toFixed(1)} V~</b></label>
      <input type="range" min="1.5" max="12" step="0.5" value="${U}" data-k="rms"></div>
      <div class="slider-row"><label>频率 f <b>${f} Hz</b></label>
      <input type="range" min="10" max="100" step="10" value="${f}" data-k="freq"></div>
      <div class="slider-row"><label>内阻 r <b>${rint.toFixed(1)} Ω</b></label>
      <input type="range" min="0" max="5" step="0.1" value="${rint}" data-k="r"></div>
      <div class="kv"><span class="k">峰值 Uₘ = √2·U</span><span class="v">${Um.toFixed(2)} V</span></div>
      <div class="kv"><span class="k">有效值 U</span><span class="v">${U.toFixed(2)} V</span></div>
      <div class="kv"><span class="k">周期 T = 1/f</span><span class="v">${(1000 / f).toFixed(1)} ms</span></div>
      <div class="hint-box">交流电源输出<b>正弦交流电</b>：电压、电流的大小和方向都在周期性变化，但用多用电表<b>交流挡</b>测出来的都是<b>有效值</b>（与同值直流发热效果相同）。课本上的 220 V 也是有效值，峰值约 311 V。</div>`;
  } else if (p.type === 'switch') {
    ctrl = `<div class="seg"><button data-set="on" class="${p.props.closed ? 'on' : ''}">闭合</button><button data-set="off" class="${p.props.closed ? '' : 'on'}">断开</button></div>
      <div class="kv"><span class="k">当前状态</span><span class="v" style="color:${p.props.closed ? '#15a05a' : '#c1761a'}">${p.props.closed ? '闭合（通路）' : '断开（断路）'}</span></div>
      <div class="hint-box">开关用来<b>控制电路通断</b>：闭合时电流通过，断开时电路中断、所有用电器都不工作。<br>也可以直接点画布上的开关元件来通断。</div>`;
  } else if (p.type === 'spdt') {
    const pos = p.props.pos || 0;
    const In = Math.abs(br.I);
    ctrl = `<div class="kv"><span class="k">刀位</span><span class="v" style="color:${pos ? '#2f8fd0' : '#15a05a'}">公共端接通第 ${pos ? 2 : 1} 掷</span></div>
      <div class="seg"><button data-set="1" class="${pos ? '' : 'on'}">接第 1 掷</button><button data-set="2" class="${pos ? 'on' : ''}">接第 2 掷</button></div>
      <div class="kv"><span class="k">本支路电流</span><span class="v">${fmtI(In)} A</span></div>
      <div class="hint-box">双掷开关是<b>单刀双掷</b>：公共端（下方）只能同时接通上面两个静触点中的<b>一个</b>。<br>所以它常用来：① 在两条支路之间<b>切换</b>（如两灯交替亮）；② 做<b>换向开关</b>改变电动机转向；③ 与另一个双掷开关组成<b>双联开关</b>，两处控制同一盏灯。<br>点画布上的开关也能直接扳动。</div>`;
  } else if (p.type === 'battery2') {
    const cells = p.props.cells || 3;
    const In = P.res ? Math.abs(P.res.battI || 0) : Math.abs(br.I);
    const U = P.res && P.res.ok ? P.res.battU : (p.props.voltage || 0);
    ctrl = `<div class="seg">${[2, 3, 4, 6].map(c => `<button data-cells="${c}" class="${cells === c ? 'on' : ''}">${c} 节</button>`).join('')}</div>
      <div class="kv"><span class="k">电动势 E</span><span class="v">${(p.props.voltage || 0).toFixed(1)} V（每节 1.5 V 串联）</span></div>
      <div class="kv"><span class="k">内阻 r</span><span class="v">${(p.props.r || 0).toFixed(1)} Ω（每节 0.3 Ω）</span></div>
      <div class="kv"><span class="k">路端电压 U</span><span class="v">${U.toFixed(2)} V</span></div>
      <div class="kv"><span class="k">输出电流 I</span><span class="v">${fmtI(In)} A</span></div>
      <div class="kv"><span class="k">内部损耗 P内 = I²r</span><span class="v">${(In * In * (p.props.r || 0)).toFixed(3)} W</span></div>
      <div class="hint-box">电池组是<b>多节干电池串联</b>：电动势相加（每节 1.5 V），内阻也相加（每节约 0.3 Ω）。<br>串联<b>不能</b>提高供电能力太多——电流越大，内阻分掉的电压 I·r 越多，路端电压 U = E − Ir 掉得越明显。</div>`;
  } else if (p.type === 'bulbt') {
    const T = p.props.heatT || 0;
    const rNow = 10 * (1 + 0.008 * Math.max(0, T));
    const Ih = Math.abs(br.I);
    ctrl = `<div class="kv"><span class="k">灯丝温升</span><span class="v" style="color:${T > 20 ? '#c1761a' : '#15a05a'}">${T.toFixed(1)} K（${T.toFixed(0)} ℃）</span></div>
      <div class="kv"><span class="k">冷态电阻 R₀</span><span class="v">10.00 Ω（断开电源时）</span></div>
      <div class="kv"><span class="k">当前灯丝电阻</span><span class="v">${rNow.toFixed(2)} Ω（R = R₀(1+αΔT)）</span></div>
      <div class="kv"><span class="k">通过电流</span><span class="v">${fmtI(Ih)} A</span></div>
      <div class="kv"><span class="k">判断</span><span class="v">${T < 3 ? '冷态（还没热起来）' : (rNow > 11 ? '已发热 · 电阻变大' : '刚通电')}</span></div>
      <div class="insp-actions" style="margin:4px 0 2px"><button class="btn sm" data-act="cool">断电冷却（回到冷态）</button></div>
      <div class="hint-box">钨丝灯泡的灯丝电阻随温度升高而<b>明显变大</b>：冷态约 10 Ω，正常发光时会升到十几二十欧。<br>所以刚闭合开关的一瞬间电流最大，灯丝烧断通常就发生在这一瞬间；接着电流会随灯丝升温而下降。<br>本版按 <b>α = 0.008 /K</b> 的线性温度系数做教学放大，不是真实钨丝 2500 K 量级。</div>`;
  } else if (p.type === 'resistor') {
    ctrl = `<div class="seg">${[5, 10, 20, 100, 1000].map(r => `<button data-r="${r}" class="${p.props.r === r ? 'on' : ''}">${r}Ω</button>`).join('')}</div>
      <div class="hint-box">定值电阻阻值越大，与其他元件串联时分压越多。<br>用<b>伏安法</b>测它时要注意：电流表有内阻（0.1 Ω）、电压表有内阻（3 kΩ），两种接法都会带来系统误差。</div>`;
  } else if (p.type === 'rheostat') {
    ctrl = `<div class="slider-row"><label>接入阻值 <b>${(p.props.rmax * p.props.ratio).toFixed(1)} Ω</b></label>
      <input type="range" min="0" max="1" step="0.02" value="${p.props.ratio}" data-k="ratio"></div>
      <div class="hint-box">滑片向右移动，接入电路的电阻线变长，阻值变大，电路电流变小。</div>`;
  } else if (p.type === 'ammeter' || p.type === 'voltmeter') {
    const isA = p.type === 'ammeter';
    const ranges = isA ? [0.6, 3] : [3, 15];
    const over = Math.abs(br.I) > p.props.range || Math.abs(br.U) > p.props.range;
    const rint = isA ? ((p.props.range || 0.6) <= 0.6 ? 0.1 : 0.02) : 1000 * (p.props.range || 3);
    ctrl = `<div class="seg">${ranges.map(r => `<button data-range="${r}" class="${p.props.range === r ? 'on' : ''}">0~${r}${isA ? 'A' : 'V'}</button>`).join('')}</div>
      <div class="kv"><span class="k">当前量程内阻</span><span class="v">${isA ? rint.toFixed(2) + ' Ω' : (rint / 1000).toFixed(0) + ' kΩ（1 kΩ/V）'}</span></div>
      <div class="hint-box">电表左侧是<b>量程接线柱</b>：导线接在 ${ranges[0]}${isA ? 'A' : 'V'} 柱上就是小量程，接在 ${ranges[1]}${isA ? 'A' : 'V'} 柱上就是大量程（右侧为公共端）。${isA ? '电流表串联接入电路' : '电压表并联在被测元件两端'}。<br>被测值超过量程会显示“超量程”，应换用 ${ranges[1]}${isA ? 'A' : 'V'} 接线柱。${over ? '<br><b style="color:#ff9a92">当前已超量程，请换大量程接线柱。</b>' : ''}<br>${isA ? '电流表有内阻，串进电路会分掉少量电压，使测得的 R = U/I <b>偏大</b>。' : '电压表内阻不是无穷大，并入后会分走少量电流，使测得的 R = U/I <b>偏小</b>。'}</div>`;
  } else if (p.type === 'ohmmeter') {
    const o = (P.res && P.res.ohm) || null;
    const mode = p.props.mode || 'ohm';
    const mult = p.props.mult || 1;
    const zeroed = p.props.zeroedAt === mult;
    const pos = o ? clamp(o.pos, 0, 1) : 0;
    const modeBar = `<div class="seg">${[['ohm', '欧姆挡'], ['dcv', '直流电压'], ['dca', '直流电流'], ['acv', '交流电压'], ['cont', '通断'], ['hfe', 'hFE']]
      .map(([m, t]) => `<button data-mode="${m}" class="${mode === m ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    const jr = p.props.jackR || 'v';
    const jackBar = `<div class="kv"><span class="k">红表笔插孔</span><span class="v" style="color:${jr === 'v' ? '#15a05a' : '#c1761a'}">${jr === 'v' ? 'VΩ 孔' : 'A 孔'}</span></div>
      <div class="seg"><button data-jack="v" class="${jr === 'v' ? 'on' : ''}">插 VΩ 孔</button><button data-jack="a" class="${jr === 'a' ? 'on' : ''}">插 A 孔</button></div>
      ${(jr === 'a' && mode !== 'dca') || (jr === 'v' && mode === 'dca') ? `<div class="warn-box">表笔插孔与挡位不匹配：${jr === 'a' ? 'A 孔内只有 0.05 Ω 分流器，测电压/电阻相当于把表笔直接短接' : 'VΩ 孔内是 20 kΩ/V 的高阻，测电流时电流几乎通不过'}。</div>` : ''}
      <div class="hint-box" style="margin-bottom:6px">${getJackHint(jr, mode)}</div>`;
    const polRev = !!p.props.polRev;
    const fuseOk = p.props.fuseOk !== 0;
    const extraBar = `<div class="kv"><span class="k">红黑表笔</span><span class="v" style="color:${polRev ? '#c1761a' : '#15a05a'}">${polRev ? '已对调（红笔接低电位）' : '正常（红笔接高电位）'}</span></div>
      <div class="seg"><button data-pol="0" class="${!polRev ? 'on' : ''}">红笔接正</button><button data-pol="1" class="${polRev ? 'on' : ''}">红黑表笔对调</button></div>
      <div class="kv"><span class="k">A 孔保险丝 0.5 A</span><span class="v" style="color:${fuseOk ? '#15a05a' : '#e0554d'}">${fuseOk ? '完好' : '已烧断'}</span></div>
      ${fuseOk ? '' : '<div class="insp-actions" style="margin:4px 0 2px"><button class="btn sm" data-act="fuse">更换保险丝</button></div><div class="warn-box">保险丝已烧断：A 孔支路断路，所有电流挡（以及 A 孔测电压）读数都无效，必须先换保险丝。</div>'}
      ${polRev ? '<div class="warn-box">表笔已对调：直流挡指针会<b>反向偏转</b>（交流挡不受影响），读数带负号。</div>' : ''}`;
    const mech = p.props.mechErr || 0;
    const mechBox = `<div class="kv"><span class="k">机械零位</span><span class="v" style="color:${Math.abs(mech) < 0.005 ? '#15a05a' : '#c1761a'}">${Math.abs(mech) < 0.005 ? '已校到 0 位' : '偏离 ' + (mech * 100).toFixed(0) + '%'}</span></div>
      ${Math.abs(mech) < 0.005 ? '' : '<div class="insp-actions" style="margin:4px 0 2px"><button class="btn sm" data-act="mech">转动零位螺丝 · 校零</button></div><div class="warn-box">使用前必须先做<b>机械调零</b>：指针不在左端 0 位，所有挡位读数都会整体偏移。</div>'}`;
    let ctrl2 = '';
    if (mode === 'ohm') {
      const readTxt = !o || !o.connected ? '未接通'
        : (o.read == null ? '∞（开路）' : o.read.toFixed(2) + ' Ω');
      ctrl2 = `${modeBar}${extraBar}
        <div class="seg">${[1, 10, 100].map(m => `<button data-mult="${m}" class="${mult === m ? 'on' : ''}">×${m}</button>`).join('')}</div>
        ${mechBox}
        <div class="kv"><span class="k">指针位置</span><span class="v">${Math.round(pos * 100)}%（0 在右）</span></div>
        <div class="kv"><span class="k">读数 R</span><span class="v">${readTxt}</span></div>
        <div class="kv"><span class="k">调零状态</span><span class="v" style="color:${zeroed ? '#15a05a' : '#c1761a'}">${zeroed ? '已调零' : '未调零'}</span></div>
        <div class="kv"><span class="k">该挡中值</span><span class="v">${15 * mult} Ω</span></div>
        ${o && o.live ? '<div class="warn-box">被测电阻<b>带电</b>，读数无效——必须先断开电源再测电阻。</div>' : ''}
        ${o && o.invalid ? '<div class="warn-box">两端接的是电源或电表，欧姆挡不能测带电元件。</div>' : ''}
        ${o && o.shorted && !zeroed ? '<div class="warn-box">两表笔已短接但指针未到 0 位，需转动调零旋钮（点下面按钮）。</div>' : ''}
        ${o && o.band === 'low' && !o.shorted ? '<div class="warn-box">指针挤在右端，应换<b>小倍率</b>挡（先换挡，再重新调零）。</div>' : ''}
        ${o && o.band === 'high' && !o.shorted ? '<div class="warn-box">指针挤在左端（读数太大），应换<b>大倍率</b>挡。</div>' : ''}
        <div class="insp-actions" style="margin:4px 0 2px"><button class="btn sm" data-act="zero">短接表笔 · 调零</button></div>
        <div class="hint-box">欧姆挡刻度是<b>反的且不均匀</b>：右端 0 Ω、左端 ∞。每次换挡都要重新短接调零。<br>测电阻前必须<b>把被测电阻与电源断开</b>，否则读数不准、表头受损。</div>`;
    } else if (mode === 'dcv') {
      const U = o ? o.U : 0, over = o && o.over;
      ctrl2 = `${modeBar}${extraBar}
        <div class="seg">${[10, 2.5].map(v => `<button data-dcv="${v}" class="${(p.props.dcv || 10) === v ? 'on' : ''}">${v} V</button>`).join('')}</div>
        ${mechBox}
        <div class="kv"><span class="k">读数 U</span><span class="v" style="color:${o && o.fuse ? '#e0554d' : over ? '#e0554d' : ''}">${o && o.fuse ? '保险断 · 无读数' : o ? U.toFixed(2) + ' V' : '—'}</span></div>
        <div class="kv"><span class="k">指针位置</span><span class="v">${Math.round(pos * 100)}%</span></div>
        <div class="kv"><span class="k">该挡内阻</span><span class="v">${((p.props.dcv || 10) * 20).toFixed(0)} kΩ（20 kΩ/V）</span></div>
        ${over ? '<div class="warn-box">超量程！应立即改接 <b>10 V</b>（或更高）挡再测。</div>' : ''}
        ${o && o.miswire === 'series' ? '<div class="warn-box">电压挡内阻极大，<b>不能串联</b>在电路里——请把表笔<b>并联</b>在被测元件两端。</div>' : ''}
        ${o && o.miswire === 'shunt' ? '<div class="warn-box">表笔两端等电位（被导线短接），读数近 0，请并到要测的元件两端。</div>' : ''}
        <div class="hint-box">直流电压挡：<b>并联</b>在被测元件两端，红笔接高电位。<br>量程越小内阻越低、对电路影响越大，但指针偏转更明显。</div>`;
    } else if (mode === 'acv') {
      const U = o ? o.U : 0, over = o && o.over;
      const acSrc = P.parts.find(x => x.type === 'acsource');
      const Umv = acSrc ? (acSrc.props.rms * Math.SQRT2) : 0;
      ctrl2 = `${modeBar}${extraBar}
        <div class="seg">${[10, 250].map(v => `<button data-acv="${v}" class="${(p.props.acv || 10) === v ? 'on' : ''}">${v} V~</button>`).join('')}</div>
        ${mechBox}
        <div class="kv"><span class="k">读数 U（有效值）</span><span class="v" style="color:${o && o.fuse ? '#e0554d' : over ? '#e0554d' : ''}">${o && o.fuse ? '保险断 · 无读数' : o ? U.toFixed(2) + ' V' : '—'}</span></div>
        <div class="kv"><span class="k">指针位置</span><span class="v">${Math.round(pos * 100)}%</span></div>
        <div class="kv"><span class="k">该挡内阻</span><span class="v">${((p.props.acv || 10) * 20).toFixed(0)} kΩ（20 kΩ/V）</span></div>
        ${acSrc ? `<div class="kv"><span class="k">电源峰值 Uₘ</span><span class="v">${Umv.toFixed(2)} V = √2 · U</span></div>` : ''}
        ${over ? '<div class="warn-box">超量程！应立即改接 <b>250 V~</b> 挡再测。</div>' : ''}
        ${o && o.miswire === 'series' ? '<div class="warn-box">交流电压挡同样<b>不能串联</b>——请把表笔<b>并联</b>在被测元件两端。</div>' : ''}
        <div class="hint-box">交流电压挡读的是<b>有效值</b>，与直流挡一样<b>并联</b>测量。<br>读数 × √2 ≈ 电压峰值 Uₘ；家用电 220 V 指的是有效值，峰值约 311 V。</div>`;
    } else if (mode === 'cont') {
      const beep = o && o.beep;
      const rx = o && o.rx;
      ctrl2 = `${modeBar}${extraBar}
        ${mechBox}
        <div class="kv"><span class="k">测量结果</span><span class="v" style="color:${beep ? '#15a05a' : '#c1761a'}">${!o || !o.connected ? '未接通' : beep ? '导通（蜂鸣）' : '不通（OL）'}</span></div>
        <div class="kv"><span class="k">所测电阻</span><span class="v">${rx == null ? '—' : rx >= 1e6 ? '∞（断路）' : rx >= 1000 ? (rx / 1000).toFixed(1) + ' kΩ' : rx.toFixed(1) + ' Ω'}</span></div>
        <div class="kv"><span class="k">判断阈值</span><span class="v">≤ 10 Ω 判导通</span></div>
        ${o && o.live ? '<div class="warn-box">被测部分<b>带电</b>，通断挡不能带电测量。</div>' : ''}
        <div class="hint-box">通断挡用来快速查<b>断线、虚接、灯丝断没断</b>：导通时发声、指针摆到右端。<br>测量前同样要<b>断开电源</b>。</div>`;
    } else if (mode === 'hfe') {
      const tube = P.parts.find(x => x.id === (p.props.hfeId || 0) && x.type === 'transistor');
      const pol = p.props.hfePol || 'npn';
      const beta = o && o.beta != null ? o.beta : null;
      ctrl2 = `${modeBar}${extraBar}
        <div class="kv"><span class="k">插座状态</span><span class="v" style="color:${tube ? '#7a4bd0' : '#c1761a'}">${tube ? `已插入 ${tube.props.pnp ? 'PNP' : 'NPN'} 管（β 标称 ${tube.props.beta}）` : '空'}</span></div>
        <div class="seg"><button data-hfe-pol="npn" class="${pol === 'npn' ? 'on' : ''}">NPN</button><button data-hfe-pol="pnp" class="${pol === 'pnp' ? 'on' : ''}">PNP</button></div>
        <div class="kv"><span class="k">读数 hFE</span><span class="v" style="color:${beta ? '#7a4bd0' : '#c1761a'}">${beta == null ? '—' : (o.wired || o.polErr ? '0（无效）' : String(beta))}</span></div>
        <div class="kv"><span class="k">基极电流 I_B</span><span class="v">10 µA（表内恒流源）</span></div>
        <div class="kv"><span class="k">集电极电流 I_C</span><span class="v">${o && o.ic ? o.ic.toFixed(2) + ' mA' : '—'}</span></div>
        <div class="kv"><span class="k">放大倍数</span><span class="v">hFE = I_C / I_B</span></div>
        ${o && o.wired ? '<div class="warn-box">这个三极管还接在电路上。<b>必须先把它从电路里拆下来</b>（拔掉三根导线），再接进 hFE 插座，否则外电路会分走电流、读数偏小。</div>' : ''}
        ${o && o.polErr ? '<div class="warn-box">插座旁的 <b>NPN/PNP</b> 开关与管型不符，表头指针不动、读数为 0。按管型拨到位再读。</div>' : ''}
        <div class="insp-actions" style="margin:4px 0 2px">
          <button class="btn sm" data-act="hfe-in">${tube ? '取出三极管' : '把三极管插入插座'}</button>
        </div>
        <div class="hint-box">hFE 挡测的是三极管的<b>直流电流放大倍数</b> β = I_C / I_B。<br>表内给基极注入固定的小电流（10 µA），再测集电极电流，两者之比就是 β。<br>测量时三极管必须<b>脱离电路</b>，并按管型拨对 NPN/PNP 开关。</div>`;
    } else {
      ctrl2 = `${modeBar}${extraBar}
        <div class="seg">${[0.6, 3].map(v => `<button data-dca="${v}" class="${(p.props.dca || 0.6) === v ? 'on' : ''}">${v} A</button>`).join('')}</div>
        ${mechBox}
        <div class="kv"><span class="k">读数 I</span><span class="v" style="color:${o && o.fuse ? '#e0554d' : over ? '#e0554d' : ''}">${o && o.fuse ? '保险断 · 无读数' : o ? I.toFixed(3) + ' A' : '—'}</span></div>
        <div class="kv"><span class="k">指针位置</span><span class="v">${Math.round(pos * 100)}%</span></div>
        <div class="kv"><span class="k">该挡内阻</span><span class="v">0.05 Ω（很小）</span></div>
        ${over ? '<div class="warn-box">超量程！应换 <b>3 A</b> 挡，否则表头会被打坏。</div>' : ''}
        ${o && o.miswire === 'parallel' ? '<div class="warn-box">电流挡内阻只有 0.05 Ω，<b>直接并到电源两端就是短路</b>——必须<b>串联</b>在电路里。</div>' : ''}
        <div class="hint-box">直流电流挡：<b>串联</b>在电路中，让电流从红笔流入。<br>内阻极小，一旦并联在电源两端会造成短路大电流。</div>`;
    }
    ctrl = ctrl2 + (mode === 'hfe' ? '' : jackBar);
  } else if (p.type === 'transistor') {
    const o = P.res && P.res.ohm;
    const used = o && o.mode === 'hfe' && o.tubeId === p.id;
    ctrl = `<div class="seg">
        <button data-set="npn" class="${p.props.pnp ? '' : 'on'}">NPN 型</button>
        <button data-set="pnp" class="${p.props.pnp ? 'on' : ''}">PNP 型</button>
      </div>
      <div class="slider-row"><label>电流放大倍数 β <b>${p.props.beta || 120}</b></label>
        <input type="range" min="20" max="300" step="10" value="${p.props.beta || 120}" data-k="beta"></div>
      <div class="kv"><span class="k">管型</span><span class="v">${p.props.pnp ? 'PNP（锗/硅）' : 'NPN（硅）'}</span></div>
      <div class="kv"><span class="k">hFE 插座</span><span class="v" style="color:${used ? '#7a4bd0' : '#8d9cae'}">${used ? '已插入' : '未插入'}</span></div>
      <div class="hint-box">三极管是<b>电流放大</b>元件：基极一个很小的电流 I_B，就能控制集电极一个大得多的电流 I_C，β = I_C / I_B。<br>本版三极管只用于 <b>hFE 挡测 β</b>，没有做放大电路的动态仿真。</div>`;
  } else if (p.type === 'electromagnet') {
    const I = Math.abs(br.I);
    const pw = clamp(I * (p.props.turns || 150) / 150, 0, 1.6);
    ctrl = `<div class="seg">${[75, 150, 300].map(t => `<button data-turns="${t}" class="${p.props.turns === t ? 'on' : ''}">${t} 匝</button>`).join('')}</div>
      <div class="kv"><span class="k">磁性强弱</span><span class="v">${Math.round(pw * 100)}%</span></div>
      <div class="hint-box">线圈匝数越多、电流越大，磁性越强；断电后磁性消失（电流为零即无磁性）。</div>`;
  } else if (p.type === 'motor') {
    const I = Math.abs(br.I);
    const spd = clamp(I / 0.35, 0, 1.6);
    const dir = (br.I < 0) !== !!p.props.rev ? '反转' : '正转';
    ctrl = `<div class="seg">
        <button data-set="fwd" class="${!p.props.rev ? 'on' : ''}">正常接线</button>
        <button data-set="rev" class="${p.props.rev ? 'on' : ''}">反接电源</button>
      </div>
      <div class="kv"><span class="k">转动方向</span><span class="v">${I > 0.02 ? dir : '停转'}</span></div>
      <div class="kv"><span class="k">转速</span><span class="v">${Math.round(spd * 100)}%</span></div>
      <div class="slider-row"><label>线圈内阻 <b>${(p.props.r || 8).toFixed(1)} Ω</b></label>
        <input type="range" min="2" max="30" step="1" value="${p.props.r || 8}" data-k="r"></div>
      <div class="hint-box">通电线圈在磁场中受力转动，把电能转成机械能。电流越大转速越快；把电源两极反接，线圈受到的力反向，电动机反转。</div>`;
  }
  const gp0 = groupOf(p);
  const gp0All = gp0 ? groupAllParts(gp0).length : 0;
  const gp0Kids = gp0 ? groupChildren(gp0).length : 0;
  const gpPar = gp0 ? groupParentOf(gp0) : null;
  /* 能当父组的：不在本组子树里、也不是当前父组的组 */
  const nestTgt = gp0 ? P.groups.filter(x => x.id !== gp0.id && !groupDesc(gp0).some(y => y.id === x.id) && (gp0.parent || 0) !== x.id) : [];
  const grpHtml = gp0
    ? `<div class="kv"><span class="k">分组</span><span class="v">${gp0.name} · ${gp0All} 个元件</span></div>
       <div class="kv"><span class="k">层级</span><span class="v">第 ${groupDepth(gp0)} 层${gp0Kids ? ` · 含 ${gp0Kids} 个子组` : ''}</span></div>
       ${gpPar ? `<div class="kv"><span class="k">套在</span><span class="v">${groupPath(gpPar)}</span></div>` : ''}
       <div class="grp-rename"><input class="gin" id="grp-name" maxlength="10" value="${gp0.name}" placeholder="组名（最多 10 字）"><button class="btn sm" data-grp="rename">改名</button></div>
       <div class="seg wrap"><button data-grp="rot" title="整组绕组中心旋转 90°">整组旋转</button><button data-grp="mir">整组镜像</button><button data-grp="dup">复制本组</button><button data-grp="out">移出组</button><button data-grp="dis">解散组</button></div>
       ${P.groups.filter(x => x.id !== gp0.id).map(g => `<button class="btn sm" data-grp="merge:${g.id}" title="把本组全部元件并入 ${g.name}（合并成一层，不做多级嵌套）">整组并入 ${g.name}</button>`).join('')}
       ${nestTgt.length ? `<div class="seg wrap nest">${nestTgt.map(g => `<button data-grp="nest:${g.id}" title="把 ${gp0.name} 整个套进 ${g.name}，成为它的子组（多级嵌套）">套进 ${g.name}</button>`).join('')}</div>` : ''}
       ${gpPar ? `<button class="btn sm" data-grp="unnest" title="从 ${gpPar.name} 里提出来，变回顶层组">从 ${gpPar.name} 提出来</button>` : ''}
       <div class="hint-box">同组元件拖动任一个<b>整组跟随</b>，旋转 / 镜像 / 缩放 / 删除（Del）也一起生效（含子组里的元件）。「套进」= 组里再套组，可多层；组框只是标记，不参与电路计算。</div>`
    : `<div class="kv"><span class="k">分组</span><span class="v">未分组</span></div>
       <div class="seg wrap"><button data-grp="new">新建分组</button>${P.groups.map(g => `<button data-grp="join:${g.id}">并入${g.name}</button>`).join('')}</div>
       <div class="hint-box">也可以按住 <b>Shift</b> 单击另一个元件：把它并进当前元件所在的分组（还没有就自动新建）。</div>`;
  box.classList.add('on');
  box.innerHTML = `
    <div class="insp-title"><span class="k">${d.name}</span><span class="b">#${p.id}</span>
      <button class="x" data-act="close">✕</button></div>
    ${ctrl}
    <div class="kv"><span class="k">旋转 / 缩放 / 镜像</span><span class="v">${partRot(p)}° · ${Math.round(partScale(p) * 100)}%${p.mirror ? ' · 已镜像' : ''}</span></div>
    <div class="seg"><button data-tf="rot" title="每次旋转 90°（快捷键 R）">旋转</button><button data-tf="zin">放大</button><button data-tf="zout">缩小</button><button data-tf="mir" title="左右翻转，接线柱跟着翻（快捷键 M）">镜像</button><button data-tf="reset">复位</button></div>
    ${grpHtml}
    ${(p.type === 'battery' || p.type === 'battery2' || p.type === 'acsource' || p.type === 'ohmmeter') ? '' : `<div class="kv"><span class="k">两端电压</span><span class="v">${br.U.toFixed(2)} V</span></div>
    <div class="kv"><span class="k">通过电流</span><span class="v">${fmtI(Math.abs(br.I))} A</span></div>
    <div class="kv"><span class="k">功率 P=UI</span><span class="v">${br.P.toFixed(2)} W</span></div>`}
    ${needEnergy(p.type) ? `
    <div class="kv"><span class="k">消耗电能 W</span><span class="v" id="ei-w">${fmtE(energyOf(p.id).W)}</span></div>
    <div class="kv"><span class="k">发热量 Q=I²Rt</span><span class="v" id="ei-q">${fmtE(energyOf(p.id).Q)}</span></div>
    <div class="kv"><span class="k">导体温升</span><span class="v" id="ei-t">${(p.props.heatT || 0).toFixed(1)} ℃</span></div>` : ''}
    <div class="insp-actions"><button class="btn sm" data-act="dup">复制该元件</button><button class="btn sm danger" data-act="del">删除该元件</button></div>`;
  box.querySelectorAll('input[type=range]').forEach(inp => {
    inp.addEventListener('input', () => {
      p.props[inp.dataset.k] = +inp.value;
      P.res = solveCircuit(); renderPhy();
      const lb = inp.parentElement.querySelector('label b');
      if (inp.dataset.k === 'voltage') lb.textContent = (+inp.value).toFixed(1) + ' V';
      if (inp.dataset.k === 'ratio') lb.textContent = (p.props.rmax * +inp.value).toFixed(1) + ' Ω';
      if (inp.dataset.k === 'r') lb.textContent = (+inp.value).toFixed(1) + ' Ω';
      if (inp.dataset.k === 'beta') lb.textContent = String(+inp.value);
    });
  });
  box.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
    if (p.type === 'motor') p.props.rev = b.dataset.set === 'rev' ? 1 : 0;
    else if (p.type === 'transistor') p.props.pnp = b.dataset.set === 'pnp' ? 1 : 0;
    else if (p.type === 'spdt') p.props.pos = b.dataset.set === '2' ? 1 : 0;
    else p.props.closed = b.dataset.set === 'on';
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-tf]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.tf;
    const gp = groupOf(p);
    if (gp && (k === 'rot' || k === 'mir' || k === 'zin' || k === 'zout')) {
      if (k === 'rot') groupRotate(gp);
      else if (k === 'mir') groupMirror(gp);
      else groupScale(gp, k === 'zin' ? 0.1 : -0.1);
      renderPhy(); renderPhyInspector();
      setStatus2(`已对 ${gp.name} 整组${k === 'rot' ? '旋转 90°' : k === 'mir' ? '左右镜像' : (k === 'zin' ? '放大' : '缩小')}（${groupAllParts(gp).length} 个元件）`, true);
      return;
    }
    if (k === 'rot') p.rot = (partRot(p) + 90) % 360;
    else if (k === 'zin') p.scale = clamp(partScale(p) + 0.1, 0.6, 1.8);
    else if (k === 'zout') p.scale = clamp(partScale(p) - 0.1, 0.6, 1.8);
    else if (k === 'mir') p.mirror = p.mirror ? 0 : 1;
    else { p.rot = 0; p.scale = 1; p.mirror = 0; }
    p.scale = +partScale(p).toFixed(2);
    renderPhy(); renderPhyInspector();
    if (k === 'rot') setStatus2(`已旋转到 ${partRot(p)}°（接线柱跟着转，导线自动重连）`, true);
    if (k === 'mir') setStatus2(p.mirror ? '已左右镜像（接线柱位置随之翻转，电路拓扑不变）' : '已取消镜像', true);
  }));
  box.querySelectorAll('[data-grp]').forEach(b => b.addEventListener('click', () => {
    const act = b.dataset.grp;
    const gp = groupOf(p);
    if (act === 'new') {
      const g = groupNew();
      groupJoin(g, p);
      renderPhy(); renderPhyInspector();
      setStatus2(`已新建 ${g.name}：再选中别的元件点「并入${g.name}」，或按住 Shift 直接单击加入`, true);
    } else if (act.indexOf('join:') === 0) {
      const g = P.groups.find(x => x.id === +act.slice(5));
      if (g) {
        groupJoin(g, p);
        renderPhy(); renderPhyInspector();
        setStatus2(`已并入 ${g.name}（共 ${groupAllParts(g).length} 个元件）`, true);
      }
    } else if (act.indexOf('merge:') === 0 && gp) {
      const tgt = P.groups.find(x => x.id === +act.slice(6));
      if (tgt) {
        const n = groupMerge(gp, tgt);
        renderPhy(); renderPhyInspector();
        setStatus2(`已把 ${gp.name} 的 ${n} 个元件整组并入 ${tgt.name}（现共 ${groupAllParts(tgt).length} 个元件）`, true);
      }
    } else if (act.indexOf('nest:') === 0 && gp) {
      const tgt = P.groups.find(x => x.id === +act.slice(5));
      if (tgt) {
        const n = groupNest(gp, tgt);
        if (n < 0) { setStatus2(`不能把 ${gp.name} 套进 ${tgt.name}：那会套成环`, true); return; }
        renderPhy(); renderPhyInspector();
        setStatus2(n ? `已把 ${gp.name} 整套套进 ${tgt.name}（第 ${groupDepth(gp)} 层，共 ${groupAllParts(tgt).length} 个元件）` : `${gp.name} 已经在 ${tgt.name} 里了`, true);
      }
    } else if (act === 'unnest' && gp) {
      const par = groupParentOf(gp);
      if (groupUnnest(gp)) {
        renderPhy(); renderPhyInspector();
        setStatus2(`已把 ${gp.name} 从 ${par ? par.name : '父组'} 里提出来，变回第 ${groupDepth(gp)} 层`, true);
      }
    } else if (act === 'out' && gp) {
      groupLeave(p);
      renderPhy(); renderPhyInspector();
      setStatus2(`已移出 ${gp.name}${P.groups.some(x => x.id === gp.id) ? '' : '（不足 2 个元件，分组自动解散）'}`, true);
    } else if (act === 'dis' && gp) {
      const n = groupDesc(gp).length;
      groupDisband(gp);
      renderPhy(); renderPhyInspector();
      setStatus2(`已解散 ${gp.name}${n > 1 ? `（连 ${n - 1} 个子组一起拆除）` : ''}（元件本身都保留）`, true);
    } else if (act === 'rot' && gp) {
      groupRotate(gp); renderPhy(); renderPhyInspector();
      setStatus2(`已整组旋转 90°（${gp.name}）`, true);
    } else if (act === 'mir' && gp) {
      groupMirror(gp); renderPhy(); renderPhyInspector();
      setStatus2(`已整组左右镜像（${gp.name}）`, true);
    } else if (act === 'dup' && gp) {
      duplicateGroup(gp);
    } else if (act === 'rename' && gp) {
      const inp = box.querySelector('#grp-name');
      const oldName = gp.name;
      const nm = groupRename(gp, inp ? inp.value : '');
      renderPhy(); renderPhyInspector();
      setStatus2(`分组已改名：「${oldName}」→「${nm}」`, true);
    }
  }));
  const gin = box.querySelector('#grp-name');
  if (gin) gin.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const btn = box.querySelector('[data-grp="rename"]');
    if (btn) btn.click();
  });
  box.querySelectorAll('[data-cells]').forEach(b => b.addEventListener('click', () => {
    const c = +b.dataset.cells;
    p.props.cells = c;
    p.props.voltage = +(c * 1.5).toFixed(1);
    p.props.r = +(c * 0.3).toFixed(1);
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2(`电池组改为 ${c} 节串联：电动势 ${(c * 1.5).toFixed(1)} V、内阻 ${(c * 0.3).toFixed(1)} Ω`, true);
  }));
  box.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => {
    p.props.r = +b.dataset.r;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-range]').forEach(b => b.addEventListener('click', () => {
    /* 换量程 = 把导线改接到对应接线柱（真实电表的接法） */
    const want = +b.dataset.range;
    const terms = PARTS[p.type].terms;
    const to = terms.findIndex(t => t.range === want);
    if (to >= 0) {
      P.wires.forEach(w => {
        ['a', 'b'].forEach(k => {
          const s = String(w[k]).split(':');
          if (+s[0] !== p.id) return;
          const t = terms[+s[1]];
          if (t && t.range && t.range !== want) w[k] = p.id + ':' + to;
        });
      });
      P.pending = null;
    }
    p.props.range = want;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    p.props.mode = b.dataset.mode;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    const t = b.dataset.mode === 'ohm' ? '欧姆挡（测电阻前先断电、再短接调零）'
      : b.dataset.mode === 'dcv' ? '直流电压挡：表笔并联在被测元件两端'
      : b.dataset.mode === 'dca' ? '直流电流挡：表笔串联在电路中'
      : b.dataset.mode === 'acv' ? '交流电压挡：并联测量交流电压的有效值'
      : '通断挡：表笔跨接在被查元件两端，导通会蜂鸣';
    setStatus2('已切到' + t, true);
  }));
  box.querySelectorAll('[data-acv]').forEach(b => b.addEventListener('click', () => {
    p.props.acv = +b.dataset.acv;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-dcv]').forEach(b => b.addEventListener('click', () => {
    p.props.dcv = +b.dataset.dcv;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-dca]').forEach(b => b.addEventListener('click', () => {
    p.props.dca = +b.dataset.dca;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-jack]').forEach(b => b.addEventListener('click', () => {
    p.props.jackR = b.dataset.jack;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2(b.dataset.jack === 'a' ? '红表笔已改插 A 孔（只有测电流才插这里）' : '红表笔已改插 VΩ 孔', true);
  }));
  box.querySelectorAll('[data-hfe-pol]').forEach(b => b.addEventListener('click', () => {
    p.props.hfePol = b.dataset.hfePol;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-mult]').forEach(b => b.addEventListener('click', () => {
    p.props.mult = +b.dataset.mult;   /* 换挡必须重新调零：调零状态按挡位记录 */
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  const zb = box.querySelector('[data-act=zero]');
  if (zb) zb.addEventListener('click', () => {
    const o = P.res && P.res.ohm;
    p.props.zeroedAt = p.props.mult || 1;    /* 调零：把该挡的内阻校准到中值 */
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2((o && o.shorted ? '短接调零完成' : '已调零（注意：调零时表笔应短接）') + `：×${p.props.mult} 挡指针归满偏，可开始测量`, true);
  });
  const mb = box.querySelector('[data-act=mech]');
  if (mb) mb.addEventListener('click', () => {
    p.props.mechErr = 0;                     /* 机械调零：螺丝把指针校到左端 0 位 */
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2('机械调零完成：指针已指在左端 0 位，各挡读数不再整体偏移', true);
  });
  box.querySelectorAll('[data-pol]').forEach(b => b.addEventListener('click', () => {
    p.props.polRev = +b.dataset.pol;         /* 红黑表笔对调：直流挡指针反偏 */
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2(p.props.polRev ? '已对调红黑表笔：直流电压/电流挡指针将反向偏转' : '表笔接法已恢复正常（红笔接高电位）', true);
  }));
  const fb = box.querySelector('[data-act=fuse]');
  if (fb) fb.addEventListener('click', () => {
    p.props.fuseOk = 1;                       /* 换新保险丝：A 孔支路恢复导通 */
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2('已更换 0.5 A 保险丝，电流挡恢复可用', true);
  });
  const cb = box.querySelector('[data-act=cool]');
  if (cb) cb.addEventListener('click', () => {
    p.props.heatT = 0;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2('灯丝已冷却到室温：电阻回到冷态 10 Ω', true);
  });
  const hb = box.querySelector('[data-act=hfe-in]');
  if (hb) hb.addEventListener('click', () => {
    if (p.props.hfeId) { p.props.hfeId = 0; setStatus2('已把三极管从 hFE 插座里取出', true); }
    else {
      const tube = P.parts.find(x => x.type === 'transistor');
      if (!tube) { setStatus2('画布上还没有三极管，请先从右上角元件区拖一个三极管进来', true); return; }
      p.props.hfeId = tube.id;
      p.props.hfePol = tube.props.pnp ? 'pnp' : 'npn';
      setStatus2('三极管已插进 hFE 插座（极性开关已同步到管型），读出 β', true);
    }
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  });
  box.querySelectorAll('[data-turns]').forEach(b => b.addEventListener('click', () => {
    p.props.turns = +b.dataset.turns;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  const cl = box.querySelector('[data-act=close]');
  if (cl) cl.addEventListener('click', () => { P.sel = null; renderPhy(); renderPhyInspector(); });
  const dup = box.querySelector('[data-act=dup]');
  if (dup) dup.addEventListener('click', () => duplicatePart(p.id));
  const del = box.querySelector('[data-act=del]');
  if (del) del.addEventListener('click', () => {
    P.parts = P.parts.filter(x => x.id !== p.id);
    const deadW = [];
    P.wires.forEach((w, i) => { if (String(w.a).startsWith(p.id + ':') || String(w.b).startsWith(p.id + ':')) deadW.push(i); });
    deadW.sort((a, b) => b - a).forEach(i => wireDrop(i));
    groupPrune();
    P.sel = null;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  });
}

/* ---------- 数据表 ---------- */
function dtRecord() {
  const r = P.res;
  if (!r || !r.ok) { toast('电路尚未接通，无法记录读数'); return; }
  const am = P.parts.find(p => p.type === 'ammeter');
  const vm = P.parts.find(p => p.type === 'voltmeter');
  const target = P.parts.find(p => p.type === 'resistor') || P.parts.find(p => p.type === 'bulb');
  const U = vm ? Math.abs((r.branch[vm.id] || {}).U || 0)
    : (target ? Math.abs((r.branch[target.id] || {}).U || 0) : 0);
  const I = am ? Math.abs((r.branch[am.id] || {}).I || 0) : Math.abs(r.battI || 0);
  if (I < 1e-6) { toast('电流太小，先检查电路'); return; }
  DT.rows.push({ U, I, P: U * I });
  dtRender();
  toast('已记录 U=' + U.toFixed(2) + 'V，I=' + fmtI(I) + 'A，P=' + (U * I).toFixed(2) + 'W');
}

/* U–I 最小二乘：U = E − r·I（纵截距 = 电动势，斜率绝对值 = 内阻）
   —— 同一套最小二乘也用于伏安法：U = R·I，斜率就是待测电阻 */
function fitLine() {
  const n = DT.rows.length;
  if (n < 2) return null;
  const xs = DT.rows.map(r => r.I), ys = DT.rows.map(r => r.U);
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx < 1e-12) return null;
  const slope = sxy / sxx;
  const r2 = syy < 1e-12 ? 1 : (sxy * sxy) / (sxx * syy);
  return { slope, b: my - slope * mx, r2, count: n, mx, my };
}

function fitEMF() {
  const f = fitLine();
  if (!f || f.count < 3) return null;
  return { E: f.b, r: -f.slope, r2: f.r2, count: f.count };
}

/* 伏安法：斜率 > 0 说明 U 随 I 增大，是定值电阻；同时给出各组 R 的平均值与最大偏差 */
function fitR() {
  const f = fitLine();
  if (!f || f.slope <= 0) return null;
  const rs = DT.rows.map(r => r.U / r.I);
  const mean = rs.reduce((a, b) => a + b, 0) / rs.length;
  const dev = Math.max(...rs.map(x => Math.abs(x - mean) / mean)) * 100;
  return { R: f.slope, b: f.b, r2: f.r2, count: f.count, mean, dev, min: Math.min(...rs), max: Math.max(...rs) };
}

/* 伏安特性是不是"直线"：按 U 从小到大排，看各组 R 是否单调变大、涨幅多大
   钨丝灯泡升温后 R 变大 → 涨幅明显；定值电阻只在测量误差范围内抖动 */
function fitCurve() {
  const n = DT.rows.length;
  if (n < 3) return null;
  const rs = DT.rows.slice().sort((a, b) => a.U - b.U);
  const R = rs.map(r => r.U / r.I);
  const up = R.every((x, i) => i === 0 || x >= R[i - 1] - 1e-9);
  const rise = R[R.length - 1] - R[0];
  const pct = (rise / R[0]) * 100;
  return { n, R0: R[0], Rn: R[R.length - 1], rise, pct, up, curve: up && pct > 4 };
}

function dtRender() {
  const body = $('#dt-body'), chart = $('#dt-chart');
  if (!DT.rows.length) {
    body.innerHTML = '<div class="insp-empty">还没有数据。让电路工作后点“记录当前读数”。</div>';
    chart.innerHTML = '';
    return;
  }
  const fit = fitEMF();
  const fr = fitR();
  const cv = fitCurve();
  /* 斜率为正 = 定值电阻（U 随 I 增大）；斜率为负才是电源内阻实验，两者只显示对应的那一块 */
  const fits = !!(fit && fit.r > 0.01);
  const curved = !!(cv && cv.curve);
  const head = fr ? `<div class="kin-fit ea" style="margin-bottom:6px">
    <div class="kf-t">${curved ? 'U–I 拟合（R 不是定值，斜率只作参考）' : 'U–I 直线拟合（U = R·I，斜率即待测电阻）'}</div>
    <div class="kf-b">${curved
      ? `R 从 <b>${cv.R0.toFixed(1)} Ω</b> 升到 <b>${cv.Rn.toFixed(1)} Ω</b>（涨 ${cv.pct.toFixed(0)}%）· 平均 R̄ = ${fr.mean.toFixed(2)} Ω · R² = ${fr.r2.toFixed(3)} · ${fr.count} 组`
      : `<b>R = ${fr.R.toFixed(2)} Ω</b> · 平均 R̄ = ${fr.mean.toFixed(2)} Ω · 最大偏差 ${fr.dev.toFixed(2)}% · 截距 ${fr.b.toFixed(3)} V · R² = ${fr.r2.toFixed(3)} · ${fr.count} 组`}</div>
    ${curved ? `<div class="kf-b" style="margin-top:3px;color:#ffc078">各组 R 随 U 增大而<wbr>变大：灯丝温度越高电阻越大，<b>I–U 图线是弯的</b>，U/I 只代表"这一点"的电阻</div>` : ''}
  </div>` : '';
  body.innerHTML = `${head}${fits ? `<div class="kin-fit ea" style="margin-bottom:6px">
    <div class="kf-t">U–I 直线拟合（U = E − rI）</div>
    <div class="kf-b"><b>E = ${fit.E.toFixed(2)} V</b> · <b>r = ${fit.r.toFixed(2)} Ω</b> · R² = ${fit.r2.toFixed(3)} · ${fit.count} 组</div>
  </div>` : (fr ? '' : '<div class="kin-foot" style="padding:2px 2px 6px;color:#7d93a9">记录 3 组以上数据，自动拟合电动势 E 与内阻 r</div>')}
  <table class="dt"><thead><tr><th>#</th><th>U / V</th><th>I / A</th><th>P / W</th><th>R=U/I</th></tr></thead><tbody>
    ${DT.rows.map((r, i) => `<tr><td>${i + 1}</td><td>${r.U.toFixed(2)}</td><td>${r.I.toFixed(3)}</td><td>${(r.P == null ? r.U * r.I : r.P).toFixed(2)}</td><td>${(r.U / r.I).toFixed(1)}</td></tr>`).join('')}
  </tbody></table>`;
  chart.innerHTML = dtChart(fit, curved ? cv : null);
  body.scrollTop = body.scrollHeight;
}

function dtChart(fit, cv) {
  const W = 292, H = 152, pl = 34, pb = 24, pt = 12, pr = 12;
  const maxI = Math.max(...DT.rows.map(r => r.I), 0.1) * 1.18;
  const maxU = Math.max(...DT.rows.map(r => r.U), 1) * 1.15;
  const X = i => pl + (i / maxI) * (W - pl - pr);
  const Y = u => H - pb - (u / maxU) * (H - pt - pb);
  const pts = DT.rows.slice().sort((a, b) => a.I - b.I);
  const poly = pts.map(r => `${X(r.I).toFixed(1)},${Y(r.U).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}">
    <line x1="${pl}" y1="${H - pb}" x2="${W - pr}" y2="${H - pb}" stroke="#4a5462"/>
    <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${H - pb}" stroke="#4a5462"/>
    <text x="${W - pr}" y="${H - pb + 15}" font-size="9" fill="#8d99a7" text-anchor="end">I / A</text>
    <text x="${pl - 8}" y="${pt - 2}" font-size="9" fill="#8d99a7" text-anchor="middle">U/V</text>
    <text x="${pl - 5}" y="${H - pb}" font-size="8.5" fill="#6f7a88" text-anchor="end">0</text>
    <polyline points="${poly}" fill="none" stroke="#3f8cff" stroke-width="1.8"/>
    ${fit ? `<line x1="${X(0).toFixed(1)}" y1="${Y(fit.E).toFixed(1)}" x2="${X(maxI).toFixed(1)}" y2="${Y(Math.max(0, fit.E - fit.r * maxI)).toFixed(1)}" stroke="#ff8a5c" stroke-width="1.3" stroke-dasharray="4 3"/>` : ''}
    ${cv ? `<line x1="${X(0).toFixed(1)}" y1="${Y(0).toFixed(1)}" x2="${X(maxI).toFixed(1)}" y2="${Y(Math.min(maxU, cv.R0 * maxI)).toFixed(1)}" stroke="#6f7a88" stroke-width="1.1" stroke-dasharray="3 3"/><text x="${(X(maxI) - 4).toFixed(0)}" y="${(Y(Math.min(maxU, cv.R0 * maxI)) + 11).toFixed(0)}" font-size="8.5" fill="#8d99a7" text-anchor="end">冷态 10 Ω 参考线</text>` : ''}
    ${pts.map(r => `<circle cx="${X(r.I).toFixed(1)}" cy="${Y(r.U).toFixed(1)}" r="3.2" fill="#ffd166"/>`).join('')}
  </svg>`;
}

function dtExport() {
  if (!DT.rows.length) { toast('还没有数据可导出'); return; }
  const csv = '序号,U/V,I/A,P/W,R=U/I\n' + DT.rows.map((r, i) => `${i + 1},${r.U.toFixed(3)},${r.I.toFixed(4)},${(r.P == null ? r.U * r.I : r.P).toFixed(3)},${(r.U / r.I).toFixed(2)}`).join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '实验数据.csv';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('数据已导出为 CSV');
}

/* 导出当前电路图为 PNG（把页面样式内联进 SVG 快照） */
function phyExportPng() {
  try {
    const svg = $('#phy-svg');
    const vb = svg.viewBox.baseVal;
    if (!vb.width || !vb.height) { toast('画布还没准备好'); return; }
    const W = 1500, H = Math.round(W * vb.height / vb.width);
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', W);
    clone.setAttribute('height', H);
    const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    styleEl.textContent = Array.prototype.map.call(document.querySelectorAll('style'), s => s.textContent).join('\n');
    clone.insertBefore(styleEl, clone.firstChild);
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('x', vb.x); bg.setAttribute('y', vb.y);
    bg.setAttribute('width', vb.width); bg.setAttribute('height', vb.height);
    bg.setAttribute('fill', '#11151a');
    clone.insertBefore(bg, styleEl.nextSibling);
    const xml = new XMLSerializer().serializeToString(clone);
    const blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>' + xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#11151a';
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(img, 0, 0, W, H);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.download = 'NB物理' + (P.mode === 'sym' ? '电路图' : '实物图') + '.png';
      a.href = cv.toDataURL('image/png');
      a.click();
      toast('已导出 PNG 图片');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('导出失败，可直接截图保存'); };
    img.src = url;
  } catch (e) { toast('导出失败：' + e.message); }
}

function buildPhyUI() {
  $('#phy-tools').innerHTML = PHY_TOOLS.map(t => `
    <div class="tool" data-type="${t}"><svg viewBox="0 0 40 36">${PHY_ICONS[t]}</svg><span>${PARTS[t].name}</span></div>`).join('');
  energyLoopStart();
  $('#phy-tools').addEventListener('click', e => {
    const t = e.target.closest('.tool');
    if (t) addPart(t.dataset.type);
  });
  $('#phy-clear').addEventListener('click', () => {
    P.parts = []; P.wires = []; P.groups = []; P.sel = null; P.pending = null; ctlClearAll();
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    toast('电路已清空');
  });
  $('#phy-preset-series').addEventListener('click', () => preset('series'));
  $('#phy-preset-parallel').addEventListener('click', () => preset('parallel'));
  $('#phy-preset-ohm').addEventListener('click', () => preset('ohm'));
  $('#phy-preset-magnet').addEventListener('click', () => preset('magnet'));
  $('#phy-preset-motor').addEventListener('click', () => preset('motor'));
  $('#phy-preset-ac').addEventListener('click', () => preset('ac'));
  $('#phy-preset-amr').addEventListener('click', () => preset('amr'));
  $('#phy-preset-hfe').addEventListener('click', () => preset('hfe'));
$('#phy-preset-temp').addEventListener('click', () => preset('temp'));
$('#phy-preset-spdt').addEventListener('click', () => preset('spdt'));
$('#phy-preset-heat2').addEventListener('click', () => preset('heat2'));
$('#phy-preset-cell').addEventListener('click', () => preset('cell'));
  $('#phy-mode').addEventListener('click', () => {
    P.mode = P.mode === 'sym' ? 'real' : 'sym';
    $('#phy-mode').innerHTML = P.mode === 'sym' ? '<i>⬚</i>转实物图' : '<i>⌗</i>转电路图';
    $('#phy-mode').classList.toggle('on', P.mode === 'sym');
    $('#phy-env').textContent = '电与磁 · ' + (P.mode === 'sym' ? '电路图' : '实物图');
    renderPhy();
    toast(P.mode === 'sym' ? '已切换为电路图（符号）视图' : '已切换为实物图视图');
  });
  $('#phy-current').addEventListener('click', () => {
    P.showCurrent = !P.showCurrent;
    $('#phy-current').classList.toggle('on', P.showCurrent);
    renderPhy();
    toast(P.showCurrent ? '已显示电流：黄色流动虚线表示电流方向' : '已隐藏电流');
  });
  $('#phy-table').addEventListener('click', () => {
    const on = $('#phy-dtable').classList.toggle('on');
    $('#phy-table').classList.toggle('on', on);
    if (on) dtRender();
  });
  $('#dt-close').addEventListener('click', () => {
    $('#phy-dtable').classList.remove('on'); $('#phy-table').classList.remove('on');
  });
  $('#dt-record').addEventListener('click', dtRecord);
  /* 把已记录的数据一次性写进画布表格（没有表格就新建一张） */
  const fillTb = $('#dt-filltable');
  if (fillTb) fillTb.addEventListener('click', () => {
    if (!DT.rows.length) { toast('还没有数据，先点“记录当前读数”'); return; }
    let t = TB.tables[TB.tables.length - 1];
    if (!t) t = addTable();
    t.head = true;
    t.cols = 3;
    t.names = ['U / V', 'I / A', 'R / Ω'];
    t.rows = DT.rows.length;
    t.cells = DT.rows.map(r => [r.U.toFixed(2), r.I.toFixed(3), (r.U / r.I).toFixed(1)]);
    t.rev++;
    syncTbLayer();
    toast(`已把 ${DT.rows.length} 组数据填进画布表格`);
  });
  $('#dt-clear').addEventListener('click', () => { DT.rows = []; dtRender(); toast('数据已清空'); });
  $('#dt-export').addEventListener('click', dtExport);
  $('#dt-png').addEventListener('click', phyExportPng);
  $('#phy-present').addEventListener('click', () => {
    document.body.classList.toggle('present');
    toast(document.body.classList.contains('present') ? '已进入演示模式，按 Esc 退出' : '已退出演示模式');
  });
  $('#phy-zoom').addEventListener('click', () => {
    const zs = [1, 1.5, 2, 0.75, 0.5];
    setPhyZoom(zs[(zs.indexOf(phyZoom) + 1) % zs.length]);
  });
  $('#phy-search').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    $$('#phy-tools .tool').forEach(t => {
      t.style.display = (!q || PARTS[t.dataset.type].name.toLowerCase().includes(q)) ? '' : 'none';
    });
  });
  $('#phy-libtoggle').addEventListener('click', () => {
    const lib = $('#phy-tools').closest('.library');
    lib.style.display = lib.style.display === 'none' ? '' : 'none';
  });
  $('#phy-mhead').addEventListener('click', () => $('#phy-meterswrap').classList.toggle('collapsed'));
}


export { PHY_ICONS, PHY_TOOLS, addPart, duplicatePart, duplicateGroup, duplicateAll, bindPhyStage, buildPhyUI, dtChart, dtExport, dtRecord, dtRender, energyLoopStart, fitCurve, fitEMF, fitR, fitLine, phyExportPng, preset, refreshEnergyUI, renderPhyInspector, setStatus2 };
