/* audit599.mjs — 第二轮审查：数据完整性 + 数值边界 + 性能/泄漏
   用法: node tools/audit599.mjs [url] */
const url = process.argv[2] || 'http://localhost:5199/index.html';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const exceps = [];
ws.addEventListener('open', () => ws.send(JSON.stringify({ id: ++id, method: 'Runtime.enable' })));
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    exceps.push(((d.exception && d.exception.description) || d.text || '').split('\n')[0]);
  }
});
await new Promise(r => setTimeout(r, 3200));

const script = `(async () => {
  const A = NB.api, S = NB.state;
  const bad = [], note = {};
  const push = (k, m) => bad.push(k + ' :: ' + m);

  /* ---------- 1. 题库数据完整性 ---------- */
  const QB = A.QB, ids = new Set();
  const byType = {};
  QB.forEach((q, i) => {
    byType[q.type] = (byType[q.type] || 0) + 1;
    if (!q.id) push('QB', '#' + i + ' 无 id');
    if (ids.has(q.id)) push('QB', 'id 重复 ' + q.id);
    ids.add(q.id);
    if (!['chem', 'phy'].includes(q.sub)) push('QB', q.id + ' sub 非法 ' + q.sub);
    if (!q.q || !String(q.q).trim()) push('QB', q.id + ' 题干为空');
    if (!q.exp || !String(q.exp).trim()) push('QB', q.id + ' 缺解析');
    if (!q.ch) push('QB', q.id + ' 缺章节');
    if (![1, 2, 3].includes(q.lv) && q.lv !== undefined) push('QB', q.id + ' lv 异常 ' + q.lv);
    if (q.type === 'choice') {
      if (!Array.isArray(q.opts) || q.opts.length < 2) push('QB', q.id + ' 选项不足');
      else if (!(Number.isInteger(q.a) && q.a >= 0 && q.a < q.opts.length)) push('QB', q.id + ' 答案下标越界 a=' + q.a);
      else if (new Set(q.opts).size !== q.opts.length) push('QB', q.id + ' 选项重复');
    }
    if (q.type === 'judge' && typeof q.a !== 'boolean') push('QB', q.id + ' 判断题答案非布尔 ' + q.a);
    if (q.type === 'calc') {
      if (typeof q.a !== 'number' || !isFinite(q.a)) push('QB', q.id + ' 计算题答案非数 ' + q.a);
      if (typeof q.tol !== 'number' || !(q.tol > 0)) push('QB', q.id + ' 计算题缺 tol');
      if (!q.unit) push('QB', q.id + ' 计算题缺单位');
    }
    if (q.type === 'fill') {
      const nBlank = (String(q.q).match(/_{2,}|＿{2,}/g) || []).length;
      const ans = q.a;
      if (!Array.isArray(ans)) push('QB', q.id + ' 填空答案不是数组');
      else {
        if (!ans.length) push('QB', q.id + ' 填空答案为空');
        if (nBlank && nBlank !== ans.length) push('QB', q.id + ' 空位 ' + nBlank + ' 个但答案 ' + ans.length + ' 个');
      }
    }
    if (q.type === 'balance' && !q.eq && !q.q) push('QB', q.id + ' 配平题既无 eq 也无题干');
  });
  note.qbTypes = byType;
  note.qbTotal = QB.length;

  /* ---------- 1b. 多选题单独校验 ---------- */
  QB.filter(q => q.type === 'mul').forEach(q => {
    if (!Array.isArray(q.a) || !q.a.length) push('QB', q.id + ' 多选答案不是非空数组');
    else {
      if (new Set(q.a).size !== q.a.length) push('QB', q.id + ' 多选答案有重复下标');
      if (q.a.some(k => !(Number.isInteger(k) && k >= 0 && k < q.opts.length))) push('QB', q.id + ' 多选答案下标越界');
      if (q.a.length === q.opts.length) push('QB', q.id + ' 多选答案等于全部选项');
    }
  });
  /* ---------- 1c. 章节标签必须可被试卷筛到 ---------- */
  let chSet = null;
  try { chSet = new Set(A.qzChapters('chem').concat(A.qzChapters('phy'))); } catch (e) { push('QB', 'qzChapters 抛异常 ' + e.message); }
  if (chSet) QB.forEach(q => { if (!chSet.has(q.ch)) push('QB', q.id + ' 章节「' + q.ch + '」不在学科章节表内'); });

  /* ---------- 2. 配平题：字段 + 原子守恒 ---------- */
  const BQ = A.BALQ || [];
  const atoms = f => {
    const m = {};
    const stack = [{}];
    let i = 0;
    while (i < f.length) {
      const c = f[i];
      if (c === '(' || c === '（') { stack.push({}); i++; continue; }
      if (c === ')' || c === '）') {
        const top = stack.pop(); i++;
        let num = ''; while (i < f.length && /[0-9]/.test(f[i])) num += f[i++];
        const k = num ? +num : 1;
        for (const e in top) stack[stack.length - 1][e] = (stack[stack.length - 1][e] || 0) + top[e] * k;
        continue;
      }
      let el = c.toUpperCase();
      i++;
      while (i < f.length && /[a-z]/.test(f[i])) el += f[i++];
      let num = ''; while (i < f.length && /[0-9]/.test(f[i])) num += f[i++];
      stack[stack.length - 1][el] = (stack[stack.length - 1][el] || 0) + (num ? +num : 1);
    }
    return stack[0];
  };
  BQ.forEach((b, i) => {
    if (!Array.isArray(b.L) || !Array.isArray(b.R) || !b.L.length || !b.R.length) { push('BALQ', '#' + i + ' L/R 缺失'); return; }
    if (!Array.isArray(b.ans)) { push('BALQ', '#' + i + ' ans 非数组'); return; }
    if (b.ans.length !== b.L.length + b.R.length) { push('BALQ', '#' + i + ' ans 长度 ' + b.ans.length + ' ≠ 反应物+生成物 ' + (b.L.length + b.R.length)); return; }
    if (b.ans.some(k => !(Number.isInteger(k) && k > 0))) { push('BALQ', '#' + i + ' ans 含非正整数'); return; }
    let g = 0; b.ans.forEach(k => { g = g ? (function gcd(a, b) { return b ? gcd(b, a % b) : a; })(g, k) : k; });
    if (g !== 1) push('BALQ', '#' + i + ' 系数非最简（gcd=' + g + '）');
    const lhs = {}, rhs = {};
    b.L.forEach((f, k) => { const a = atoms(f); for (const e in a) lhs[e] = (lhs[e] || 0) + a[e] * b.ans[k]; });
    b.R.forEach((f, k) => { const a = atoms(f); for (const e in a) rhs[e] = (rhs[e] || 0) + a[e] * b.ans[b.L.length + k]; });
    const el = new Set([...Object.keys(lhs), ...Object.keys(rhs)]);
    for (const e of el) if ((lhs[e] || 0) !== (rhs[e] || 0)) push('BALQ', '#' + i + ' 未配平 ' + e + ': 左 ' + (lhs[e] || 0) + ' 右 ' + (rhs[e] || 0) + ' [' + b.L.join('+') + ' → ' + b.R.join('+') + ']');
    if (!b.tip && !b.exp) push('BALQ', '#' + i + ' 无解析/提示');
  });
  note.balq = BQ.length;

  /* ---------- 2b. 题库里的 balance 题是否都指向存在的配平题 ---------- */
  const balIds = new Set(BQ.map((b, i) => 'b' + (i + 1)));
  QB.filter(q => q.type === 'balance').forEach(q => { if (q.bi !== undefined && !(q.bi >= 0 && q.bi < BQ.length)) push('QB', q.id + ' 配平题索引越界 ' + q.bi); });

  /* ---------- 3. 模板数据 ---------- */
  const tpl = { chem: NB.catalog.chem, phy: NB.catalog.phy };
  note.tpl = { chem: tpl.chem.length, phy: tpl.phy.length };
  for (const view of ['chem', 'phy']) {
    tpl[view].forEach((d, i) => {
      const tag = view + '#' + i + ' ' + (d.name || '(无名)');
      if (!d.name) push('TPL', tag + ' 无名称');
      if (!d.desc) push('TPL', tag + ' 无简介');
      if (!d.tag) push('TPL', tag + ' 无分组标签');
      if (!Array.isArray(d.steps) || d.steps.length < 3) push('TPL', tag + ' 步骤少于 3 个');
      else d.steps.forEach((s, k) => {
        if (!s.t || !String(s.t).trim()) push('TPL', tag + ' 第 ' + (k + 1) + ' 步无文案');
        if (typeof s.c !== 'function') push('TPL', tag + ' 第 ' + (k + 1) + ' 步无判定函数');
        if (/<[a-z]/i.test(String(s.t)) && !/^<b>|<b>/.test(String(s.t))) { /* 允许少量行内标签 */ }
      });
      if (typeof d.build !== 'function') push('TPL', tag + ' 无 build');
    });
  }
  // 名称重复
  for (const view of ['chem', 'phy']) {
    const seen = new Map();
    tpl[view].forEach((d, i) => {
      if (seen.has(d.name)) push('TPL', view + ' 模板重名：' + d.name + '（#' + seen.get(d.name) + ' 与 #' + i + '）');
      else seen.set(d.name, i);
    });
  }

  /* ---------- 4. 数值边界 ---------- */
  const num = (f, args, label) => {
    try { const r = f(...args); if (r && typeof r === 'object' && 'R' in r) { if (!isFinite(r.R)) push('NUM', label + ' R 非有限 ' + r.R); } return r; }
    catch (e) { push('NUM', label + ' 抛异常 ' + e.message); }
  };
  A.preset('series', true);
  num(A.solveCircuit, [], 'solveCircuit/空');
  num(A.mfCalcA, [0, 0], 'mfCalcA/0');
  num(A.mfCalcB, [0, 0, 0], 'mfCalcB/0');
  num(A.suAt, ['kno3', -20], 'suAt/-20');
  num(A.suAt, ['kno3', 200], 'suAt/200');
  num(A.suFrac, ['nacl', 0], 'suFrac/0');

  /* ---------- 5. 性能：渲染与求解耗时 ---------- */
  const t0 = performance.now();
  for (let i = 0; i < 1; i++) A.solveCircuit();
  note.solve1 = +(performance.now() - t0).toFixed(2);
  const t1 = performance.now();
  for (let i = 0; i < 30; i++) A.renderPhy();
  note.renderPhy30 = +(performance.now() - t1).toFixed(1);
  const t2 = performance.now();
  for (let i = 0; i < 30; i++) { A.renderPhyInspector(); }
  note.inspector30 = +(performance.now() - t2).toFixed(1);
  const t3 = performance.now();
  for (let i = 0; i < 30; i++) A.renderChem();
  note.renderChem30 = +(performance.now() - t3).toFixed(1);

  /* ---------- 6. DOM 泄漏：反复切实验 ---------- */
  const n0 = document.querySelectorAll('*').length;
  for (let k = 0; k < 12; k++) { A.expStart('chem', k); A.expStart('phy', k); }
  const n1 = document.querySelectorAll('*').length;
  note.domNodes = { before: n0, after: n1, delta: n1 - n0 };
  if (n1 - n0 > 400) push('LEAK', '反复切实验后 DOM 节点数 +' + (n1 - n0));

  /* ---------- 7. 状态残留：切实验后旧器材是否清空 ---------- */
  A.expStart('chem', 0);
  const itemsA = S.C.items.length;
  A.expStart('phy', 0);
  const itemsB = S.C.items.length;
  note.chemItemsAfterSwitch = [itemsA, itemsB];
  if (itemsB > itemsA) push('STATE', '切到物理实验后化学器材未清空');

  /* ---------- 8. 判分自洽：正确答案满分、错答案零分 ---------- */
  let scOk = 0, scBad = 0;
  QB.forEach(q => {
    let right = null, wrong = null;
    if (q.type === 'choice') { right = q.a; wrong = (q.a + 1) % q.opts.length; }
    else if (q.type === 'mul') { right = q.a.slice(); wrong = q.opts.map((_, k) => k).filter(k => q.a.indexOf(k) < 0); if (!wrong.length) wrong = [0]; }
    else if (q.type === 'judge') { right = q.a; wrong = !q.a; }
    else if (q.type === 'calc') { right = q.a; wrong = q.a + Math.max(q.tol * 6, 0.5); }
    else if (q.type === 'fill') { right = q.a.map(x => x[0]); wrong = q.a.map(() => '不存在的答案zzz'); }
    else if (q.type === 'exp') { right = (q.keys || []).slice(0, q.need || 1).map(k => k[0]).join(' '); wrong = '完全无关的回答qqq'; }
    else if (q.type === 'balance') {
      const b = q.bl || {};
      right = (b.ans || []).join(',');
      wrong = (b.ans || []).map((v, i) => (i === 0 ? v + 3 : v)).join(',');
    }
    if (right === null) return;
    let r1 = -1, r2 = -1;
    try { r1 = A.qzScoreRate(q, right); } catch (e) { push('SCORE', q.id + ' 判正确答案抛异常 ' + e.message); }
    try { r2 = A.qzScoreRate(q, wrong); } catch (e) { push('SCORE', q.id + ' 判错误答案抛异常 ' + e.message); }
    if (r1 !== 1) { push('SCORE', q.id + '（' + q.type + '）正确答案得分率 ' + r1); scBad++; } else scOk++;
    if (r2 !== 0) push('SCORE', q.id + '（' + q.type + '）错误答案得分率 ' + r2);
  });
  note.scoreCheck = { full: scOk, bad: scBad, total: QB.length };

  /* ---------- 9. 抽题唯一性 ---------- */
  let dupPick = 0;
  for (let k = 0; k < 8; k++) {
    const p = A.qzGenerate({ sub: 'all', grade: 'all', ch: 'all', lv: 'all', count: 20 });
    if (!p) { push('POOL', 'qzGenerate 返回空'); break; }
    const ids2 = p.ids || [];
    if (new Set(ids2).size !== ids2.length) { dupPick++; push('POOL', '抽到的卷里有重复题 ' + ids2.join(',')); }
    if (p.ids.some(id => !QB.find(x => x.id === id))) push('POOL', '卷里出现题库不存在的 id');
  }
  note.dupPick = dupPick;

  /* ---------- 10. 物性单调性与区间 ---------- */
  const seq = [-10, 0, 20, 40, 60, 80, 100];
  const kv = seq.map(t => A.suAt('kno3', t));
  for (let i = 1; i < kv.length; i++) if (!(kv[i] > kv[i - 1])) push('NUM', 'KNO₃ 溶解度非单调升 @' + seq[i] + ' ℃: ' + kv[i - 1] + '→' + kv[i]);
  const ca = seq.map(t => A.suAt('caoh2', t));
  for (let i = 1; i < ca.length; i++) if (!(ca[i] < ca[i - 1])) push('NUM', 'Ca(OH)₂ 溶解度非单调降 @' + seq[i] + ' ℃');
  note.su = { kno3: kv.map(v => +v.toFixed(1)), caoh2: ca.map(v => +v.toFixed(4)) };

  return JSON.stringify({ bad, note });
})()`;

const rid = ++id;
ws.send(JSON.stringify({ id: rid, method: 'Runtime.evaluate', params: { expression: script, returnByValue: true, awaitPromise: true } }));
const res = await new Promise(r => {
  const h = ev => { const m = JSON.parse(ev.data); if (m.id === rid) { ws.removeEventListener('message', h); r(m); } };
  ws.addEventListener('message', h);
  setTimeout(() => r({ timeout: true }), 120000);
});
if (res.timeout) console.log('TIMEOUT');
else if (res.result && res.result.exceptionDetails) {
  console.log('EVAL EXC', JSON.stringify(res.result.exceptionDetails).slice(0, 700));
} else if (res.result && res.result.result && typeof res.result.result.value === 'string') {
  const o = JSON.parse(res.result.result.value);
  console.log('信息：', JSON.stringify(o.note, null, 1));
  console.log('--- 问题 ' + o.bad.length + ' 条 ---');
  o.bad.slice(0, 60).forEach(x => console.log('  ' + x));
} else console.log('EVAL', JSON.stringify(res.result || res).slice(0, 800));
console.log('--- 页面异常 ---');
console.log(exceps.length ? [...new Set(exceps)].join('\n') : '(none)');
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
