/* ui/labkit.js — 力学 / 光学实验台共用的界面件（读数卡、参数滑杆、数据记录表）
   v5.94 抽出来的：这两套实验台的 DOM 结构与交互几乎逐字相同，只有 id 前缀、
   参数来源（MECH[M.model].params / OPT[O.model].params）、取值对象（M.p / O.p）
   和一个 setter 不同。audit613 之前一直把它们报成「近似重复函数」。 */

/* 读数卡：readout() 返回 [{label, v, u, hi}] */
export function renderReads(boxSel, readout) {
  const box = document.querySelector(boxSel);
  if (!box) return;
  box.innerHTML = readout().map(r =>
    '<div class="mch-read' + (r.hi ? ' hi' : '') + '"><span>' + r.label + '</span><b>' + r.v +
    (r.u ? ' <i>' + r.u + '</i>' : '') + '</b></div>').join('');
}

/* 参数滑杆。cfg: { boxSel, spec, store, prefix, dataKey, setter, unit }
   - spec  : [{ k, label, min, max, step, unit }]
   - store : 取值对象（M.p / O.p），拖完由 setter(k, value) 落库
   - prefix: 数值标签 id 前缀（'mch-v-' / 'opt-v-'）
   - dataKey: input 上的 data 属性名（'mk' / 'ok'） */
export function renderParams(cfg) {
  const box = document.querySelector(cfg.boxSel);
  if (!box) return;
  const spec = cfg.spec || [];
  const store = cfg.store;
  box.innerHTML = spec.map(o =>
    '<div class="mch-p"><label>' + o.label + '<b id="' + cfg.prefix + o.k + '">' + store[o.k] +
    (o.unit ? ' ' + o.unit : '') + '</b></label>' +
    '<input type="range" data-' + cfg.dataKey + '="' + o.k + '" min="' + o.min + '" max="' + o.max +
    '" step="' + o.step + '" value="' + store[o.k] + '"></div>').join('');
  Array.prototype.forEach.call(box.querySelectorAll('input[data-' + cfg.dataKey + ']'), el => {
    el.addEventListener('input', () => {
      const k = el.dataset[cfg.dataKey];
      const one = spec.find(x => x.k === k) || {};
      cfg.setter(k, el.value);
      const lab = document.getElementById(cfg.prefix + k);
      if (lab) lab.textContent = store[k] + (one.unit ? ' ' + one.unit : '');
    });
  });
}

/* 数据记录表。cfg: { bodySel, rows, rowText } */
export function renderTable(cfg) {
  const body = document.querySelector(cfg.bodySel);
  if (!body) return;
  const rows = cfg.rows || [];
  if (!rows.length) {
    body.innerHTML = '<div class="dt-empty">还没有数据。做完操作后点「记录」。</div>';
    return;
  }
  body.innerHTML = '<table class="dt-t"><thead><tr><th>#</th><th>实验</th><th>读数</th></tr></thead><tbody>' +
    rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + r.name + '</td><td>' + cfg.rowText(r) + '</td></tr>').join('') +
    '</tbody></table>';
}
