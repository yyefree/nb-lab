/* opt/ui.js — 光学实验台界面装配：模型切换、参数滑杆、操作按钮、读数卡、数据记录表 */
import { $, toast } from '../core/util.js';
import { renderParams, renderReads, renderTable } from '../ui/labkit.js';
import { O, OPT, optAct, optCSV, optCalc, optClearRows, optParam, optReadout, optRowText, optSet, optSVG, optSetRenderer } from './core.js';

let OCUR = 'reflect';

export function optRender() {
  const svg = $('#opt-svg');
  if (svg) svg.innerHTML = optSVG();
  optRenderReads();
  optRenderOps();
  optRenderParams();
  optRenderTable();
  optStatus();
}
export function optStatus(txt) {
  const el = $('#opt-status');
  if (!el) return;
  if (txt) { el.innerHTML = txt; return; }
  const c = optCalc();
  const n = (OPT[O.model] || {}).name || '';
  let extra = '';
  if (O.model === 'reflect' && O.act.emit) extra = ' · r = ' + c.ref + '°';
  if (O.model === 'mirror' && O.act.look) extra = ' · 像距 ' + c.dh + ' m（相等）';
  if (O.model === 'refract' && O.act.shine) extra = ' · r = ' + c.ref + '° < i';
  if (O.model === 'lens' && O.act.adjust) extra = ' · ' + c.kind;
  if (O.model === 'pinhole' && O.act.observe) extra = ' · h′ = ' + c.hi + ' cm';
  el.innerHTML = '<b>' + n + '</b>' + extra + '　在参数区调整，点「操作」推进实验';
}
function optRenderReads() {
  renderReads('#opt-reads', optReadout);
}
function optRenderParams() {
  renderParams({
    boxSel: '#opt-params', spec: (OPT[O.model] || {}).params, store: O.p,
    prefix: 'opt-v-', dataKey: 'ok', setter: optParam,
  });
}
function optRenderOps() {
  const box = $('#opt-ops');
  if (!box) return;
  const spec = OPT[O.model];
  box.innerHTML = spec.ops.map(o => {
    const done = !o.rec && O.act[o.id];
    return '<button class="btn block mch-op' + (done ? ' done' : '') + '" data-oop="' + o.id + '">' +
      (done ? '✓ ' : '') + o.label + '</button>';
  }).join('');
  Array.prototype.forEach.call(box.querySelectorAll('[data-oop]'), el => {
    el.addEventListener('click', () => {
      const id = el.dataset.oop;
      const r = optAct(id);
      if (id === 'rec' && r) toast('已记录：' + (r.name || '') + ' 一组数据');
      else if (id === 'emit') {
        const c = optCalc();
        toast(c.inc === 0 ? '垂直入射：r = i = 0°' : '反射角 r = ' + c.ref + '°，与入射角相等');
      } else if (id === 'look') toast('镜后看到正立等大的虚像，距离相等');
      else if (id === 'shine') {
        const c = optCalc();
        toast('折射角 r = ' + c.ref + '°，比入射角小');
      } else if (id === 'adjust') {
        const c = optCalc();
        toast(c.none ? 'u = f，光屏上得不到清晰的像' : '光屏上出现清晰的' + c.kind);
      } else if (id === 'observe') {
        const c = optCalc();
        toast('光屏上是倒立的实像，像高 ' + c.hi + ' cm');
      }
      optRender();
    });
  });
}
function optRenderTable() {
  renderTable({ bodySel: '#opt-dt-body', rows: O.rows, rowText: optRowText });
}

export function optPick(model, patch) {
  if (!OPT[model]) return;
  OCUR = model;
  optSet(model, patch);
  Array.prototype.forEach.call(document.querySelectorAll('#opt-cats .lib-cat'), b =>
    b.classList.toggle('on', b.dataset.omodel === model));
  optRender();
}
export function optCurrent() { return OCUR; }

export function buildOptUI() {
  const cats = $('#opt-cats');
  if (cats) {
    cats.innerHTML = Object.keys(OPT).map(k =>
      '<button class="lib-cat' + (k === OCUR ? ' on' : '') + '" data-omodel="' + k + '">' + OPT[k].name + '</button>').join('');
    Array.prototype.forEach.call(cats.querySelectorAll('[data-omodel]'), b =>
      b.addEventListener('click', () => optPick(b.dataset.omodel)));
  }
  optSetRenderer(optRender);
  optSet(OCUR, {});
  const srch = $('#opt-search');
  if (srch) srch.addEventListener('input', () => {
    const q = String(srch.value || '').trim();
    Array.prototype.forEach.call(document.querySelectorAll('#opt-cats .lib-cat'), b => {
      const t = (b.textContent + ' ' + (b.dataset.omodel || '')).toLowerCase();
      b.style.display = (!q || t.indexOf(q.toLowerCase()) > -1) ? '' : 'none';
    });
  });
  const close = $('#opt-dt-close');
  if (close) close.addEventListener('click', () => $('#opt-dtable').classList.remove('on'));
  const rec = $('#opt-dt-record');
  if (rec) rec.addEventListener('click', () => { const r = optAct('rec'); if (r) toast('已记录一组数据'); });
  const clr = $('#opt-dt-clear');
  if (clr) clr.addEventListener('click', () => { optClearRows(); toast('数据已清空'); });
  const exp = $('#opt-dt-export');
  if (exp) exp.addEventListener('click', () => {
    const csv = optCSV();
    if (!csv) { toast('还没有数据可导出'); return; }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = '光学数据-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    toast('数据已导出 CSV');
  });
}
