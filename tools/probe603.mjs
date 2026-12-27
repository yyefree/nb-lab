/* probe603.mjs — v5.83 知识闯关 / 实验报告 自检
   node tools/probe603.mjs [url]  （默认 http://127.0.0.1:5199/） */
const url = process.argv[2] || 'http://127.0.0.1:5199/';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const logs = [];
const pending = new Map();
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    logs.push('EXC ' + ((d.exception && d.exception.description) || d.text));
  }
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
});
await new Promise(r => ws.addEventListener('open', r));
const send = (method, params = {}) => new Promise(r => {
  const rid = ++id;
  pending.set(rid, r);
  ws.send(JSON.stringify({ id: rid, method, params }));
  setTimeout(() => { if (pending.has(rid)) { pending.delete(rid); r({ error: 'timeout' }); } }, 15000);
});
await send('Runtime.enable');
await send('Page.enable');
const wait = ms => new Promise(r => setTimeout(r, ms));
await wait(3500);
await ev("try{localStorage.removeItem('nbQuest.v1')}catch(e){}; 1");
await ev('location.reload(); 1');
await wait(2800);

async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __err: r.exceptionDetails.exception?.description || r.exceptionDetails.text };
  return r.result ? r.result.value : r;
}
const ok = [], bad = [];
const check = (name, cond, extra = '') => (cond ? ok : bad).push(name + (extra ? ' · ' + extra : ''));

/* 1. 版本与 API */
const ver = await ev('NB.version');
check('页面启动', !!ver, ver);
const api = await ev('[!!NB.api.qsOpen,!!NB.api.qsOnDone,!!NB.api.QUESTS,!!NB.api.rpOpen,!!NB.api.rpMarkdown]');
check('闯关/报告 API 已挂载', Array.isArray(api) && api.every(Boolean), JSON.stringify(api));

/* 2. 关卡模板名全部存在 */
const miss = await ev(`(() => {
  const out = [];
  ['chem','phy'].forEach(sub => NB.api.QUESTS[sub].forEach(q => q.exps.forEach(n => {
    if (!NB.catalog[sub].some(e => e.name === n)) out.push(sub + '/' + n);
  })));
  return out;
})()`);
check('关卡实验模板全部命中', Array.isArray(miss) && miss.length === 0, miss && miss.join(' | '));

/* 3. 关卡习题池都有题 */
const emptyPool = await ev(`(() => NB.api.QUESTS.chem.concat(NB.api.QUESTS.phy).filter(q => !NB.api.QB.some(x => x.sub === q.id[0] === 'c' ? 'chem' : 'phy') || true).length)()`);
const poolChk = await ev(`(() => {
  const out = [];
  ['chem','phy'].forEach(sub => NB.api.QUESTS[sub].forEach(q => {
    const n = NB.api.QB.filter(x => x.sub === sub && (x.type === 'choice' || x.type === 'judge') && q.quiz.includes(x.ch)).length;
    if (!n) out.push(q.id + ':' + q.name);
  }));
  return out;
})()`);
check('每关都有配套习题', Array.isArray(poolChk) && poolChk.length === 0, poolChk && poolChk.join(' | '));

/* 4. 打开闯关面板 */
await ev('NB.api.qsOpen("chem"); 1');
await wait(300);
const qsTxt = await ev(`(() => {
  const b = document.getElementById('qs-body');
  return { on: document.getElementById('qs-mask').classList.contains('on'), cards: document.querySelectorAll('#qs-body .qs-card').length,
    len: b.textContent.length, stat: document.getElementById('qs-stat').textContent, first: (b.querySelector('.qs-tt h4')||{}).textContent || '' };
})()`);
check('闯关面板渲染 8 关化学', qsTxt && qsTxt.on && qsTxt.cards === 8, JSON.stringify(qsTxt));

/* 5. 第 1 关展开 → 有实验与练习 */
await ev('document.querySelector("#qs-body .qs-head").click(); 1');
await wait(250);
const detail = await ev(`(() => ({ exps: document.querySelectorAll('#qs-body .qs-exp').length, qs: document.querySelectorAll('#qs-body .qs-q').length,
  opts: document.querySelectorAll('#qs-body .qs-opt').length, goes: document.querySelectorAll('#qs-body .qs-go').length }))()`);
check('关卡详情含 4 实验 + 2 题', detail && detail.exps === 4 && detail.qs === 2 && detail.opts > 4, JSON.stringify(detail));

/* 6. 答题：直接用 qsDraw 拿到本关抽到的题与答案，填进 QS.ans 后点提交 */
const answered = await ev(`(() => {
  const qs = NB.api.QS, q = NB.api.QUESTS.chem[0];
  const items = NB.api.qsDraw('chem', q);
  if (!qs.ans['c1']) qs.ans['c1'] = {};
  items.forEach(it => { qs.ans['c1'][it.id] = it.a; });
  NB.api.qsRender();
  return items.map(it => it.id + '=' + it.a);
})()`);
await wait(200);
const submitRes = await ev(`(() => {
  const btn = document.querySelector('#qs-body .qs-sub');
  if (!btn) return { nobtn: true, html: document.getElementById('qs-body').innerHTML.slice(0, 260) };
  btn.click();
  return { clicked: true };
})()`);
await wait(250);
const afterSubmit = await ev(`(() => ({ pass: !!document.querySelector('#qs-body .qs-pass'), quiz: !!NB.api.QS.quiz.c1 || !!NB.api.QS.quiz['c1'],
  res: JSON.parse(JSON.stringify(NB.api.QS.res.c1 || null)) }))()`);
check('答对后练习判定全对', !!(afterSubmit && afterSubmit.res && afterSubmit.res.ok), JSON.stringify(afterSubmit));

/* 7. 打勾：模拟 c1 的 4 个实验完成 → 第 1 关通关、第 2 关解锁 */
const clear = await ev(`(() => {
  NB.api.QUESTS.chem[0].exps.forEach(n => NB.api.qsOnDone({ name: n }));
  return { cleared: NB.api.qsCleared('chem', NB.api.QUESTS.chem[0]), s0: NB.api.qsState('chem',0), s1: NB.api.qsState('chem',1),
    pg: NB.api.qsProgress('chem'), btn: document.getElementById('chem-quest').textContent };
})()`);
check('实验做完+练习全对 → 通关并解锁下一关', clear && clear.cleared && clear.s0 === 'cleared' && clear.s1 === 'doing', JSON.stringify(clear));

/* 8. 进度落盘 localStorage */
const saved = await ev(`(() => { try { return localStorage.getItem('nbQuest.v1').length; } catch (e) { return -1; } })()`);
check('闯关进度已写入本机', typeof saved === 'number' && saved > 10, String(saved));

/* 9. 关闭闯关；开始一个实验再打开报告 */
await ev('NB.api.qsClose(); NB.api.expStart("chem", 0); 1');
await wait(900);
const rep = await ev(`(() => { NB.api.rpOpen('chem');
  const b = document.getElementById('rp-body');
  return { on: document.getElementById('rp-mask').classList.contains('on'), len: b.textContent.length,
    sec: ['一、实验目的','二、实验器材','三、实验步骤','四、现象记录','五、结论'].filter(s => b.textContent.includes(s)).length,
    rows: b.querySelectorAll('.rp-t tr').length, name: document.getElementById('rp-name').textContent };
})()`);
check('实验报告五个板块齐全', rep && rep.on && rep.sec === 5, JSON.stringify(rep));

/* 10. Markdown 输出 */
const md = await ev('NB.api.rpMarkdown().slice(0,120)');
check('Markdown 导出可用', typeof md === 'string' && md.includes('# 实验报告'), String(md).slice(0, 60));

/* 11. 物理侧关卡与报告 */
await ev('NB.api.qsOpen("phy"); 1');
await wait(250);
const phyQs = await ev(`(() => ({ cards: document.querySelectorAll('#qs-body .qs-card').length, stat: document.getElementById('qs-stat').textContent }))()`);
check('物理闯关 5 关', phyQs && phyQs.cards === 5, JSON.stringify(phyQs));
await ev('NB.api.qsClose(); NB.api.rpClose(); 1');
await wait(150);

/* 12. 顶栏按钮可点（宽屏直接点；按钮被收进「更多 ⋯」面板时，先展开面板再量） */
const inBar = await ev(`(function(){ const b=document.getElementById('chem-report'); return !!b.offsetWidth; })()`);
if (!inBar) await ev("(function(){ const m=document.getElementById('act-more'); if (m && !m.hidden) m.click(); return 1; })()");
await wait(200);
const btnRect = await ev(`(() => { const b = document.getElementById('chem-report').getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), inBar: ${inBar} }; })()`);
check('顶栏「报告」按钮可点尺寸 ≥36（含 ⋯ 面板内）', btnRect && btnRect.h >= 36, JSON.stringify(btnRect));
await ev("(function(){ const pop=document.getElementById('act-pop'); if (pop) pop.hidden = true; return 1; })()");

console.log('\n== 通过 ==');
ok.forEach(s => console.log('  ✓ ' + s));
if (bad.length) { console.log('\n== 失败 =='); bad.forEach(s => console.log('  ✗ ' + s)); }
console.log('\n页面异常：' + (logs.length ? '\n' + logs.join('\n') : '0'));
console.log('RESULT=' + (bad.length ? 'FAIL' : 'PASS') + '  通过 ' + ok.length + ' / ' + (ok.length + bad.length));
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
process.exit(0);

