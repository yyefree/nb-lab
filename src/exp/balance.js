/* exp/balance.js — 化学方程式配平练习（题库 + 原子守恒判定 + 面板） */
import { $ } from '../core/util.js';

/* ===================== 配平题库 ===================== */
/* L/R 是反应物/生成物的化学式，ans 是最简整数系数（按 L 再 R 的顺序） */
const BALQ = [
  { lv: '基础', L: ['Fe', 'O2'], R: ['Fe3O4'], ans: [3, 2, 1], tip: '先看氧：右边 4 个 O，左边氧气成对供给，取 2 个 O₂ 给 4 个 O，再配铁。' },
  { lv: '基础', L: ['H2', 'O2'], R: ['H2O'], ans: [2, 1, 2], tip: '先把水定成 2 个（氧原子成对），再数氢。' },
  { lv: '基础', L: ['C', 'O2'], R: ['CO2'], ans: [1, 1, 1], tip: '碳、氧两边都已经相等，这是最简单的"天然配平"。' },
  { lv: '基础', L: ['Mg', 'O2'], R: ['MgO'], ans: [2, 1, 2], tip: '右边 1 个 O，左边氧气给 2 个 O，所以 MgO 要写 2。' },
  { lv: '基础', L: ['P', 'O2'], R: ['P2O5'], ans: [4, 5, 2], tip: '氧的最小公倍数：右边 5 个 O、左边 2 个 O → 都凑到 10。' },
  { lv: '基础', L: ['Al', 'O2'], R: ['Al2O3'], ans: [4, 3, 2], tip: '氧凑 6 个（3 个 O₂、2 个 Al₂O₃），铝再配成 4。' },
  { lv: '基础', L: ['KClO3'], R: ['KCl', 'O2'], ans: [2, 2, 3], tip: '氧原子 3 与 2 的最小公倍数是 6。' },
  { lv: '基础', L: ['H2O2'], R: ['H2O', 'O2'], ans: [2, 2, 1], tip: '过氧化氢分解：氢先看，2 个 H₂O₂ 给 4 个 H。' },
  { lv: '进阶', L: ['KMnO4'], R: ['K2MnO4', 'MnO2', 'O2'], ans: [2, 1, 1, 1], tip: '钾只在右边 K₂MnO₄ 里，所以它必须是 1，倒推出高锰酸钾取 2。' },
  { lv: '进阶', L: ['NaHCO3'], R: ['Na2CO3', 'H2O', 'CO2'], ans: [2, 1, 1, 1], tip: '钠在右边成对（Na₂CO₃），所以碳酸氢钠取 2。' },
  { lv: '进阶', L: ['Fe', 'HCl'], R: ['FeCl2', 'H2'], ans: [1, 2, 1, 1], tip: '右边 2 个 Cl，左边盐酸就取 2，氢正好凑成 H₂。' },
  { lv: '进阶', L: ['Zn', 'H2SO4'], R: ['ZnSO4', 'H2'], ans: [1, 1, 1, 1], tip: '置换反应里常常一看就平，逐个元素核对即可。' },
  { lv: '进阶', L: ['Fe', 'CuSO4'], R: ['FeSO4', 'Cu'], ans: [1, 1, 1, 1], tip: '单质换单质，硫酸根整体搬家，系数都是 1。' },
  { lv: '进阶', L: ['NaOH', 'HCl'], R: ['NaCl', 'H2O'], ans: [1, 1, 1, 1], tip: '中和反应：H⁺ 与 OH⁻ 一对一结合成水。' },
  { lv: '进阶', L: ['Ca(OH)2', 'CO2'], R: ['CaCO3', 'H2O'], ans: [1, 1, 1, 1], tip: '石灰水变浑浊的反应，钙、碳、氧、氢都刚好对上。' },
  { lv: '进阶', L: ['CaCO3', 'HCl'], R: ['CaCl2', 'H2O', 'CO2'], ans: [1, 2, 1, 1, 1], tip: '右边 2 个 Cl，盐酸取 2；再看氢和氧。' },
  { lv: '进阶', L: ['Na2CO3', 'HCl'], R: ['NaCl', 'H2O', 'CO2'], ans: [1, 2, 2, 1, 1], tip: '钠有 2 个 → NaCl 取 2；氯随之确定盐酸取 2。' },
  { lv: '进阶', L: ['CuO', 'H2'], R: ['Cu', 'H2O'], ans: [1, 1, 1, 1], tip: '氢气还原氧化铜，氢氧一对一来。' },
  { lv: '进阶', L: ['CH4', 'O2'], R: ['CO2', 'H2O'], ans: [1, 2, 1, 2], tip: '甲烷燃烧：先定碳 1，再数氢 4 → 水取 2，最后数氧。' },
  { lv: '挑战', L: ['C2H5OH', 'O2'], R: ['CO2', 'H2O'], ans: [1, 3, 2, 3], tip: '乙醇燃烧：碳 2 → CO₂ 取 2；氢 6 → H₂O 取 3；最后数氧（左边已有 1 个）。' },
  { lv: '挑战', L: ['Fe2O3', 'CO'], R: ['Fe', 'CO2'], ans: [1, 3, 2, 3], tip: '炼铁：1 个 Fe₂O₃ 带 3 个 O，需要 3 个 CO 各夺一个氧。' },
  { lv: '挑战', L: ['Fe3O4', 'CO'], R: ['Fe', 'CO2'], ans: [1, 4, 3, 4], tip: '四氧化三铁有 4 个 O，所以 CO 取 4。' },
  { lv: '挑战', L: ['C2H2', 'O2'], R: ['CO2', 'H2O'], ans: [2, 5, 4, 2], tip: '乙炔燃烧：碳取 4 → CO₂ 取 4，氢 4 → H₂O 取 2，氧共需 10 → O₂ 取 5。' },
  { lv: '挑战', L: ['NH3', 'O2'], R: ['NO', 'H2O'], ans: [4, 5, 4, 6], tip: '氨的催化氧化：先配氮（4 个 NH₃ → 4 个 NO），再配氢 12 → 6 个 H₂O，最后氧 10 → 5 个 O₂。' }
];

const BAL = { i: 0, right: new Set(), tried: 0, showAns: false };
const BAL_EL = { H: 1, He: 4, C: 12, N: 14, O: 16, F: 19, Na: 23, Mg: 24, Al: 27, Si: 28, P: 31, S: 32, Cl: 35.5, K: 39, Ca: 40, Mn: 55, Fe: 56, Cu: 64, Zn: 65, Ag: 108, Ba: 137 };

/* 化学式 → 各元素原子个数：支持括号与下角标，如 Ca(OH)2 / Cu(NO3)2 / Fe2O3 */
function balFormula(f) {
  const st = [];
  let i = 0;
  const push = (ch, n) => {
    const t = st[st.length - 1];
    t[ch] = (t[ch] || 0) + n;
  };
  st.push({});
  while (i < f.length) {
    const c = f[i];
    if (c === '(') { st.push({}); i++; continue; }
    if (c === ')') {
      const grp = st.pop();
      i++;
      let num = '';
      while (i < f.length && /\d/.test(f[i])) num += f[i++];
      const k = num ? +num : 1;
      Object.keys(grp).forEach(el => push(el, grp[el] * k));
      continue;
    }
    if (/[A-Z]/.test(c)) {
      let sym = c;
      i++;
      while (i < f.length && /[a-z]/.test(f[i])) sym += f[i++];
      let num = '';
      while (i < f.length && /\d/.test(f[i])) num += f[i++];
      push(sym, num ? +num : 1);
      continue;
    }
    i++;
  }
  return st[0];
}
/* 化学式里的数字变下角标（显示用） */
function balPretty(f) {
  return f.replace(/(\d+)/g, '<sub>$1</sub>');
}
function balGcd(a, b) { return b ? balGcd(b, a % b) : a; }

/* 判定：系数是否让两边原子数守恒，且是最简整数比 */
function balCheck(q, coefs) {
  const bad = coefs.some(c => !Number.isInteger(c) || c <= 0);
  if (bad) return { ok: false, why: '系数必须是正整数（1 可以不写，但不能填 0）', rows: [] };
  const side = (list, off) => {
    const tot = {};
    list.forEach((f, k) => {
      const a = balFormula(f);
      Object.keys(a).forEach(el => { tot[el] = (tot[el] || 0) + a[el] * coefs[off + k]; });
    });
    return tot;
  };
  const L = side(q.L, 0), R = side(q.R, q.L.length);
  const els = [...new Set([...Object.keys(L), ...Object.keys(R)])];
  const rows = els.map(el => ({ el, l: L[el] || 0, r: R[el] || 0 }));
  const off = rows.filter(r => r.l !== r.r);
  if (off.length) {
    return { ok: false, why: '两边原子数还不相等：' + off.map(r => `${r.el}（左 ${r.l} / 右 ${r.r}）`).join('、'), rows };
  }
  const g = coefs.reduce((a, b) => balGcd(a, b), 0);
  if (g > 1) return { ok: false, why: `原子已经守恒，但系数还能同时除以 ${g} —— 要写最简整数比`, rows };
  return { ok: true, why: '两边每种元素的原子数都相等，而且是最简整数比 —— 配平正确！', rows };
}

/* ===================== 面板 ===================== */
function balCur() { return BALQ[BAL.i]; }
function balInputsVals() {
  return Array.from(document.querySelectorAll('#bal-eq .bal-in')).map(el => {
    const v = el.value.trim();
    if (v === '') return 1;
    return /^\d+$/.test(v) ? +v : NaN;
  });
}
function balRenderEq() {
  const q = balCur();
  const total = q.L.length + q.R.length;
  let k = 0;
  const box = n => {
    const idx = k++;
    return `<input class="bal-in" data-k="${idx}" inputmode="numeric" maxlength="3" value="">`;
  };
  const left = q.L.map(f => `${box()}<span class="bal-sp">${balPretty(f)}</span>`).join('<span class="bal-plus">+</span>');
  const right = q.R.map(f => `${box()}<span class="bal-sp">${balPretty(f)}</span>`).join('<span class="bal-plus">+</span>');
  $('#bal-eq').innerHTML = `${left}<span class="bal-arrow">→</span>${right}`;
  $('#bal-lv').innerHTML = `<span class="bal-tag">${q.lv}</span>
    <span class="bal-idx">第 ${BAL.i + 1} / ${BALQ.length} 题</span>
    ${BAL.right.has(BAL.i) ? '<span class="bal-ok">已配平 ✓</span>' : ''}`;
  $('#bal-fb').innerHTML = '';
  $('#bal-fb').className = 'bal-fb';
  $('#bal-ans').textContent = '看答案';
  BAL.showAns = false;
  const f0 = document.querySelector('#bal-eq .bal-in');
  if (f0) f0.focus();
  $('#bal-prog').textContent = `已配平 ${BAL.right.size} / ${BALQ.length}`;
  void total;
}
function balFeedback(html, cls) {
  const el = $('#bal-fb');
  el.innerHTML = html;
  el.className = 'bal-fb ' + (cls || '');
}
function balDoCheck() {
  const q = balCur();
  const vals = balInputsVals();
  if (vals.some(v => Number.isNaN(v))) { balFeedback('系数只能填阿拉伯数字', 'warn'); return { ok: false }; }
  BAL.tried++;
  const r = balCheck(q, vals);
  if (r.ok) {
    BAL.right.add(BAL.i);
    const rows = r.rows.map(x => `<span>${x.el} ${x.l}=${x.r}</span>`).join('');
    balFeedback(`✓ ${r.why}<div class="bal-atoms">${rows}</div>`, 'good');
    $('#bal-prog').textContent = `已配平 ${BAL.right.size} / ${BALQ.length}`;
  } else {
    const rows = r.rows.map(x => `<span class="${x.l === x.r ? '' : 'bad'}">${x.el} ${x.l}=${x.r}</span>`).join('');
    balFeedback(`✗ ${r.why}<div class="bal-atoms">${rows}</div>`, 'bad');
  }
  return r;
}
function balOpen() {
  $('#bal-modal').classList.add('on');
  balRenderEq();
}
function balClose() { $('#bal-modal').classList.remove('on'); }
function balNext() {
  BAL.i = (BAL.i + 1) % BALQ.length;
  balRenderEq();
}
function balPrev() {
  BAL.i = (BAL.i - 1 + BALQ.length) % BALQ.length;
  balRenderEq();
}
function balHint() {
  const q = balCur();
  balFeedback('提示：' + q.tip, 'hint');
}
function balAnswer() {
  const q = balCur();
  const ins = Array.from(document.querySelectorAll('#bal-eq .bal-in'));
  if (!BAL.showAns) {
    ins.forEach((el, k) => { el.value = q.ans[k] === 1 ? '1' : String(q.ans[k]); });
    BAL.showAns = true;
    $('#bal-ans').textContent = '收起答案';
    balFeedback('正确系数已填入，按 Ctrl/⌘+Enter 或「检查」验证一遍', 'hint');
  } else {
    ins.forEach(el => { el.value = ''; });
    BAL.showAns = false;
    $('#bal-ans').textContent = '看答案';
    balFeedback('', '');
  }
}
function balJump(i) {
  BAL.i = clampInt(i, 0, BALQ.length - 1);
  balRenderEq();
}
function clampInt(v, a, b) { return Math.max(a, Math.min(b, v)); }

function bindBalance() {
  const t = $('#chem-bal');
  if (t) t.addEventListener('click', balOpen);
  const c = $('#bal-close');
  if (c) c.addEventListener('click', balClose);
  const m = $('#bal-modal');
  if (m) m.addEventListener('click', e => { if (e.target.id === 'bal-modal') balClose(); });
  $('#bal-check').addEventListener('click', balDoCheck);
  $('#bal-hint').addEventListener('click', balHint);
  $('#bal-ans').addEventListener('click', balAnswer);
  $('#bal-next').addEventListener('click', balNext);
  const p = $('#bal-prev');
  if (p) p.addEventListener('click', balPrev);
  $('#bal-eq').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); balDoCheck(); }
  });
  $('#bal-eq').addEventListener('input', e => {
    /* 只允许数字，最多 3 位；填满自动跳下一个空框 */
    const el = e.target;
    if (!el.classList || !el.classList.contains('bal-in')) return;
    el.value = el.value.replace(/[^\d]/g, '').slice(0, 3);
    if (el.value.length >= 1) {
      const all = Array.from(document.querySelectorAll('#bal-eq .bal-in'));
      const nx = all[all.indexOf(el) + 1];
      if (nx && !nx.value) nx.focus();
    }
  });
}

export { BAL, BALQ, balAnswer, balCheck, balClose, balDoCheck, balFormula, balGcd, balHint, balJump, balNext, balOpen, balPretty, balPrev, balRenderEq, bindBalance };
