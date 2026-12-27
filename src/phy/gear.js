/* phy/gear.js — 串并联等效电阻 / 功率分配 / 两挡加热 计算器
   纯数学 + 字符串输出，不引用 ui/core，避免循环依赖；ui/ref.js 用它出「电路计算」标签页。
   刻意复用 panels.css 里 .mf-* 的那一套输入/输出样式，保持和「质量分数」面板一致的观感。 */

const GEAR = { open: false, a: { r1: 10, r2: 20, u: 6 }, g: { r1: 10, r2: 20, u: 6 } };

const gearToN = x => { const n = +x; return isFinite(n) ? n : 0; };
const gearR2 = x => (Math.round(x * 100) / 100).toFixed(2);
const gearR1 = x => (Math.round(x * 10) / 10).toFixed(1);

/* ① 串联：R = R1 + R2，各元件电流相同、电压按电阻分配 */
function gearSer(R1, R2, U) {
  const a = Math.max(0.01, gearToN(R1)), b = Math.max(0.01, gearToN(R2)), u = Math.max(0, gearToN(U));
  const R = a + b, I = u / R;
  return { R, I, U1: I * a, U2: I * b, P1: I * I * a, P2: I * I * b, P: u * I };
}

/* ② 并联：1/R = 1/R1 + 1/R2，各支路电压相同、电流按电阻反比分配 */
function gearPar(R1, R2, U) {
  const a = Math.max(0.01, gearToN(R1)), b = Math.max(0.01, gearToN(R2)), u = Math.max(0, gearToN(U));
  const R = (a * b) / (a + b), I1 = u / a, I2 = u / b;
  return { R, I1, I2, I: I1 + I2, P1: u * I1, P2: u * I2, P: u * (I1 + I2) };
}

/* ③ 两挡加热：低温挡 = R1 与 R2 串联；高温挡 = 用开关把 R2 短路，只剩 R1 */
function gearTwo(R1, R2, U) {
  const a = Math.max(0.01, gearToN(R1)), b = Math.max(0.01, gearToN(R2)), u = Math.max(0, gearToN(U));
  const lo = gearSer(a, b, u), hi = { R: a, I: u / a, P: u * u / a };
  return { lo, hi, ratio: lo.P > 0 ? hi.P / lo.P : 0 };
}

function gearHTML() {
  const s = gearSer(GEAR.a.r1, GEAR.a.r2, GEAR.a.u);
  const p = gearPar(GEAR.a.r1, GEAR.a.r2, GEAR.a.u);
  const g = gearTwo(GEAR.g.r1, GEAR.g.r2, GEAR.g.u);
  return `<div class="mf-wrap">
    <div class="mf-head">串并联的等效电阻与功率分配<span class="mf-cur">R = U / I，P = U·I = I²R</span></div>

    <div class="mf-box">
      <div class="mf-title">① 同一组 R₁、R₂，串联和并联的差别</div>
      <div class="mf-row">
        <label>R₁ <input id="gear-r1" type="number" min="0.1" step="1" value="${GEAR.a.r1}"> Ω</label>
        <label>R₂ <input id="gear-r2" type="number" min="0.1" step="1" value="${GEAR.a.r2}"> Ω</label>
        <label>电源电压 <input id="gear-u" type="number" min="0" step="0.5" value="${GEAR.a.u}"> V</label>
      </div>
      <div class="mf-out" id="gear-out1">
        <span>串联 R = <b class="mf-big">${gearR2(s.R)} Ω</b> · I = ${gearR2(s.I)} A · U₁/U₂ = ${gearR2(s.U1)}/${gearR2(s.U2)} V</span>
        <span>并联 R = <b class="mf-big">${gearR2(p.R)} Ω</b> · I₁/I₂ = ${gearR2(p.I1)}/${gearR2(p.I2)} A · 干路 ${gearR2(p.I)} A</span>
        <span>总功率：串联 <b>${gearR2(s.P)} W</b> · 并联 <b>${gearR2(p.P)} W</b>（并联更大，因为等效电阻更小）</span>
      </div>
      <div class="mf-note">串得越多总电阻越大（R = R₁ + R₂），并得越多总电阻越小（比任一支路都小）。同一电源下，<b>电阻小的接法总功率大</b>。</div>
    </div>

    <div class="mf-box">
      <div class="mf-title">② 两挡加热：一个开关把 R₂ 短路，就换挡了</div>
      <div class="mf-row">
        <label>R₁ <input id="gear-g-r1" type="number" min="0.1" step="1" value="${GEAR.g.r1}"> Ω</label>
        <label>R₂ <input id="gear-g-r2" type="number" min="0.1" step="1" value="${GEAR.g.r2}"> Ω</label>
        <label>电压 <input id="gear-g-u" type="number" min="0" step="0.5" value="${GEAR.g.u}"> V</label>
      </div>
      <div class="mf-out" id="gear-out2">
        <span>低温挡（S 断开，R₁+R₂ = ${gearR2(g.lo.R)} Ω）：I = ${gearR2(g.lo.I)} A，P = <b>${gearR2(g.lo.P)} W</b></span>
        <span>高温挡（S 闭合，短路 R₂，只剩 ${gearR1(GEAR.g.r1)} Ω）：I = ${gearR2(g.hi.I)} A，P = <b class="mf-big">${gearR2(g.hi.P)} W</b></span>
        <span>高温挡功率是低温挡的 <b>${gearR2(g.ratio)} 倍</b></span>
      </div>
      <div class="mf-note">电热毯、电饭锅、电吹风的"挡位"几乎都是这个套路：<b>用开关改变接入电路的电阻个数</b>，电压不变、电阻变小 → 电流变大 → 功率变大（P = U²/R）。</div>
    </div>
  </div>`;
}

/** 只刷新读数，不重建（输入时不丢焦点） */
function gearPaint(host) {
  const box = host || document.getElementById('kb-body');
  if (!box) return;
  const s = gearSer(GEAR.a.r1, GEAR.a.r2, GEAR.a.u);
  const p = gearPar(GEAR.a.r1, GEAR.a.r2, GEAR.a.u);
  const o1 = box.querySelector('#gear-out1');
  if (o1) o1.innerHTML = `<span>串联 R = <b class="mf-big">${gearR2(s.R)} Ω</b> · I = ${gearR2(s.I)} A · U₁/U₂ = ${gearR2(s.U1)}/${gearR2(s.U2)} V</span>
    <span>并联 R = <b class="mf-big">${gearR2(p.R)} Ω</b> · I₁/I₂ = ${gearR2(p.I1)}/${gearR2(p.I2)} A · 干路 ${gearR2(p.I)} A</span>
    <span>总功率：串联 <b>${gearR2(s.P)} W</b> · 并联 <b>${gearR2(p.P)} W</b>（并联更大，因为等效电阻更小）</span>`;
  const g = gearTwo(GEAR.g.r1, GEAR.g.r2, GEAR.g.u);
  const o2 = box.querySelector('#gear-out2');
  if (o2) o2.innerHTML = `<span>低温挡（S 断开，R₁+R₂ = ${gearR2(g.lo.R)} Ω）：I = ${gearR2(g.lo.I)} A，P = <b>${gearR2(g.lo.P)} W</b></span>
    <span>高温挡（S 闭合，短路 R₂，只剩 ${gearR1(GEAR.g.r1)} Ω）：I = ${gearR2(g.hi.I)} A，P = <b class="mf-big">${gearR2(g.hi.P)} W</b></span>
    <span>高温挡功率是低温挡的 <b>${gearR2(g.ratio)} 倍</b></span>`;
}

/** 面板渲染完后的接线 */
function gearWire(host) {
  const box = host || document.getElementById('kb-body');
  if (!box) return;
  GEAR.open = true;
  const bind = (sel, obj, key) => {
    const el = box.querySelector(sel);
    if (!el) return;
    el.addEventListener('input', () => { obj[key] = gearToN(el.value); gearPaint(box); });
  };
  bind('#gear-r1', GEAR.a, 'r1');
  bind('#gear-r2', GEAR.a, 'r2');
  bind('#gear-u', GEAR.a, 'u');
  bind('#gear-g-r1', GEAR.g, 'r1');
  bind('#gear-g-r2', GEAR.g, 'r2');
  bind('#gear-g-u', GEAR.g, 'u');
  gearPaint(box);
}

export { GEAR, gearHTML, gearPaint, gearPar, gearSer, gearTwo, gearWire };
