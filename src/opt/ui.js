/* opt/ui.js — 光学实验台界面装配：模型切换、参数滑杆、操作按钮、读数卡、数据记录表 */
import { $, toast } from '../core/util.js';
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
  el.innerHTML = '<b>' + n + '</b>' + extra + '　参数在右侧调整，点「操作」推进实验';
}
function optRenderReads() {
  const box = $('#opt-reads');
  if (!box) return;
  box.innerHTML = optReadout().map(r =>
    '<div class="mch-read' + (r.hi ? ' hi' : '') + '"><span>' + r.label + '</span><b>' + r.v + (r.u ? ' <i>' + r.u + '</i>' : '') + '</b></div>').join('');
}
function optRenderParams() {
  const box = $('#opt-params');
  if (!box) return;
  const spec = OPT[O.model];
  box.innerHTML = spec.params.map(o =>
    '<div class="mch-p"><label>' + o.label + '<b id="opt-v-' + o.k + '">' + O.p[o.k] + (o.unit ? ' ' + o.unit : '') + '</b></label>' +
    '<input type="range" data-ok="' + o.k + '" min="' + o.min + '" max="' + o.max + '" step="' + o.step + '" value="' + O.p[o.k] + '"></div>').join('');
  Array.prototype.forEach.call(box.querySelectorAll('input[data-ok]'), el => {
    el.addEventListener('input', () => {
      const k = el.dataset.ok, spec2 = spec.params.find(x => x.k === k);
      optParam(k, el.value);
      const lab = $('#opt-v-' + k);
      if (lab) lab.textContent = O.p[k] + (spec2.unit ? ' ' + spec2.unit : '');
    });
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
  const body = $('#opt-dt-body');
  if (!body) return;
  if (!O.rows.length) {
    body.innerHTML = '<div class="dt-empty">还没有数据。做完操作后点「记录」。</div>';
    return;
  }
  body.innerHTML = '<table class="dt-t"><thead><tr><th>#</th><th>实验</th><th>读数</th></tr></thead><tbody>' +
    O.rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + r.name + '</td><td>' + optRowText(r) + '</td></tr>').join('') +
    '</tbody></table>';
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
