/* chem/interact.js — 化学画布交互（拖动/倾倒/连线）与 UI 装配 */
import { SP } from './data.js';
import { C, addItem, addReagent, react } from './engine.js';
import { LAMP, RIG, VESSELS, geomOf, nameOf } from './geom.js';
import { CATS, chemCat, refreshPickUI, renderChemLib } from './library.js';
import { logIt, portOf, renderChem, renderInspector, renderLog, setChemZoom, setStatus } from './view.js';
import { askMass } from './weigh.js';
import { clamp, num, toast } from '../core/util.js';
import { $ } from '../core/util.js';

/* ===================== 化学：交互 ===================== */
/* 屏幕坐标 → 画布坐标。用 getScreenCTM 反算，才能正确处理 viewBox 缩放
   和 preserveAspectRatio 留白（旧写法只按包围盒比例换算，宽高比不匹配时
   会整体偏移几十个像素，点接线柱就点不准） */
function svgPt(svg, e) {
  const m = svg.getScreenCTM && svg.getScreenCTM();
  if (m && m.a && m.d) {
    const inv = m.inverse();
    const x = e.clientX, y = e.clientY;
    return {
      x: inv.a * x + inv.c * y + inv.e,
      y: inv.b * x + inv.d * y + inv.f
    };
  }
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  return {
    x: vb.x + (e.clientX - r.left) / r.width * vb.width,
    y: vb.y + (e.clientY - r.top) / r.height * vb.height
  };
}

function onVesselClick(v) {
  const isVessel = !!VESSELS[v.kind];

  /* 导管连线模式：点容器即把导管这一端接到它身上 */
  if (C.linkEnd && C.linkHose) {
    const h = C.items.find(x => x.id === C.linkHose);
    if (!isVessel) { toast('导管的另一端只能接在容器或集气瓶上'); return; }
    if (h) {
      if (h.a === v.id || h.b === v.id) { toast('导管两端不能接在同一个容器上'); return; }
      h[C.linkEnd] = v.id;
      h.flow = 0;
      logIt('', `<b>导管</b>的一端已连接<b>${nameOf(v.kind)}</b> #${v.id}`);
    }
    C.linkEnd = null; C.linkHose = null;
    C.sel = h ? h.id : v.id;
    renderChem(); renderInspector();
    setStatus('导管已连接。若两端都接好，产气容器生成的气体会经导管进入另一容器');
    return;
  }

  if (C.pour !== null && C.pour !== v.id) {
    const from = C.items.find(x => x.id === C.pour);
    C.pour = null;
    refreshPickUI();
    if (from && from.kind !== 'lamp' && isVessel && from.kind !== undefined) { pourInto(from, v); return; }
  }
  if (C.pick) {
    if (!isVessel) { toast(`${nameOf(v.kind)}不能加入药品`); return; }
    addReagent(v, C.pick, C.pickMass);
    C.pickMass = null;
    const keep = SP[C.pick] && (SP[C.pick].s || SP[C.pick].gas || SP[C.pick].ind);
    if (!keep) C.pick = null;
    refreshPickUI(); renderInspector();
    return;
  }
  C.sel = v.id;
  renderChem(); renderInspector();
}

function pourInto(from, to) {
  if (from.vol < 0.5) { toast('源容器里没有液体'); return; }
  const cap = VESSELS[to.kind].cap;
  const move = Math.min(from.vol, cap - to.vol);
  if (move <= 0) { toast('目标容器装不下了'); return; }
  const k = move / from.vol;
  const fname = VESSELS[from.kind].name, tname = VESSELS[to.kind].name;
  Object.keys(from.solutes).forEach(id => {
    const m = from.solutes[id] * k;
    from.solutes[id] -= m;
    to.solutes[id] = (to.solutes[id] || 0) + m;
  });
  Object.keys(from.precip).forEach(id => {
    const m = from.precip[id] * k;
    from.precip[id] -= m;
    to.precip[id] = (to.precip[id] || 0) + m;
  });
  from.vol -= move;
  to.vol += move;
  Object.keys(from.solutes).forEach(id => { if (from.solutes[id] < 0.02) delete from.solutes[id]; });
  Object.keys(from.precip).forEach(id => { if (from.precip[id] < 0.02) delete from.precip[id]; });
  logIt('', `把<b>${fname}</b>中的 ${num(move, 0)} mL 液体沿容器壁倒入<b>${tname}</b>`);
  react(to); react(from);
  C.sel = to.id;
  renderChem(); renderInspector();
  setStatus(`已倒入 ${num(move, 0)} mL 到${tname}`);
}

function bindChemStage() {
  const svg = $('#chem-svg');
  let drag = null, moved = false;

  svg.addEventListener('pointerdown', e => {
    const g = e.target.closest('.item-g');
    if (!g) { C.sel = null; renderChem(); renderInspector(); return; }
    const v = C.items.find(x => x.id === +g.dataset.id);
    if (!v) return;
    if (v.kind === 'hose' && v.a && v.b) { C.sel = v.id; renderChem(); renderInspector(); return; }
    moved = false;
    const pt = svgPt(svg, e);
    drag = { v, mx: pt.x, my: pt.y, ox: v.x, oy: v.y };
    try { svg.setPointerCapture(e.pointerId); } catch (err) { }
    g.classList.add('dragging');
  });

  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const pt = svgPt(svg, e);
    const G = geomOf(drag.v);
    const dx = pt.x - drag.mx, dy = pt.y - drag.my;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
    drag.v.x = clamp(drag.ox + dx, 14, 606 - G.w);
    drag.v.y = clamp(drag.oy + dy, 6, drag.v.kind === "lamp" ? 486 - LAMP.h : 464 - G.h);
    const g = svg.querySelector(`.item-g[data-id="${drag.v.id}"]`);
    if (g) g.setAttribute('transform', `translate(${drag.v.x},${drag.v.y}) rotate(${drag.v.rot || 0},${G.w / 2},${G.baseY || 60})`);
  });

  svg.addEventListener('pointerup', e => {
    if (!drag) return;
    const v = drag.v, wasMoved = moved;
    drag = null;
    try { svg.releasePointerCapture(e.pointerId); } catch (err) { }
    if (wasMoved) {
      /* 橡皮塞靠近容器口自动塞上，拖远即取下 */
      if (v.kind === 'stopper') {
        let best = null, bd = 1e9;
        C.items.forEach(o => {
          if (!VESSELS[o.kind]) return;
          const p = portOf(o);
          const d = Math.hypot(p.x - (v.x + RIG.stopper.w / 2), p.y - (v.y + 6));
          if (d < bd) { bd = d; best = o; }
        });
        if (best && bd < 40 && v.host !== best.id) { v.host = best.id; logIt('', `把<b>橡皮塞</b>塞在<b>${nameOf(best.kind)}</b>口上`); }
        else if ((!best || bd >= 40) && v.host) { v.host = null; }
      }
      renderChem();
      return;
    }
    onVesselClick(v);
  });
  svg.addEventListener('pointercancel', () => { drag = null; });
}

function buildChemUI() {
  $('#chem-cats').innerHTML = CATS.map(c => `<button class="lib-cat" data-cat="${c.id}">${c.name}</button>`).join('');
  renderChemLib();

  $('#chem-cats').addEventListener('click', e => {
    const b = e.target.closest('.lib-cat');
    if (!b) return;
    chemCat = b.dataset.cat;
    renderChemLib();
  });
  $('#chem-search').addEventListener('input', e => { chemQ = e.target.value; renderChemLib(); });
  $('#chem-tools').addEventListener('click', e => {
    const t = e.target.closest('.tool');
    if (t) addItem(t.dataset.kind);
  });
  $('#chem-reagents').addEventListener('click', e => {
    const r = e.target.closest('.reagent');
    if (!r) return;
    const id = r.dataset.sp;
    if (C.pick === id) { C.pick = null; C.pickMass = null; refreshPickUI(); renderChemLib(); return; }
    if (SP[id] && SP[id].s) {
      /* 固体：先用托盘天平称取质量，再点容器加入 */
      askMass(id, (m) => {
        C.pick = id; C.pickMass = m; C.pour = null;
        refreshPickUI(); renderChemLib();
        setStatus(`已称取 <b>${num(m, 1)} g</b> ${SP[id].n}，点击台面上的容器加入`);
      });
      return;
    }
    C.pick = id; C.pickMass = null; C.pour = null;
    refreshPickUI(); renderChemLib();
    setStatus(`已取用 ${SP[id].n}，点击台面上的容器加入`);
  });
  $('#chem-clear').addEventListener('click', () => {
    if (!C.items.length) return;
    C.items = []; C.sel = null; C.pick = null; C.pour = null; C.log = []; C.series = []; C.t0 = Date.now();
    renderChem(); renderInspector(); renderLog(); refreshPickUI();
    setStatus('实验台已清空'); toast('实验台已清空');
  });
  $('#chem-reset').addEventListener('click', () => {
    C.items = []; C.sel = null; C.pick = null; C.pour = null; C.log = []; C.series = []; C.t0 = Date.now();
    addItem('beaker'); addItem('lamp');
    C.sel = null; renderChem(); renderInspector(); renderLog(); refreshPickUI();
    setStatus('已重置为初始场景'); toast('已重置为初始场景');
  });
  $('#chem-present').addEventListener('click', () => {
    document.body.classList.toggle('present');
    toast(document.body.classList.contains('present') ? '已进入演示模式，按 Esc 退出' : '已退出演示模式');
  });
  $('#chem-help').addEventListener('click', () => {
    toast('拖动器材摆到台面 · 选试剂后点容器 · 酒精灯拖到容器下方加热 · Esc 取消');
  });
  $('#chem-libtoggle').addEventListener('click', () => {
    const lib = $('#chem-lib');
    const hid = lib.style.display === 'none';
    lib.style.display = hid ? '' : 'none';
  });
  $('#chem-zoom').addEventListener('click', () => $('#chem-zoom-menu').classList.toggle('on'));
  $('#chem-zoom-menu').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    setChemZoom(+b.dataset.z);
    $('#chem-zoom-menu').classList.remove('on');
  });
  $('#chem-loghead').addEventListener('click', () => $('#chem-logwrap').classList.toggle('collapsed'));
}


export { bindChemStage, buildChemUI, onVesselClick, pourInto, svgPt };
