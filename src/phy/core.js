/* phy/core.js — 物理电学台编排：画布表格、整台重绘、器材分组、多选批量、测量工具、读数卡与视图变换
   v5.118 拆四层：state（共享状态）→ model（参数/求解）→ draw（绘制）/ wire（导线）→ core（编排）。
   对外 API 与拆分前完全一致：ui.js / 3D / exp 仍从本文件取同样的名字。 */
import { clamp, fmtI, $ } from '../core/util.js';
import { syncBeep } from './audio.js';
import { ctlSVG } from './ctl.js';
import { P, DT, key } from './state.js';
import { PARTS, isBulbType, isSrc, partRot, partScale, srcE, termPos, wireDrop, isJKey, jMake, jParse, CTL_SZ_CORE } from './model.js';
import { drawPart, unmirrorText } from './draw.js';
import { wireEndPos, wireChain, wireAB, wireBranchAt, wirePtsAbs, wireInsertPoint, wireMovePoint, wireSnapPoint, wireDelPoint, wireClearPoints, wireAutoRoute, wireAutoRouteAll, wireLock, wireCornerAt, wireSetCornerAt, wireHopList, wireHopKey, wireHopSpotKey, wireHopOwner, wireHopToggle, wireHopPairs, wireCrossList, wireHopR, wireHopSide, wirePathRich, wirePathHops, wirePathMix, wireSameNet, wireSegX, wireAnchors, wireLenOf, wireCurrentOf } from './wire.js';

let phyZoom = 1;
const phyPan = { x: 350, y: 280 };
const MEAS = { mode: null, items: [], next: 1, pending: [] };
const TB = { tables: [], sel: null, next: 1 };
/* =====================================================================
   画布内表格（NB 的"表格"控件）
   —— 表格是画布上的独立对象：可拖动、可增行增列、可隐藏列名、双击直接填数。
   它不属于电路（不参与 MNA），只做数据记录用。
   ===================================================================== */
function addTable(x = 150, y = 110) {
  const t = {
    id: TB.next++, x, y, cols: 3, rows: 4, head: true, rev: 0,
    names: ['物理量', '数值', '单位'],
    cells: Array.from({ length: 4 }, () => ['', '', ''])
  };
  TB.tables.push(t);
  TB.sel = t.id;
  return t;
}
const tbW = t => Math.max(190, t.cols * 88);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function tbInnerHTML(t) {
  let head = '';
  if (t.head) {
    head = `<thead><tr>${Array.from({ length: t.cols }, (_, c) =>
      `<th><input class="nbt-in nbt-h" data-hc="${c}" value="${esc(t.names[c] || '')}" placeholder="列名"></th>`).join('')}</tr></thead>`;
  }
  let body = '';
  for (let r = 0; r < t.rows; r++) {
    body += '<tr>' + Array.from({ length: t.cols }, (_, c) =>
      `<td><input class="nbt-in" data-r="${r}" data-c="${c}" value="${esc((t.cells[r] || [])[c] || '')}"></td>`).join('') + '</tr>';
  }
  return `${head}<tbody>${body}</tbody>`;
}

function buildTbEl(t) {
  const el = document.createElement('div');
  el.className = 'nbt';
  el.dataset.tid = t.id;
  el.style.width = tbW(t) + 'px';
  el.innerHTML = `
    <div class="nbt-head">
      <span class="nbt-ttl">表格 #${t.id}</span>
      <span class="nbt-btns">
        <button data-tb="row" title="加一行">＋行</button>
        <button data-tb="col" title="加一列">＋列</button>
        <button data-tb="head" title="显示 / 隐藏列名">列名</button>
        <button data-tb="rowdel" title="删掉最后一行">−行</button>
        <button data-tb="coldel" title="删掉最后一列">−列</button>
        <button data-tb="del" class="x" title="删除表格">✕</button>
      </span>
    </div>
    <div class="nbt-body"><table><tbody></tbody></table></div>`;
  el.querySelector('.nbt-body').innerHTML = `<table>${tbInnerHTML(t)}</table>`;
  el.dataset.rev = String(t.rev);

  /* 选中 / 删除 / 增删行列 */
  el.addEventListener('pointerdown', e => { TB.sel = t.id; syncTbLayer(); }, true);
  el.querySelector('.nbt-btns').addEventListener('click', e => {
    const b = e.target.closest('[data-tb]');
    if (!b) return;
    e.stopPropagation();
    const k = b.dataset.tb;
    if (k === 'row') {
      t.rows++; t.cells.push(Array.from({ length: t.cols }, () => ''));
    } else if (k === 'col') {
      t.cols++;
      if (t.names.length < t.cols) t.names.push('');
      t.cells.forEach(r => r.push(''));
      el.style.width = tbW(t) + 'px';
    } else if (k === 'head') {
      t.head = !t.head;
    } else if (k === 'rowdel') {
      if (t.rows > 1) { t.rows--; t.cells.pop(); }
    } else if (k === 'coldel') {
      if (t.cols > 1) {
        t.cols--; t.names.length = t.cols;
        t.cells.forEach(r => r.length = t.cols);
        el.style.width = tbW(t) + 'px';
      }
    } else if (k === 'del') {
      TB.tables = TB.tables.filter(x => x.id !== t.id);
      if (TB.sel === t.id) TB.sel = null;
      el.remove();
      return;
    }
    t.rev++;
    rebuildTbInner(el, t);
    syncTbLayer();
  });
  /* 单元格输入：直接写回数据，不重绘（保持焦点） */
  el.addEventListener('input', e => {
    const inp = e.target.closest('.nbt-in');
    if (!inp) return;
    if (inp.dataset.hc != null) t.names[+inp.dataset.hc] = inp.value;
    else {
      const r = +inp.dataset.r, c = +inp.dataset.c;
      t.cells[r] = t.cells[r] || [];
      t.cells[r][c] = inp.value;
    }
  });
  /* 拖表头移动表格 */
  const hd = el.querySelector('.nbt-head');
  hd.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const svg = document.getElementById('phy-svg');
    const m = svg && svg.getScreenCTM();
    const k = m ? m.a : 1;
    const sx = e.clientX, sy = e.clientY, ox = t.x, oy = t.y;
    hd.setPointerCapture(e.pointerId);
    const mv = ev => {
      t.x = clamp(ox + (ev.clientX - sx) / k, 0, 700 - 40);
      t.y = clamp(oy + (ev.clientY - sy) / k, 0, 560 - 40);
      syncTbLayer();
    };
    const up = () => { hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); };
    hd.addEventListener('pointermove', mv);
    hd.addEventListener('pointerup', up);
  });
  return el;
}

function rebuildTbInner(el, t) {
  el.querySelector('.nbt-body').innerHTML = `<table>${tbInnerHTML(t)}</table>`;
  el.dataset.rev = String(t.rev);
}

/* 把表格层对齐到 SVG 当前视图（世界坐标 → 屏幕像素），表格字号不随缩放变化 */
function syncTbLayer() {
  const layer = document.getElementById('phy-tblayer');
  const svg = document.getElementById('phy-svg');
  const stage = document.getElementById('phy-stage');
  if (!layer || !svg || !stage) return;
  const m = svg.getScreenCTM();
  if (!m) return;
  const r = stage.getBoundingClientRect();
  layer.querySelectorAll('.nbt').forEach(el => {
    if (!TB.tables.some(t => String(t.id) === el.dataset.tid)) el.remove();
  });
  TB.tables.forEach(t => {
    let el = layer.querySelector(`.nbt[data-tid="${t.id}"]`);
    if (!el) { el = buildTbEl(t); layer.appendChild(el); }
    if (el.dataset.rev !== String(t.rev)) rebuildTbInner(el, t);
    el.style.left = (m.a * t.x + m.e - r.left).toFixed(1) + 'px';
    el.style.top = (m.d * t.y + m.f - r.top).toFixed(1) + 'px';
    el.classList.toggle('sel', TB.sel === t.id);
  });
}

function renderPhy() {
  const svg = $('#phy-svg');
  const grid = P.mode === 'sym'
    ? `<defs><pattern id="phyGrid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0 H0 V26" fill="none" stroke="rgba(255,255,255,.055)" stroke-width="1"/></pattern></defs><rect width="700" height="560" fill="url(#phyGrid)"/>`
    : '';
  let wires = '';
  const labPts = [];
  const hopHits = [];
  /* 先把所有导线的形状链算一遍：跨线跳弧要知道别的线怎么走 */
  const wChains = P.wires.map(w => wireAnchors(w));
  P.wires.forEach((w, i) => {
    const abw = wireAB(w);
    if (!abw) return;
    const p1 = abw.a, p2 = abw.b;
    const hops = wireHopList(i, wChains);
    hops.forEach(h => { if (!hopHits.some(q => q.key === h.key)) hopHits.push({ key: h.key, x: h.x, y: h.y }); });
    const d = wirePathRich(w, p1, p2, hops);
    /* 读数标签放在这条线的实际路径中点（拐弯多的线也不会飘到别处去叠字） */
    const chL = wireChain(w, p1, p2);
    let acc = 0, total = 0;
    for (let k = 0; k < chL.length - 1; k++) total += Math.hypot(chL[k + 1].x - chL[k].x, chL[k + 1].y - chL[k].y);
    let mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    if (total > 0.5) {
      for (let k = 0; k < chL.length - 1; k++) {
        const segL = Math.hypot(chL[k + 1].x - chL[k].x, chL[k + 1].y - chL[k].y);
        if (acc + segL >= total / 2) {
          const f = segL ? (total / 2 - acc) / segL : 0;
          mid = { x: chL[k].x + (chL[k + 1].x - chL[k].x) * f, y: chL[k].y + (chL[k + 1].y - chL[k].y) * f };
          break;
        }
        acc += segL;
      }
    }
    mid = { x: mid.x, y: mid.y - 6 };
    /* 两根线的读数标签挤在一起就错开，别叠成一团 */
    let guard = 0;
    while (guard++ < 6 && labPts.some(q => Math.abs(q.x - mid.x) < 38 && Math.abs(q.y - mid.y) < 13)) mid = { x: mid.x + 4, y: mid.y - 14 };
    labPts.push(mid);
    const br = P.res && P.res.branch[+String(w.a).split(':')[0]];
    const I = br ? Math.abs(br.I) : 0;
    const flowing = P.showCurrent && I > 0.0008;
    /* 分支接头画一个小实心圆（T 接点），一眼看出这里是从线上引出的 */
    const dot = k => {
      if (!isJKey(k)) return '';
      const q = wireEndPos(k, w);
      return q ? `<circle class="wire-jn" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="3.6"/>` : '';
    };
    wires += `<g class="wire-g${P.selWire === i ? ' sel' : ''}${w.lock ? ' lock' : ''}" data-wire="${i}">
      <path class="wire-hit" d="${d}"/>
      <path class="wire" d="${d}"/>
      ${flowing ? `<path class="wire-flow" d="${d}" style="animation-duration:${clamp(0.9 - Math.min(I, 1) * 0.6, 0.22, 0.9).toFixed(2)}s"/>` : ''}
      ${dot(w.a)}${dot(w.b)}
      <text class="wire-read" x="${mid.x}" y="${mid.y}" opacity=".62"></text>
    </g>`;
  });
  /* 交叉处放一个看不见的圆热区：点一下就换成「另一条线鼓包跨过」 */
  const hopLayer = hopHits.length
    ? `<g class="hop-layer">${hopHits.map(h => `<circle class="hop-hit" data-hop="${h.key}" cx="${h.x}" cy="${h.y}" r="8"/>`).join('')}</g>`
    : '';
  /* 选中导线时画折点手柄：每段中点一个「＋」（点击插入折点），每个折点一个可拖圆柄 */
  let whandles = '';
  if (P.selWire != null && P.wires[P.selWire]) {
    const w0 = P.wires[P.selWire];
    const ab0 = wireAB(w0);
    if (ab0) {
      const c0 = wireChain(w0, ab0.a, ab0.b);
      whandles = '<g class="wh-layer">';
      for (let k = 0; k < c0.length - 1; k++) {
        const s = c0[k], e2 = c0[k + 1];
        whandles += `<g class="wh add" data-wi="${P.selWire}" data-seg="${k}" transform="translate(${((s.x + e2.x) / 2).toFixed(1)},${((s.y + e2.y) / 2).toFixed(1)})"><circle r="6"/><path d="M-3,0 H3 M0,-3 V3"/></g>`;
      }
      wirePtsAbs(w0, ab0.a, ab0.b).forEach((q, k) => {
        /* 选中的折点画大一号并加 psel 高亮：属性卡里就能只改它自己的圆角 */
        whandles += `<g class="wh mv${P.selPt === k ? ' psel' : ''}" data-wi="${P.selWire}" data-pt="${k}" data-cr="${wireCornerAt(w0, k)}" transform="translate(${q.x.toFixed(1)},${q.y.toFixed(1)})"><circle r="${P.selPt === k ? 8 : 6}"/></g>`;
      });
      whandles += '</g>';
    }
  }
  svg.innerHTML = grid + `<g class="gbox-layer">${P.groups.slice().sort((a, b) => groupLevel(b) - groupLevel(a)).map(g => {
    const b = groupBounds(g);
    if (!b) return '';
    const pad = groupPad(g), kids = groupChildren(g).length, all = groupAllParts(g);
    const mine = groupDesc(g).map(x => x.id);
    const on = (P.sel && P.parts.some(p => p.id === P.sel && mine.indexOf(p.gid) >= 0)) || (P.selMulti || []).some(id => { const q = P.parts.find(x => x.id === id); return q && mine.indexOf(q.gid) >= 0; });
    /* 越外层的组框留白越大；若框顶到画布上沿，标题就改放到框内顶部，避免几条标题叠在一起 */
    const top = b.y - pad;
    const tx = Math.max(6, b.x - pad), ty = top >= 24 ? top - 6 : top + 14;
    return `<g class="gbox${on ? ' sel' : ''}" data-gbox="${g.id}" data-lv="${groupDepth(g)}">
      <rect x="${(b.x - pad).toFixed(1)}" y="${top.toFixed(1)}" width="${(b.w + pad * 2).toFixed(1)}" height="${(b.h + pad * 2).toFixed(1)}" rx="14"/>
      ${groupParts(g).map(p => {
        const d = PARTS[p.type];
        return `<rect class="gm" x="${(p.x - 5).toFixed(1)}" y="${(p.y - 5).toFixed(1)}" width="${(d.w + 10).toFixed(1)}" height="${(d.h + 10).toFixed(1)}" rx="12"/>`;
      }).join('')}
      <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}">${esc(g.name)} · ${all.length} 件${kids ? ' / ' + kids + ' 组' : ''}</text></g>`;
  }).join('')}</g><g>${wires}</g>${hopLayer}<g>${P.parts.map(drawPart).join('')}</g>` + whandles + ctlSVG(P.parts, CTL_SZ_CORE) + measSVG();
  /* 通断挡导通时出声（渲染层每帧同步，断开立即静音） */
  syncBeep(!!(P.res && P.res.ohm && P.res.ohm.mode === 'cont' && P.res.ohm.beep));
  Array.from(svg.querySelectorAll('.wire-g')).forEach(g => {
    const i = +g.dataset.wire, w = P.wires[i];
    if (!w || !P.res) return;
    const t = g.querySelector('.wire-read');
    const pid = +w.a.split(':')[0], tidx = +w.a.split(':')[1];
    let I = wireCurrentOf(w);
    if (I != null) {
      const pa = P.parts.find(x => x.id === pid);
      /* 双掷开关：只有公共端与当前接通的那一掷有电流，悬空掷为 0 */
      if (pa && pa.type === 'spdt') {
        const sel = pa.props.pos ? 2 : 0;
        if (tidx !== 1 && tidx !== sel) I = 0;
      }
      t.textContent = I > 0.0005 ? fmtI(I) + 'A' : '';
    } else t.textContent = '';
  });
  renderMeters();
  unmirrorText(svg);
  syncTbLayer();
}
/* ---------- 器材分组：同组元件一起拖动 / 旋转 / 镜像 / 复制（支持多级嵌套） ---------- */
const groupOf = p => (p && p.gid ? (P.groups.find(g => g.id === p.gid) || null) : null);
/* 直接挂在本组名下的元件（不含子组的元件） */
const groupParts = g => (g ? P.parts.filter(p => p.gid === g.id) : []);
/* 子组：parent 指向本组的组 */
const groupChildren = g => (g ? P.groups.filter(x => (x.parent || 0) === g.id) : []);
const groupParentOf = g => (g && g.parent ? (P.groups.find(x => x.id === g.parent) || null) : null);
/* 本组 + 全部子孙组（深度优先，防环） */
const groupDesc = g => {
  const out = [];
  const walk = x => { if (!x || out.some(y => y.id === x.id)) return; out.push(x); groupChildren(x).forEach(walk); };
  walk(g);
  return out;
};
/* 本组元件 + 所有子孙组的元件：整组旋转 / 镜像 / 复制 / 删除都按这个集合 */
const groupAllParts = g => (g ? P.parts.filter(p => groupDesc(g).some(x => x.id === p.gid)) : []);
/* 从最外层数的层级：顶层组 = 1，套一层 = 2 */
const groupDepth = g => { let d = 1, cur = g, guard = 0; while (cur && cur.parent && guard++ < 12) { cur = P.groups.find(x => x.id === cur.parent); d++; } return d; };
/* 向下还有几层：叶子组 = 1（决定组框留白，外层框自然包住内层框） */
const groupLevel = g => {
  const kids = groupChildren(g);
  if (!kids.length) return 1;
  return 1 + Math.max.apply(null, kids.map(groupLevel));
};
const groupPath = g => { const ns = []; let cur = g, guard = 0; while (cur && guard++ < 12) { ns.unshift(cur.name); cur = groupParentOf(cur); } return ns.join(' / '); };
const groupPad = g => 8 + (groupLevel(g) - 1) * 15;
function groupBounds(g) {
  const ps = groupAllParts(g);
  if (!ps.length) return null;
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  ps.forEach(p => {
    const d = PARTS[p.type];
    x1 = Math.min(x1, p.x - 2); y1 = Math.min(y1, p.y - 2);
    x2 = Math.max(x2, p.x + d.w + 2); y2 = Math.max(y2, p.y + d.h + 2);
  });
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
function groupNew() {
  const g = { id: P.gid++, name: '组' + (P.groups.length + 1), parent: 0 };
  P.groups.push(g);
  return g;
}
/* 成员不足的分组自动解散：自己的元件 + 子组 合计 < 2 才算空壳。
   被解散时成员退回未分组、子组升级到它的上一层（不连坐子组）。 */
function groupPrune() {
  let changed = true, guard = 0;
  while (changed && guard++ < 20) {
    changed = false;
    P.groups.slice().forEach(g => {
      const own = P.parts.filter(p => p.gid === g.id);
      const kids = P.groups.filter(x => (x.parent || 0) === g.id);
      if (own.length + kids.length >= 2) return;
      own.forEach(p => { p.gid = 0; });
      kids.forEach(k => { k.parent = g.parent || 0; });
      P.groups = P.groups.filter(x => x.id !== g.id);
      changed = true;
    });
  }
  /* 父组已不存在的悬空子组，升级为顶层组 */
  P.groups.forEach(g => { if (g.parent && !P.groups.some(x => x.id === g.parent)) g.parent = 0; });
  P.groups = P.groups.filter(g => P.parts.some(p => p.gid === g.id) || P.groups.some(x => (x.parent || 0) === g.id));
}
const groupJoin = (g, p) => { p.gid = g.id; };
/* 解散组：整棵子树都解掉（子孙组一起消失），元件本身全部保留 */
function groupDisband(g) {
  if (!g) return;
  const all = groupDesc(g);
  const ids = all.map(x => x.id);
  P.parts.forEach(p => { if (ids.indexOf(p.gid) >= 0) p.gid = 0; });
  P.groups = P.groups.filter(x => ids.indexOf(x.id) < 0);
}
function groupLeave(p) { p.gid = 0; groupPrune(); }
/* 整组并入另一组：src 的成员改挂到 dst 名下，src 组消失（合并成一层，不做嵌套）。返回并入的元件数。 */
function groupMerge(src, dst) {
  if (!src || !dst || src.id === dst.id) return 0;
  const ps = groupParts(src);
  ps.forEach(p => { p.gid = dst.id; });
  /* src 若有子组，子组跟着升级到 dst 下面，避免悬空 */
  P.groups.forEach(x => { if ((x.parent || 0) === src.id) x.parent = dst.id; });
  P.groups = P.groups.filter(x => x.id !== src.id);
  return ps.length;
}
/* 把 src 整组套进 dst（真正的多级嵌套，src 变成 dst 的子组）。
   返回并入的元件数；dst 在 src 子树里（会成环）时返回 -1。 */
function groupNest(src, dst) {
  if (!src || !dst || src.id === dst.id) return 0;
  if (groupDesc(src).some(x => x.id === dst.id)) return -1;
  if ((src.parent || 0) === dst.id) return 0;
  src.parent = dst.id;
  return groupAllParts(src).length;
}
/* 把组从父组里提出来，变成顶层组 */
function groupUnnest(g) {
  if (!g || !g.parent) return false;
  g.parent = 0;
  groupPrune();
  return true;
}
/* 整组绕包围盒中心转 90°：每个成员中心跟着转，自身也转 90°（含子组元件） */
function groupRotate(g) {
  const b = groupBounds(g);
  if (!b) return;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  groupAllParts(g).forEach(p => {
    const d = PARTS[p.type];
    const px = p.x + d.w / 2, py = p.y + d.h / 2;
    const rx = cx + (py - cy), ry = cy - (px - cx);
    p.x = Math.round(rx - d.w / 2);
    p.y = Math.round(ry - d.h / 2);
    p.rot = (partRot(p) + 90) % 360;
  });
}
/* 整组左右镜像：成员中心绕组的竖直中线翻过去，成员自身也翻转 */
function groupMirror(g) {
  const b = groupBounds(g);
  if (!b) return;
  const cx = b.x + b.w / 2;
  groupAllParts(g).forEach(p => {
    const d = PARTS[p.type];
    const px = p.x + d.w / 2;
    p.x = Math.round(cx - (px - cx) - d.w / 2);
    p.mirror = p.mirror ? 0 : 1;
  });
}
/* 整组缩放：成员各自绕自身中心缩放，间距不变（避免互相挤压） */
function groupScale(g, delta) {
  groupAllParts(g).forEach(p => {
    p.scale = +clamp(partScale(p) + delta, 0.6, 1.8).toFixed(2);
  });
}
/* 组重命名：去空白、限长 10 字，重名时自动加序号 */
function groupRename(g, name) {
  if (!g) return null;
  const nm = String(name == null ? '' : name).trim().slice(0, 10);
  g.name = nm || g.name;
  return g.name;
}
/* 把一组器材（任意来源，可跨多个已有组）合成一个新组：成员先从旧组退出 */
function groupFromParts(list) {
  const ps = (list || []).filter(Boolean);
  if (ps.length < 2) return null;
  const g = groupNew();
  ps.forEach(p => {
    /* 原组还剩 ≥2 人时保留，否则由 groupPrune 收拾 */
    p.gid = g.id;
  });
  groupPrune();
  return P.groups.find(x => x.id === g.id) || g;
}

/* ---------- 多选（框选）与批量操作 ---------- */
/* 器材包围盒（含缩放，按未旋转的尺寸近似，够框选用） */
function partBox(p) {
  const d = PARTS[p.type];
  const s = partScale(p);
  const w = d.w * s, h = d.h * s;
  const cx = p.x + d.w / 2, cy = p.y + d.h / 2;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}
/* 框选：返回所有与框相交的器材（框坐标已在世界坐标系） */
function partsInBox(x1, y1, x2, y2) {
  const a = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
  return P.parts.filter(p => {
    const b = partBox(p);
    return !(b.x > a.x + a.w || b.x + b.w < a.x || b.y > a.y + a.h || b.y + b.h < a.y);
  });
}
function selList() {
  const ids = P.selMulti || [];
  return P.parts.filter(p => ids.includes(p.id));
}
function selBox(list) {
  const ps = (list && list.length ? list : selList()).filter(Boolean);
  if (!ps.length) return null;
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  ps.forEach(p => {
    const b = partBox(p);
    x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y);
    x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h);
  });
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
/* 批量绕包围盒中心旋转 90° */
function selRotate(list) {
  const ps = list && list.length ? list : selList();
  const b = selBox(ps);
  if (!b) return 0;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  ps.forEach(p => {
    const d = PARTS[p.type];
    const px = p.x + d.w / 2, py = p.y + d.h / 2;
    const rx = cx + (py - cy), ry = cy - (px - cx);
    p.x = Math.round(rx - d.w / 2);
    p.y = Math.round(ry - d.h / 2);
    p.rot = (partRot(p) + 90) % 360;
  });
  return ps.length;
}
/* 批量绕包围盒竖直中线左右镜像 */
function selMirror(list) {
  const ps = list && list.length ? list : selList();
  const b = selBox(ps);
  if (!b) return 0;
  const cx = b.x + b.w / 2;
  ps.forEach(p => {
    const d = PARTS[p.type];
    const px = p.x + d.w / 2;
    p.x = Math.round(cx - (px - cx) - d.w / 2);
    p.mirror = p.mirror ? 0 : 1;
  });
  return ps.length;
}
/* 批量删除：同时清掉两端都落在被删器材上的导线 */
function selDelete(list) {
  const ids = (list && list.length ? list : selList()).map(p => p.id);
  if (!ids.length) return 0;
  const before = P.parts.length;
  P.parts = P.parts.filter(p => !ids.includes(p.id));
  const deadW = [];
  P.wires.forEach((w, i) => {
    const a = +String(w.a).split(':')[0], b = +String(w.b).split(':')[0];
    if (ids.includes(a) || ids.includes(b)) deadW.push(i);
  });
  deadW.sort((x, y) => y - x).forEach(i => wireDrop(i));
  if (ids.includes(P.sel)) P.sel = null;
  P.selMulti = (P.selMulti || []).filter(id => !ids.includes(id));
  groupPrune();
  return before - P.parts.length;
}

/* =====================================================================
   测量工具：测距（两点）/ 测角（三点，顶点在中间那点）
   坐标是画布单位（像素），不是真实器材尺寸——NB 的 3D 器材有实际尺寸，
   这里的器材是示意图形，所以读数如实标注为"画布单位"。
   取点会自动吸附到最近接线柱（16 px 内），否则吸附 10 px 网格。
   ===================================================================== */
function measSnap(x, y) {
  let best = null, bd = 16 * 16;
  P.parts.forEach(p => {
    PARTS[p.type].terms.forEach((t, i) => {
      const q = termPos(p, i);
      const d = (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y);
      if (d < bd) { bd = d; best = { x: q.x, y: q.y, snap: 'term' }; }
    });
  });
  if (best) return best;
  return { x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10, snap: 'grid' };
}
function measNeed() { return MEAS.mode === 'angle' ? 3 : 2; }
/* 落一个测量点，点够数就生成一条测量记录，返回 {need, done} */
function measPush(pt) {
  if (!MEAS.mode) return { need: 0, done: false };
  MEAS.pending.push(pt);
  if (MEAS.pending.length < measNeed()) return { need: measNeed() - MEAS.pending.length, done: false };
  const pts = MEAS.pending.slice();
  MEAS.pending = [];
  MEAS.items.push({ id: MEAS.next++, kind: MEAS.mode, pts });
  return { need: 0, done: true, item: MEAS.items[MEAS.items.length - 1] };
}
function measValue(m) {
  if (m.kind === 'dist') {
    const [a, b] = m.pts;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return { text: `${d.toFixed(1)} 单位`, main: d };
  }
  const [a, b, c] = m.pts;   /* b 是顶点 */
  const v1 = { x: a.x - b.x, y: a.y - b.y }, v2 = { x: c.x - b.x, y: c.y - b.y };
  const l1 = Math.hypot(v1.x, v1.y) || 1, l2 = Math.hypot(v2.x, v2.y) || 1;
  let cos = (v1.x * v2.x + v1.y * v2.y) / (l1 * l2);
  cos = Math.max(-1, Math.min(1, cos));
  const deg = Math.acos(cos) * 180 / Math.PI;
  return { text: `${deg.toFixed(1)}°`, main: deg, l1, l2 };
}
function measSVG() {
  if (!MEAS.items.length && !MEAS.pending.length) return '';
  let s = '<g class="meas-layer">';
  MEAS.items.forEach((m, i) => {
    const v = measValue(m);
    if (m.kind === 'dist') {
      const [a, b] = m.pts;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      s += `<g class="meas-g" data-meas="${i}">
        <line class="meas-line" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>
        <circle class="meas-dot" cx="${a.x}" cy="${a.y}" r="3.4"/><circle class="meas-dot" cx="${b.x}" cy="${b.y}" r="3.4"/>
        <text class="meas-lab" x="${mx}" y="${my - 11}" text-anchor="middle">${v.text}</text>
        <g class="meas-del" data-mdel="${i}" transform="translate(${mx},${my + 12})">
          <circle r="6.5"/><text y="3.2" text-anchor="middle">×</text></g>
      </g>`;
    } else {
      const [a, b, c] = m.pts;
      const R = Math.min(34, Math.min(v.l1, v.l2) * 0.42);
      const a1 = Math.atan2(a.y - b.y, a.x - b.x), a2 = Math.atan2(c.y - b.y, c.x - b.x);
      const p1 = { x: b.x + Math.cos(a1) * R, y: b.y + Math.sin(a1) * R };
      const p2 = { x: b.x + Math.cos(a2) * R, y: b.y + Math.sin(a2) * R };
      const large = Math.abs(((a2 - a1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > Math.PI / 2 ? 1 : 0;
      const mid = a1 + ((a2 - a1 + Math.PI * 3) % (Math.PI * 2) - Math.PI) / 2;
      s += `<g class="meas-g" data-meas="${i}">
        <line class="meas-line dim" x1="${b.x}" y1="${b.y}" x2="${a.x}" y2="${a.y}"/>
        <line class="meas-line dim" x1="${b.x}" y1="${b.y}" x2="${c.x}" y2="${c.y}"/>
        <path class="meas-arc" d="M${p1.x.toFixed(1)},${p1.y.toFixed(1)} A${R.toFixed(1)},${R.toFixed(1)} 0 ${large} 1 ${p2.x.toFixed(1)},${p2.y.toFixed(1)}"/>
        <circle class="meas-dot" cx="${b.x}" cy="${b.y}" r="3.6"/>
        <text class="meas-lab" x="${(b.x + Math.cos(mid) * (R + 20)).toFixed(1)}" y="${(b.y + Math.sin(mid) * (R + 20) + 4).toFixed(1)}" text-anchor="middle">${v.text}</text>
        <g class="meas-del" data-mdel="${i}" transform="translate(${b.x},${b.y - R - 16})">
          <circle r="6.5"/><text y="3.2" text-anchor="middle">×</text></g>
      </g>`;
    }
  });
  MEAS.pending.forEach((pt, i) => {
    s += `<g class="meas-pend"><circle class="meas-dot pend" cx="${pt.x}" cy="${pt.y}" r="4"/>
      <text class="meas-lab" x="${pt.x + 8}" y="${pt.y - 8}">P${i + 1}</text></g>`;
  });
  return s + '</g>';
}
function measClear() { MEAS.items = []; MEAS.pending = []; MEAS.mode = null; }
function measSetMode(m) { MEAS.mode = m; MEAS.pending = []; }

function renderMeters() {
  const box = $('#phy-meters');
  const r = P.res || { branch: {} };
  const meters = P.parts.filter(p => p.type === 'ammeter' || p.type === 'voltmeter');
  const bulb = P.parts.find(p => isBulbType(p.type));
  let st = { cls: 'ok', txt: '电路正常工作' };
  if (r.short) st = { cls: 'err', txt: '短路！电源两端被导线直接连通' };
  else if (!P.parts.some(isSrc)) st = { cls: 'warn', txt: '电路中还没有电源' };
  else if (P.parts.length && !r.active) st = { cls: 'warn', txt: '电路未形成通路，请检查开关与连线' };
  else if (r.active) st = { cls: 'ok', txt: '电路已接通，正在工作' };
  if (!r.short && r.ok && r.bulb > 1.2) st = { cls: 'warn', txt: '灯泡两端电压超过额定值 2.5V，实际使用时灯丝会被烧坏' };

  let html = `<div class="status-bar ${st.cls}"><span class="d"></span>${st.txt}</div><div class="readout">`;
  const bat = P.parts.find(isSrc);
  html += `<div class="meter"><div class="lb">${bat && bat.type === 'acsource' ? '交流有效值 U~' : '电动势 E'}</div><div class="vl">${(bat ? srcE(bat) : 0).toFixed(1)}<small>V</small></div></div>`;
  html += `<div class="meter ${r.battI > 2 || r.short ? 'alert' : ''}"><div class="lb">电源输出电流</div>
    <div class="vl">${r.short ? '<span style="font-size:13px">短路</span>' : fmtI(r.battI || 0) + '<small>A</small>'}</div></div>`;
  if (bat) {
    const rint = bat.props.r || 0;
    const Uterm = r.short ? 0 : (r.battU || srcE(bat));
    html += `<div class="meter ${rint > 0 && Math.abs(srcE(bat) - Uterm) > 0.05 ? 'ok' : ''}">
      <div class="lb">路端电压 U = E − Ir</div><div class="vl">${Uterm.toFixed(2)}<small>V</small>
      <span style="font-size:12px;color:#8b9cae;font-family:inherit;font-weight:600;margin-left:6px">r=${rint.toFixed(1)}Ω</span></div></div>`;
  }
  meters.forEach(p => {
    const br = r.branch[p.id] || { I: 0, U: 0 };
    const isA = p.type === 'ammeter';
    const v = isA ? Math.abs(br.I) : br.U;
    const over = v > p.props.range;
    html += `<div class="meter ${over ? 'alert' : ''}"><div class="lb">${PARTS[p.type].name}（${p.props.range}${isA ? 'A' : 'V'}）</div>
      <div class="vl">${over ? '超量程' : (isA ? fmtI(v) : v.toFixed(2))}<small>${isA ? 'A' : 'V'}</small></div></div>`;
  });
  if (bulb) {
    const b = clamp(r.bulb || 0, 0, 1.35);
    const br = r.branch[bulb.id] || { U: 0, P: 0 };
    html += `<div class="meter ${b > 1.2 ? 'alert' : (b > 0.15 ? 'ok' : '')}" style="grid-column:span 2">
      <div class="lb">小灯泡亮度</div><div class="vl">${Math.round(b * 100)}<small>%</small>
      <span style="font-size:12px;color:#8b9cae;font-family:inherit;font-weight:600;margin-left:6px">U=${br.U.toFixed(2)}V · P=${br.P.toFixed(2)}W</span></div></div>`;
  }
  html += `</div>`;
  if (!meters.length && P.parts.length && !r.short) {
    html += `<div class="hint-box">在元件库里取用<b>电流表</b>或<b>电压表</b>接入电路，即可看到读数。</div>`;
  }
  box.innerHTML = html;
}

/* 视图变换：zoom + 平移中心（画布坐标 700×560） */
function setPhyView(z, cx, cy) {
  const W = 700, H = 560;
  const nz = Math.min(3, Math.max(0.6, z));
  const w = W / nz, h = H / nz;
  phyZoom = nz;
  phyPan.x = Math.min(W - w / 2, Math.max(w / 2, cx));
  phyPan.y = Math.min(H - h / 2, Math.max(h / 2, cy));
  $('#phy-svg').setAttribute('viewBox',
    `${(phyPan.x - w / 2).toFixed(2)} ${(phyPan.y - h / 2).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
  $('#phy-zoom').textContent = Math.round(nz * 100) + '%';
  syncTbLayer();
}
function setPhyZoom(z) { setPhyView(z, 350, 280); }
export { P, DT, key } from './state.js';
export { PARTS, isBulbType, bulbR, ohmMeasure, termPos, partRot, partScale, partTf, partSize, solveCircuit, BULB_C_F, BULB_K_F, wireDrop } from './model.js';
export { wireChain, wireAB, wireBranchAt, wirePtsAbs, wireInsertPoint, wireMovePoint, wireSnapPoint, wireDelPoint, wireClearPoints, wireAutoRoute, wireAutoRouteAll, wireLock, wireCornerAt, wireSetCornerAt, wireHopList, wireHopKey, wireHopSpotKey, wireHopOwner, wireHopToggle, wireHopPairs, wireCrossList, wireHopR, wireHopSide, wirePathRich, wirePathHops, wirePathMix, wireSameNet, wireSegX, wireAnchors, wireLenOf, wireCurrentOf } from './wire.js';
export {
  phyPan, phyZoom, MEAS, TB, renderPhy, setPhyView, setPhyZoom,
  measSnap, measPush, measClear, measSetMode, measValue,
  groupOf, groupParts, groupAllParts, groupChildren, groupParentOf, groupDesc, groupDepth, groupLevel, groupPath,
  groupNew, groupPrune, groupJoin, groupDisband, groupLeave, groupRotate, groupMirror, groupScale, groupRename,
  groupMerge, groupNest, groupUnnest, groupFromParts, partsInBox,
  selList, selBox, selRotate, selMirror, selDelete, addTable, syncTbLayer
};
export { isJKey, jMake, jParse, wireEndPos };
