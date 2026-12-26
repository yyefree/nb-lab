/* mkprobe53 — 习题试卷与班级管理 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const early = `<script>window.__err = []; window.addEventListener('error', e => window.__err.push(String(e.message || e.error)));</script>`;
const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const q = s => document.querySelector(s);
  const qa = s => Array.from(document.querySelectorAll(s));
  try {
    const A = window.NB.api, QZ = A.QZ, QB = A.QB;
    /* ① 打开面板 */
    document.querySelector('[data-open="quiz"]').click();
    await sleep(300);
    out.open = {
      on: q('#qz-mask').classList.contains('on'),
      tabs: qa('#qz-tabs button').length,
      chips: qa('#qz-meta .qz-chip').length,
      bankCount: QB.length,
      chem: A.QZ ? QB.filter(x => x.sub === 'chem').length : 0,
      phy: QB.filter(x => x.sub === 'phy').length
    };

    /* ② 组卷：物理 初中 10 题 */
    q('[data-qsub="phy"]').click(); await sleep(120);
    q('[data-qgrade="初中"]').click(); await sleep(120);
    q('[data-qcount="10"]').click(); await sleep(120);
    q('#qz-gen').click(); await sleep(300);
    const p1 = QZ.paper;
    out.gen = {
      tab: QZ.tab, n: p1 ? p1.ids.length : 0, max: p1 ? p1.max : 0,
      domQ: qa('.qz-q').length, opts: qa('.qz-opts label').length,
      allPhy: p1 ? p1.ids.every(id => (QB.find(x => x.id === id) || {}).sub === 'phy') : false
    };

    /* ③ 全答对 → 提交 → 满分（新题型各自填对） */
    const rightAns = it => it.type === 'fill' ? it.a.map(x => x[0])
      : it.type === 'calc' ? String(it.a)
        : it.type === 'exp' ? it.keys.map(k => k[0]).join('，')
          : it.a;
    p1.ids.forEach(id => { const it = QB.find(x => x.id === id); if (it) A.qzAnswer(id, rightAns(it)); });
    A.qzSubmit(); A.qzRender(); await sleep(250);
    out.full = {
      score: QZ.paper.score, max: QZ.paper.max, submitted: QZ.paper.submitted,
      okDom: qa('.qz-q.ok').length, badDom: qa('.qz-q.bad').length,
      scoreTxt: (q('.qz-score') || {}).textContent, expDom: qa('.qz-exp').length
    };

    /* ④ 保存到我的试卷 */
    A.qzSavePaper(); A.qzRender(); await sleep(200);
    out.save = { papers: QZ.papers.length, title: QZ.papers[0] && QZ.papers[0].title };

    /* ⑤ 换一份并全答错 → 0 分 */
    A.qzGenerate({ sub: 'chem', grade: '初中', count: 5 }); A.qzRender(); await sleep(250);
    const p2 = QZ.paper;
    p2.ids.forEach(id => {
      const it = QB.find(x => x.id === id);
      if (!it) return;
      const wrong = it.type === 'judge' ? !it.a
        : it.type === 'choice' ? (it.a + 1) % it.opts.length
          : it.type === 'mul' ? [(it.a[0] + 1) % it.opts.length]
            : it.type === 'fill' ? (it.blanks || []).map(() => '错误答案')
              : it.type === 'calc' ? String(it.a + (it.tol || 0.02) * 100 + 1)
                : '完全不相干的回答';
      A.qzAnswer(id, wrong);
    });
    const g2 = A.qzGrade();
    A.qzSubmit(); A.qzRender(); await sleep(200);
    out.wrong = { n: p2.ids.length, score: g2.score, right: g2.right, max: g2.max };

    /* ⑥ 题库 tab + 搜索 */
    q('[data-qt="bank"]').click(); await sleep(250);
    const bankAll = qa('.qz-bi').length;
    const inp = q('#qz-search');
    inp.value = '石灰水'; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(250);
    out.bank = { all: bankAll, filtered: qa('.qz-bi').length, hasExp: qa('.qz-bi .qz-exp').length > 0 };
    inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(200);

    /* ⑦ 班级：新建 + 加 3 名学生 */
    q('[data-qt="cls"]').click(); await sleep(200);
    const nameInp = q('#qz-cls-name');
    nameInp.value = '初三(2)班';
    q('#qz-cls-add').click(); await sleep(250);
    const c = QZ.classes[0];
    const sInp = q('#qz-stu-names');
    sInp.value = '张三,李四、王五';
    q('#qz-stu-add').click(); await sleep(300);
    out.cls = { classes: QZ.classes.length, name: c.name, students: c.students.length, names: c.students.map(s => s.name), rows: qa('.qz-stable .qz-tr').length };

    /* ⑧ 布置作业 + 录分 → 平均分 */
    A.clsAssign(c.id); A.qzRender(); await sleep(220);
    out.assignBtn = (() => { const b = q('#qz-assign'); return b ? { dis: b.disabled, cls: b.className, bg: getComputedStyle(b).backgroundColor, op: getComputedStyle(b).opacity } : null; })();
    out.assign = {
      assigns: c.assigns.length,
      recs: c.students.map(s => s.records.length),
      pendDom: qa('.qz-pend').length
    };
    A.clsRecord(c.id, c.students[0].id, 90);
    A.clsRecord(c.id, c.students[1].id, 60);
    A.qzRender(); await sleep(220);
    const st = A.clsStats()[0];
    out.record = { done: st.done, total: st.total, avg: st.avg == null ? null : +st.avg.toFixed(3), trTxt: (qa('.qz-stable .qz-tr')[0] || {}).textContent };

    /* ⑨ 持久化 + 我的试卷可打开 */
    out.persist = { key: !!localStorage.getItem('nbQuiz.v1'), papers: QZ.papers.length };
    q('[data-qt="mine"]').click(); await sleep(200);
    const openBtn = q('[data-qopen]');
    const pid = openBtn && openBtn.dataset.qopen;
    if (pid) { A.qzLoadPaper(pid); A.qzRender(); await sleep(200); }
    out.reopen = { loaded: QZ.paper && QZ.paper.id === pid, domQ: qa('.qz-q').length, submitted: QZ.paper && QZ.paper.submitted };

    /* ⑩ 关闭 */
    q('#qz-close').click(); await sleep(150);
    out.close = { on: q('#qz-mask').classList.contains('on') };
    out.ver = window.NB.version;
    out.errs = window.__err || [];
  } catch (e) { out.errs = (window.__err || []).concat([String(e && e.stack || e)]); }
  const pre = document.createElement('pre'); pre.id = 'T';
  pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 1500);
</script>
`;
html = html.replace('<head>', '<head>' + early);
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe53.html', html);
console.log('probe53 ok');
