/* chem/massfrac.js — 溶质质量分数 / 溶液稀释 计算器
   纯数学 + 纯字符串输出，不引用 engine/view，避免循环依赖；
   ui/ref.js 用它出「质量分数」标签页，engine.js 另有 omegaOf() 从容器真实状态算 ω。 */

/* 计算器状态：A=配制（溶质质量 m / 水的体积 V），B=稀释（浓溶液 m1、ω1、加水 mw） */
const MF = { open: false, a: { m: 5, v: 45 }, b: { m: 100, p: 20, add: 100 } };

const toN = x => {
  const n = +x;
  return isFinite(n) ? n : 0;
};
const r1 = x => (Math.round(x * 10) / 10).toFixed(1);

/** ω = 溶质质量 / 溶液质量 × 100%（溶液质量 = 溶质 + 溶剂） */
function wPct(m, total) {
  return total > 0 ? +(m / total * 100).toFixed(1) : 0;
}

/** A：配制 —— 给出溶质质量与水体积，算溶液质量与 ω */
function mfCalcA(m, v) {
  const sol = Math.max(0, toN(m));
  const water = Math.max(0, toN(v));
  const tot = sol + water;
  return { sol, water, tot, w: wPct(sol, tot) };
}

/** B：稀释 —— 浓溶液质量 m1、ω1(%)、加水 mw，算稀释后的 ω（稀释前后溶质质量守恒） */
function mfCalcB(m1, p1, add) {
  const m = Math.max(0, toN(m1));
  const p = Math.max(0, Math.min(100, toN(p1)));
  const w = Math.max(0, toN(add));
  const solute = m * p / 100;
  const tot = m + w;
  return { solute, tot, w: wPct(solute, tot) };
}

function mfHTML() {
  const a = mfCalcA(MF.a.m, MF.a.v);
  const b = mfCalcB(MF.b.m, MF.b.p, MF.b.add);
  return `<div class="mf-wrap">
    <div class="mf-head">溶质质量分数 ω = m(溶质) ÷ m(溶液) × 100%<span class="mf-cur">溶液质量 = 溶质 + 溶剂</span></div>

    <div class="mf-box">
      <div class="mf-title">① 配制溶液：放了多少溶质、多少水 → ω 是多少</div>
      <div class="mf-row">
        <label>溶质质量 <input id="mf-a-m" type="number" min="0" step="0.5" value="${MF.a.m}"> g</label>
        <label>水的体积 <input id="mf-a-v" type="number" min="0" step="5" value="${MF.a.v}"> mL</label>
      </div>
      <div class="mf-out" id="mf-a-out">
        <span>溶液质量 <b>${r1(a.tot)}</b> g</span>
        <span>ω = <b class="mf-big">${a.w}%</b></span>
        <span>即 100 g 溶液里含 <b>${r1(a.tot ? a.sol / a.tot * 100 : 0)}</b> g 溶质</span>
      </div>
      <div class="mf-note">水的密度按 1 g/mL 算，所以多少 mL 水就是多少 g 水（40 mL 水 = 40 g 水）。溶质加得越多、水越少，ω 就越大。</div>
    </div>

    <div class="mf-box">
      <div class="mf-title">② 加水稀释：溶质质量不变，溶液质量变大 → ω 变小</div>
      <div class="mf-row">
        <label>浓溶液质量 <input id="mf-b-m" type="number" min="0" step="10" value="${MF.b.m}"> g</label>
        <label>原 ω <input id="mf-b-p" type="number" min="0" max="100" step="1" value="${MF.b.p}"> %</label>
        <label>再加水量 <input id="mf-b-add" type="number" min="0" step="10" value="${MF.b.add}"> g</label>
      </div>
      <div class="mf-out" id="mf-b-out">
        <span>溶质质量 <b>${r1(b.solute)}</b> g（不变）</span>
        <span>稀释后溶液 <b>${r1(b.tot)}</b> g</span>
        <span>ω 变为 <b class="mf-big">${b.w}%</b></span>
      </div>
      <div class="mf-note">稀释的计算全靠一句：<b>m(浓) × ω(浓) = m(稀) × ω(稀)</b>，因为加水不会带来也不会带走溶质。</div>
    </div>

    <div class="mf-note mf-note-b">
      <b>三个常考换算</b>：① 溶剂质量 = 溶液质量 − 溶质质量；② 饱和溶液的 ω = S ÷ (100 + S) × 100%（S 是该温度溶解度）；
      ③ 稀释/浓缩时<b>溶质质量守恒</b>，只有溶液质量和 ω 在变。
    </div>
  </div>`;
}

/** 只刷新读数，不重建（输入时不丢焦点） */
function mfPaint(host) {
  const box = host || document.getElementById('kb-body');
  if (!box) return;
  const a = mfCalcA(MF.a.m, MF.a.v);
  const b = mfCalcB(MF.b.m, MF.b.p, MF.b.add);
  const ao = box.querySelector('#mf-a-out');
  if (ao) ao.innerHTML = `<span>溶液质量 <b>${r1(a.tot)}</b> g</span>
    <span>ω = <b class="mf-big">${a.w}%</b></span>
    <span>即 100 g 溶液里含 <b>${r1(a.tot ? a.sol / a.tot * 100 : 0)}</b> g 溶质</span>`;
  const bo = box.querySelector('#mf-b-out');
  if (bo) bo.innerHTML = `<span>溶质质量 <b>${r1(b.solute)}</b> g（不变）</span>
    <span>稀释后溶液 <b>${r1(b.tot)}</b> g</span>
    <span>ω 变为 <b class="mf-big">${b.w}%</b></span>`;
}

/** 面板渲染完后的接线 */
function mfWire(host) {
  const box = host || document.getElementById('kb-body');
  if (!box) return;
  MF.open = true;
  const bind = (sel, obj, key) => {
    const el = box.querySelector(sel);
    if (!el) return;
    el.addEventListener('input', () => { obj[key] = toN(el.value); mfPaint(box); });
  };
  bind('#mf-a-m', MF.a, 'm');
  bind('#mf-a-v', MF.a, 'v');
  bind('#mf-b-m', MF.b, 'm');
  bind('#mf-b-p', MF.b, 'p');
  bind('#mf-b-add', MF.b, 'add');
}

export { MF, mfCalcA, mfCalcB, mfHTML, mfPaint, mfWire, wPct };
