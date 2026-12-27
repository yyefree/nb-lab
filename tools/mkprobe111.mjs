/* mkprobe111.mjs — v5.66 探针：化学方程式配平练习（题库/原子守恒/最简整数比/面板） */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(300);
    out.qCount = A.BALQ.length;

    /* —— 1. 化学式解析 —— */
    const cases = { 'H2O': { H: 2, O: 1 }, 'Ca(OH)2': { Ca: 1, O: 2, H: 2 }, 'Fe2O3': { Fe: 2, O: 3 },
      'Cu(NO3)2': { Cu: 1, N: 2, O: 6 }, 'Na2CO3': { Na: 2, C: 1, O: 3 }, 'C2H5OH': { C: 2, H: 6, O: 1 } };
    out.parse = {};
    Object.keys(cases).forEach(k => {
      const got = A.balFormula(k), exp = cases[k];
      out.parse[k] = Object.keys(exp).every(el => got[el] === exp[el]);
    });

    /* —— 2. 全部题目的标准答案都必须通过；错答案必须失败 —— */
    const bad = [], nonMin = [];
    A.BALQ.forEach((q, i) => {
      const r = A.balCheck(q, q.ans);
      if (!r.ok) bad.push({ i, why: r.why });
      /* 系数全部 ×2 应该被"最简整数比"拦下 */
      const r2 = A.balCheck(q, q.ans.map(v => v * 2));
      if (r2.ok || !/最简整数比|除以/.test(r2.why)) nonMin.push(i);
    });
    out.answerAllOk = bad;
    out.nonMinimalRejected = nonMin;

    /* —— 3. 空白填 1：多数题应判"原子数不相等" —— */
    const q0 = A.BALQ[0];
    out.blankOnes = A.balCheck(q0, q0.L.concat(q0.R).map(() => 1));

    /* —— 4. 面板：打开 / 填答案 / 检查 / 提示 / 下一题 —— */
    document.getElementById('chem-bal').click();
    await sleep(400);
    out.uiOpen = document.getElementById('bal-modal').classList.contains('on');
    out.inputCount = document.querySelectorAll('#bal-eq .bal-in').length;
    const ins = Array.from(document.querySelectorAll('#bal-eq .bal-in'));
    ins.forEach((el, k) => { el.value = String(q0.ans[k]); el.dispatchEvent(new Event('input', { bubbles: true })); });
    document.getElementById('bal-check').click();
    await sleep(300);
    out.afterCheck = { right: A.BAL.right.size, fbCls: document.getElementById('bal-fb').className,
      fb: document.getElementById('bal-fb').textContent.slice(0, 40) };
    document.getElementById('bal-hint').click();
    await sleep(200);
    out.hint = document.getElementById('bal-fb').textContent.slice(0, 12);
    document.getElementById('bal-next').click();
    await sleep(300);
    out.afterNext = { idx: A.BAL.i, inputs: document.querySelectorAll('#bal-eq .bal-in').length };
    document.getElementById('bal-ans').click();
    await sleep(200);
    out.answerFill = Array.from(document.querySelectorAll('#bal-eq .bal-in')).map(el => el.value).join(',');
    document.getElementById('bal-close').click();
    await sleep(200);
    out.closed = !document.getElementById('bal-modal').classList.contains('on');
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe111.html', page);
console.log('ok');
