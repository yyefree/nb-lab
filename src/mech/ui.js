/* mech/ui.js — 力学实验台的界面装配：模型切换、参数滑杆、操作按钮、读数卡、数据记录表 */
import { $, toast } from '../core/util.js';
import { M, MECH, mechAct, mechCSV, mechCalc, mechClearRows, mechParam, mechReadout, mechSet, mechSVG, mechSetRenderer } from './core.js';

let CUR = 'hook';

export function mechRender() {
  const svg = $('#mech-svg');
  if (svg) svg.innerHTML = mechSVG();
  mechRenderReads();
  mechRenderOps();
  mechRenderParams();
  mechRenderTable();
  mechStatus();
}
export function mechStatus(txt) {
  const el = $('#mech-status');
  if (!el) return;
  if (txt) { el.innerHTML = txt; return; }
  const c = mechCalc();
  const n = (MECH[M.model] || {}).name || '';
  let extra = '';
  if (M.model === 'lever') extra = c.bal && M.act.place ? ' · 平衡' : (M.act.place ? ' · 不平衡' : '');
  if (M.model === 'friction') extra = M.act.pull ? (c.F >= c.f ? ' · 匀速' : ' · 静止') : '';
  if (M.model === 'buoy' && M.act.hang) extra = ' · 示数 ' + c.shown + ' N';
  if (M.model === 'incline' && M.act.pull) extra = c.pullable ? ' · η = ' + c.eta + '%' : ' · 拉不动（F < mg·h/L）';
  if (M.model === 'pressure' && M.act.press) extra = ' · p = ' + c.kPa + ' kPa';
  if (M.model === 'liquid' && M.act.lower) extra = ' · p = ' + c.kPa + ' kPa';
  if (M.model === 'work' && M.act.lift) extra = ' · W = ' + c.W + ' J · P = ' + c.P + ' W';
  if (M.model === 'energy' && M.act.release) extra = ' · v = ' + c.v + ' m/s';
  if (M.model === 'connect' && M.act.settle) extra = ' · 液面相平';
  el.innerHTML = '<b>' + n + '</b>' + extra + '　参数在右侧调整，点「操作」推进实验';
}
function mechRenderReads() {
  const box = $('#mech-reads');
  if (!box) return;
  box.innerHTML = mechReadout().map(r =>
    '<div class="mch-read' + (r.hi ? ' hi' : '') + '"><span>' + r.label + '</span><b>' + r.v + (r.u ? ' <i>' + r.u + '</i>' : '') + '</b></div>').join('');
}
function mechRenderParams() {
  const box = $('#mech-params');
  if (!box) return;
  const spec = MECH[M.model];
  box.innerHTML = spec.params.map(o =>
    '<div class="mch-p"><label>' + o.label + '<b id="mch-v-' + o.k + '">' + M.p[o.k] + (o.unit ? ' ' + o.unit : '') + '</b></label>' +
    '<input type="range" data-mk="' + o.k + '" min="' + o.min + '" max="' + o.max + '" step="' + o.step + '" value="' + M.p[o.k] + '"></div>').join('');
  Array.prototype.forEach.call(box.querySelectorAll('input[data-mk]'), el => {
    el.addEventListener('input', () => {
      const k = el.dataset.mk, spec2 = spec.params.find(x => x.k === k);
      mechParam(k, el.value);
      const lab = $('#mch-v-' + k);
      if (lab) lab.textContent = M.p[k] + (spec2.unit ? ' ' + spec2.unit : '');
    });
  });
}
function mechRenderOps() {
  const box = $('#mech-ops');
  if (!box) return;
  const spec = MECH[M.model];
  box.innerHTML = spec.ops.map(o => {
    const done = !o.rec && M.act[o.id];
    return '<button class="btn block mch-op' + (done ? ' done' : '') + '" data-mop="' + o.id + '">' +
      (done ? '✓ ' : '') + o.label + '</button>';
  }).join('');
  Array.prototype.forEach.call(box.querySelectorAll('[data-mop]'), el => {
    el.addEventListener('click', () => {
      const id = el.dataset.mop;
      const r = mechAct(id);
      if (id === 'rec' && r) toast('已记录：' + (r.name || '') + ' 一组数据');
      else if (id === 'judge') {
        const c = mechCalc();
        toast(c.bal ? '杠杆平衡：F₁L₁ = F₂L₂' : '不平衡：' + (c.t1 > c.t2 ? '左边下沉' : '右边下沉'));
      } else if (id === 'pull') {
        const c = mechCalc();
        toast(c.F >= c.f ? '匀速运动，测力计示数 = 摩擦力 ' + c.f + ' N' : '没拉动：拉力小于最大静摩擦');
      } else if (id === 'in') toast('物体浸入液体，测力计示数变小');
      else if (id === 'deep') toast('完全浸没：浮力达到最大，示数不再变小');
      mechRender();
    });
  });
}
function mechRenderTable() {
  const body = $('#mch-dt-body');
  if (!body) return;
  if (!M.rows.length) {
    body.innerHTML = '<div class="dt-empty">还没有数据。做完操作后点「记录」。</div>';
    return;
  }
  body.innerHTML = '<table class="dt-t"><thead><tr><th>#</th><th>实验</th><th>读数</th></tr></thead><tbody>' +
    M.rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + r.name + '</td><td>' + rowText(r) + '</td></tr>').join('') +
    '</tbody></table>';
}
function rowText(r) {
  if (r.model === 'hook') return 'G=' + r.G + 'N · x=' + r.x + 'cm · 示数 ' + r.F + 'N';
  if (r.model === 'lever') return r.n1 + '个×' + r.l1 + ' vs ' + r.n2 + '个×' + r.l2 + ' · ' + (r.bal ? '平衡' : '不平衡');
  if (r.model === 'pulley') return 'G=' + r.G + 'N · n=' + r.n + ' · F=' + r.F + 'N';
  if (r.model === 'buoy') return 'G=' + r.G + 'N · V排=' + r.sub + '% · F浮=' + r.Ff + 'N · 示数 ' + r.F + 'N';
  if (r.model === 'friction') return 'N=' + r.N + 'N · f=' + r.f + 'N · 示数 ' + r.F + 'N';
  if (r.model === 'incline') return 'h=' + r.h + 'm · L=' + r.L + 'm · W有=' + r.Wh + 'J · W总=' + r.Wt + 'J · η=' + r.eta + '%';
  if (r.model === 'pressure') return 'F=' + r.N + 'N · S=' + r.S + 'cm² · p=' + r.p + 'kPa';
  if (r.model === 'liquid') return 'ρ=' + r.rho + 'g/cm³ · h=' + r.h + 'm · p=' + r.p + 'kPa';
  if (r.model === 'work') return 'W=' + r.W + 'J · P=' + r.P + 'W · t=' + r.t + 's';
  if (r.model === 'energy') return 'Ep=' + r.Ep + 'J · Ek=' + r.Ek + 'J · v=' + r.v + 'm/s';
  return '各容器液面 h=' + r.h + 'm · p=' + r.p + 'kPa';
}

/* 模型切换（顶部分类按钮 + 实验库入口都走这里） */
export function mechPick(model, patch) {
  if (!MECH[model]) return;
  CUR = model;
  mechSet(model, patch);
  Array.prototype.forEach.call(document.querySelectorAll('#mech-cats .lib-cat'), b =>
    b.classList.toggle('on', b.dataset.mmodel === model));
  mechRender();
}
export function mechCurrent() { return CUR; }

export function buildMechUI() {
  const cats = $('#mech-cats');
  if (cats) {
    cats.innerHTML = Object.keys(MECH).map(k =>
      '<button class="lib-cat' + (k === CUR ? ' on' : '') + '" data-mmodel="' + k + '">' + MECH[k].name + '</button>').join('');
    Array.prototype.forEach.call(cats.querySelectorAll('[data-mmodel]'), b =>
      b.addEventListener('click', () => mechPick(b.dataset.mmodel)));
  }
  mechSetRenderer(mechRender);
  mechSet(CUR, {});
  /* 搜索：按模型名/关键词过滤分类按钮（空串恢复全部） */
  const srch = $('#mech-search');
  if (srch) srch.addEventListener('input', () => {
    const q = String(srch.value || '').trim();
    Array.prototype.forEach.call(document.querySelectorAll('#mech-cats .lib-cat'), b => {
      const t = (b.textContent + ' ' + (b.dataset.mmodel || '')).toLowerCase();
      b.style.display = (!q || t.indexOf(q.toLowerCase()) > -1) ? '' : 'none';
    });
  });
  /* 数据记录面板 */
  const close = $('#mch-dt-close');
  if (close) close.addEventListener('click', () => $('#mch-dtable').classList.remove('on'));
  const rec = $('#mch-dt-record');
  if (rec) rec.addEventListener('click', () => { const r = mechAct('rec'); if (r) toast('已记录一组数据'); });
  const clr = $('#mch-dt-clear');
  if (clr) clr.addEventListener('click', () => { mechClearRows(); toast('数据已清空'); });
  const exp = $('#mch-dt-export');
  if (exp) exp.addEventListener('click', () => {
    const csv = mechCSV();
    if (!csv) { toast('还没有数据可导出'); return; }
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = '力学数据-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    toast('数据已导出 CSV');
  });
}
