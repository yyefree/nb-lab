/* domain/massfrac.js — 溶质质量分数 / 溶液稀释 / 饱和溶液换算 计算器
   v5.94 从 chem/ 下移：纯数学 + 纯字符串输出，只依赖 domain 层（solub / conc），
   不碰 engine 与 view。ui/ref.js 用它出「质量分数」标签页；
   engine.js 另有 omegaOf()/satInfo()，v5.94 起也搬到 domain/conc.js。 */
import { suAt, suFrac } from './solub.js';
import { omegaOf, satInfo } from './conc.js';

/* 计算器状态：A=配制（溶质质量 m / 水的体积 V），B=稀释（浓溶液 m1、ω1、加水 mw），C=饱和溶液 */
const MF = { open: false, a: { m: 5, v: 45 }, b: { m: 100, p: 20, add: 100 }, c: { id: 'nacl', t: 20 } };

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

/** C：饱和溶液 —— 某温度下溶解度 S → 饱和溶液 ω（也顺带给出 100 g 水最多溶多少） */
function mfCalcC(id, t) {
  const s = suAt(id, t);
  const w = suFrac(id, t);
  return { S: s, w, sol100: s, tot100: +(100 + s).toFixed(2) };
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

    <div class="mf-box">
      <div class="mf-title">③ 饱和溶液的 ω：用该温度下的溶解度直接换算</div>
      <div class="mf-row">
        <label>物质
          <select id="mf-c-id">
            <option value="kno3"${MF.c.id === 'kno3' ? ' selected' : ''}>KNO₃</option>
            <option value="nacl"${MF.c.id === 'nacl' ? ' selected' : ''}>NaCl</option>
            <option value="caoh2"${MF.c.id === 'caoh2' ? ' selected' : ''}>Ca(OH)₂</option>
          </select>
        </label>
        <label>温度 <input id="mf-c-t" type="number" min="0" max="100" step="5" value="${MF.c.t}"> ℃</label>
      </div>
      <div class="mf-out" id="mf-c-out"></div>
      <div class="mf-note">饱和溶液里溶质与水的质量比是固定的：100 g 水最多溶 S g，所以 ω = S ÷ (100+S) × 100%。温度变了 S 就变，ω 也跟着变。</div>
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
  const co = box.querySelector('#mf-c-out');
  if (co) {
    const c = mfCalcC(MF.c.id, MF.c.t);
    const nm = { kno3: 'KNO₃', nacl: 'NaCl', caoh2: 'Ca(OH)₂' }[MF.c.id] || MF.c.id;
    const aw = MF.a.v > 0 ? wPct(MF.a.m, MF.a.m + MF.a.v) : 0;
    const hint = !aw ? '' : (c.w > aw
      ? `饱和溶液（${c.w}%）比 ① 里配的（${aw}%）更浓 → ① 那杯还没饱和`
      : `饱和溶液（${c.w}%）比 ① 里配的（${aw}%）还稀 → ① 那杯已经饱和了`);
    co.innerHTML = `<span>${MF.c.t} ℃ 时 ${nm} 溶解度 <b>${c.S}</b> g/100 g 水</span>
      <span>饱和溶液 ω = <b class="mf-big">${c.w}%</b></span>
      <span>100 g 水最多溶 ${c.sol100} g，得 ${c.tot100} g 饱和溶液</span>
      <span style="color:#7d93a9">${hint}</span>`;
  }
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
  bind('#mf-c-t', MF.c, 't');
  const sel = box.querySelector('#mf-c-id');
  if (sel) sel.addEventListener('change', () => { MF.c.id = sel.value; mfPaint(box); });
  mfPaint(box);
}

export { MF, mfCalcA, mfCalcB, mfCalcC, mfHTML, mfWire, wPct };
