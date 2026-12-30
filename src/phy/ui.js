/* phy/ui.js — 物理台的界面装配（v5.120 拆分：预设 presets / 属性卡 insp / 数据表 table）
   本文件保留：舞台与画布交互绑定、控制台面板、键盘快捷键、视口缩放、能量链、buildPhyUI，
   并把对外 API 原样再导出。 */
/* phy/ui.js — 物理元件库、属性卡、数据表与导出 */
import { svgPt } from '../core/svg.js';
import { $, $$, CLOCK, clamp, fmtI, toast } from '../core/util.js';
import { DT, MEAS, P, PARTS, TB, addTable, groupAllParts, groupChildren, groupDepth, groupDesc, groupDisband, groupFromParts, groupJoin, groupLeave, groupMerge, groupMirror, groupNest, groupNew, groupOf, groupParentOf, groupParts, groupPath, groupPrune, groupRename, groupRotate, groupScale, groupUnnest, isJKey, jMake, jParse, key, measPush, measSetMode, measSnap, measValue, partRot, partScale, partTf, partsInBox, phyPan, phyZoom, renderPhy, selBox, selDelete, selList, selMirror, selRotate, setPhyView, setPhyZoom, solveCircuit, syncTbLayer, wireAutoRoute, wireAutoRouteAll, wireBranchAt, wireClearPoints, wireCornerAt, wireCurrentOf, wireDelPoint, wireDrop, wireHopList, wireHopPairs, wireHopR, wireHopSide, wireHopToggle, wireInsertPoint, wireLenOf, wireLock, wireMovePoint, wirePathRich, wireSetCornerAt, wireSnapPoint } from './core.js';
import { EN, energyOf, energyReset, energyStep, fmtE } from './energy.js';
/* 控件层器材尺寸（按 PARTS） */
import { CTL, CTL_TOOLS, ctlClearAll, ctlIsPinned, ctlPathEnd, ctlPathMove, ctlPathStart, ctlSetTool, ctlStep, ctlSummary, ctlToggle, ctlUndoPath, segHit } from './ctl.js';
import { CTL_SZ_UI, PHY_ICONS, PHY_TOOLS, addPart, clonePartObj, duplicateAll, duplicateGroup, duplicatePart, getJackHint, needEnergy, preset, setStatus2 } from './presets.js';
import { ROUTE_NAMES, drawMarq, hopRow, renderMultiInspector, renderPhyInspector, renderWireInspector } from './insp.js';
import { dtChart, dtExport, dtRecord, dtRender, fitCurve, fitEMF, fitLine, fitR, phyExportPng } from './table.js';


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
  /* 器材库开关统一在 src/ui/libcollapse.js 里绑定 */
  $('#phy-mhead').addEventListener('click', () => $('#phy-meterswrap').classList.toggle('collapsed'));
}


export { addPart, duplicatePart, duplicateGroup, duplicateAll, bindPhyStage, buildPhyUI, dtExport, dtRecord, dtRender, fitCurve, fitEMF, fitR, preset, renderPhyInspector, setStatus2 };