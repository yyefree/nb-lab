/* mkprobe61 — v5.23 取证：新题型判分（填空/计算/探究）、按章节难度组卷、成绩多表导出、统计图、实验名持久化
   基于 dist 单文件注入 */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
window.__err = [];
window.addEventListener('error', e => window.__err.push(String(e.message) + ' @' + (e.filename||'').split('/').pop() + ':' + e.lineno));
window.addEventListener('unhandledrejection', e => window.__err.push('reject:' + e.reason));
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    /* ---- S1 题库结构 ---- */
    const cnt = t => A.QB.filter(q => q.type === t).length;
    out.s1 = {
      total: A.QB.length, fill: cnt('fill'), calc: cnt('calc'), exp: cnt('exp'),
      lv: [1, 2, 3].map(v => A.QB.filter(q => q.lv === v).length),
      chapters: A.qzChapters('chem', '初中').length,
      types: Object.keys(A.QZ_TYPE)
    };

    /* ---- S2 按章节 + 难度组卷 ---- */
    const p = A.qzGenerate({ sub: 'chem', grade: '初中', ch: '空气', lv: 'all', count: 5 });
    const qs = p.ids.map(id => A.QB.find(q => q.id === id));
    out.s2 = { n: p.ids.length, allAir: qs.every(q => q.ch === '空气'), title: p.title };
    const p2 = A.qzGenerate({ sub: 'chem', grade: 'all', ch: 'all', lv: 3, count: 6 });
    const qs2 = p2.ids.map(id => A.QB.find(q => q.id === id));
    out.s2.lv3 = { n: p2.ids.length, allLv3: qs2.every(q => q.lv === 3) };

    /* ---- S3 三种新题型判分 ---- */
    const f = A.QB.find(q => q.id === 'c62'), c = A.QB.find(q => q.id === 'c67'), e = A.QB.find(q => q.id === 'c71');
    out.s3 = {
      fillFull: A.qzScoreRate(f, ['氧气', 'H2']),
      fillHalf: A.qzScoreRate(f, ['O2', '']),
      fillWrong: A.qzScoreRate(f, ['空气', '空气']),
      calcWithUnit: A.qzScoreRate(c, '4.4 g'),
      calcRaw: A.qzScoreRate(c, '4.4'),
      calcOut: A.qzScoreRate(c, '4'),
      expFull: A.qzScoreRate(e, '把气体通入澄清石灰水，若石灰水变浑浊就是二氧化碳'),
      expHalf: A.qzScoreRate(e, '通入石灰水看看'),
      expNone: A.qzScoreRate(e, '不知道'),
      ansText: A.qzAnsText(f)
    };

    /* ---- S4 试卷界面：五种题型同卷，真实输入 + 提交判分 ---- */
    A.QZ.paper = {
      id: 'TP' + Date.now(), title: '探针 · 五题型混合卷', at: Date.now(),
      ids: ['c62', 'c67', 'c71', 'p68', 'c36', 'p5'], answers: {}, submitted: false, score: 0, max: 60
    };
    A.QZ.tab = 'paper';
    A.qzRender();
    await sleep(200);
    const paper = A.QZ.paper;
    const wrap = document.getElementById('qz-body');
    const inputs = {
      fillInputs: document.querySelectorAll('[data-qfill]').length,
      calcInputs: document.querySelectorAll('[data-qcalc]').length,
      expAreas: document.querySelectorAll('textarea[data-qexp]').length,
      radios: wrap.querySelectorAll('input[type="radio"]').length
    };
    /* 通过真实 DOM 事件作答：填空两空、计算填数带单位、探究写一段话、多选勾两个、判断点一个 */
    const fEls = Array.prototype.slice.call(document.querySelectorAll('[data-qfill]'));
    fEls.forEach((el, i) => { el.value = i === 0 ? 'O2' : 'H2'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    Array.prototype.slice.call(document.querySelectorAll('[data-qcalc]')).forEach(el => {
      const q = A.QB.find(x => x.id === el.dataset.qcalc);
      if (!q) return;
      el.value = String(q.a) + (q.unit ? ' ' + q.unit : '');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const tEl = document.querySelector('textarea[data-qexp]');
    if (tEl) { tEl.value = '通入澄清石灰水，若变浑浊则说明是二氧化碳'; tEl.dispatchEvent(new Event('input', { bubbles: true })); }
    const mulQs = wrap.querySelectorAll('.qz-opts.mul');
    if (mulQs.length) {
      const boxes = mulQs[0].querySelectorAll('input');
      [0, 1, 3].forEach(i => { if (boxes[i]) { boxes[i].checked = true; boxes[i].dispatchEvent(new Event('change', { bubbles: true })); } });
    }
    const judgeWrap = wrap.querySelector('.qz-opts.judge');
    if (judgeWrap) {
      const r = judgeWrap.querySelectorAll('input')[0];
      r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const typed = (paper.answers['c62'] || []).join('|') + ' / calc=' + paper.answers['c67'];
    /* 组卷页 / 题库页也要能渲染 */
    A.QZ.tab = 'gen'; A.qzRender();
    const gen = { chs: document.querySelectorAll('#qz-ch option').length, genBtn: !!document.getElementById('qz-gen') };
    A.QZ.tab = 'bank'; A.qzRender();
    const bank = {
      typeBtns: document.querySelectorAll('[data-qbtype]').length,
      items: document.querySelectorAll('.qz-bi').length,
      chOpts: document.querySelectorAll('#qz-bch option').length
    };
    A.QZ.tab = 'paper'; A.qzRender();
    await sleep(120);
    /* 提交 */
    document.getElementById('qz-submit').click();
    await sleep(250);
    const g = A.qzGrade(paper);
    out.typed = typed;
    out.s4 = Object.assign(inputs, {
      max: paper.max, score: paper.score, right: g.right, total: g.total,
      partBadges: document.querySelectorAll('.qz-q.ok').length,
      partial: document.querySelectorAll('.qz-q.part').length,
      bad: g.detail.filter(d => d.rate < 1).map(d => ({ id: d.id, t: d.q && d.q.type, rate: d.rate, mine: d.mine })),
      pages: { gen, bank }
    });

    /* ---- S5 班级 + 分布 + Excel 多表 ---- */
    const cls = A.clsAdd('探针班');
    A.clsAddStudents(cls.id, '甲,乙,丙');
    A.clsAssign(cls.id, A.qzGenerate({ sub: 'phy', grade: '初中', ch: 'all', lv: 'all', count: 10 }));
    const st = A.QZ.classes.find(x => x.id === cls.id);
    A.clsRecord(cls.id, st.students[0].id, 92);
    A.clsRecord(cls.id, st.students[1].id, 58);
    A.clsRecord(cls.id, st.students[2].id, 75);
    const dist = A.clsDist(cls.id);
    const xls = A.clsXLS(cls.id);
    out.s5 = {
      distTotal: dist.n, buckets: dist.buckets.map(b => b[0] + ':' + b[1]),
      xlsLen: xls.length,
      sheets: (xls.match(/<Worksheet /g) || []).length,
      hasSheets: ['成绩单', '作业统计', '分数分布'].every(n => xls.indexOf('ss:Name="' + n + '"') >= 0),
      hasNumCell: xls.indexOf('ss:Type="Number"') > 0,
      csvHeader: A.clsCSV(cls.id).split('\\r\\n')[0]
    };

    /* ---- S6 统计图确有内容 ---- */
    A.QZ.tab = 'cls'; A.QZ.clsSel = cls.id; A.qzRender();
    await sleep(300);
    const cvs = document.getElementById('qz-chart');
    let painted = 0;
    if (cvs) {
      const ctx = cvs.getContext('2d');
      const d = ctx.getImageData(0, 0, cvs.width, cvs.height).data;
      for (let i = 0; i < d.length; i += 4 * 97) if (d[i] > 60 || d[i + 1] > 60 || d[i + 2] > 90) painted++;
    }
    out.s6 = { canvas: !!cvs, w: cvs && cvs.width, h: cvs && cvs.height, paintedSamples: painted };

    /* ---- S7 实验名持久化 ---- */
    const before = document.getElementById('doc-title').textContent;
    A.docTitleSet('探针 · 溴水褪色');
    const after = document.getElementById('doc-title').textContent;
    const stored = localStorage.getItem('nbDocTitle.v1');
    out.s7 = { before, after, stored, get: A.docTitleGet() };

    out.ver = window.NB.version;
    out.apiKeys = Object.keys(A).length;
    out.err = window.__err.slice(0, 5);
    document.getElementById('T').textContent = JSON.stringify(out);
  } catch (ex) {
    document.getElementById('T').textContent = JSON.stringify({ fatal: String(ex && ex.stack || ex), err: window.__err });
  }
}, 900);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('probe61.html', html.replace('</body>', inject + '</body>'));
console.log('probe61.html 已生成');
