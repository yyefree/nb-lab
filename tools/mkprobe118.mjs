/* mkprobe118.mjs — v5.70 探针：配平题并入题库与试卷（组卷 / 作答 / 自动判分 / 部分分） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    out.ver = NB.version;
    out.qb = A.QB.length;
    const bal = A.QB.filter(q => q.type === 'balance');
    out.balN = bal.length;
    out.balCh = bal.length ? bal[0].ch : null;
    out.firstQ = bal.length ? bal[0].q.slice(0, 46) : null;
    out.ansText = bal.length ? A.qzAnsText(bal[0]) : null;

    /* 1. 组卷：只抽配平章节 5 题 */
    const p = A.qzGenerate({ sub: 'chem', grade: '初中', ch: '化学方程式配平', lv: 'all', count: 5 });
    out.gen = p ? { title: p.title, ids: p.ids.slice(), max: p.max, allBal: p.ids.every(id => {
      const q = A.QB.find(x => x.id === id); return q && q.type === 'balance';
    }) } : null;

    /* 2. 全对 → 100 */
    p.ids.forEach(id => { const q = A.QB.find(x => x.id === id); A.qzAnswer(id, q.bl.ans.slice()); });
    let g = A.qzSubmit();
    out.exact = { score: g.score, max: g.max, right: g.right };

    /* 3. 比例正确但不最简（乘 3）→ 每题 5 分 */
    A.QZ.paper.submitted = false; A.QZ.paper.answers = {};
    p.ids.forEach(id => { const q = A.QB.find(x => x.id === id); A.qzAnswer(id, q.bl.ans.map(v => v * 3)); });
    g = A.qzGrade(A.QZ.paper);
    out.prop = { score: g.score, max: g.max, rates: g.detail.map(d => d.rate) };

    /* 4. 系数错乱 → 0 */
    A.QZ.paper.answers = {};
    p.ids.forEach(id => { const q = A.QB.find(x => x.id === id); const bad = q.bl.ans.slice(); bad[0] = bad[0] + 1; A.qzAnswer(id, bad); });
    g = A.qzGrade(A.QZ.paper);
    out.bad = { score: g.score, rates: g.detail.map(d => d.rate) };

    /* 5. 空着 → 0 */
    A.QZ.paper.answers = {};
    g = A.qzGrade(A.QZ.paper);
    out.empty = { score: g.score, rates: g.detail.map(d => d.rate) };

    /* 6. 界面：题库筛配平题 24 道 + 试卷里出现系数框 */
    A.qzOpen('bank');
    await sleep(400);
    const seg = document.querySelector('[data-qbseg="type"]');
    out.typeSegHasBal = seg ? /配平/.test(seg.textContent) : null;
    A.QZ.btype = 'balance'; A.qzRender();
    await sleep(300);
    out.bankRows = document.querySelectorAll('#qz-body .qz-bi').length;
    out.chip = document.querySelector('#qz-meta') ? /配平\\s*24/.test(document.querySelector('#qz-meta').textContent) : null;

    /* 7. 回到试卷页，未提交时应有系数框 */
    A.QZ.paper.submitted = false; A.QZ.paper.answers = {};
    A.qzOpen('paper');
    await sleep(400);
    out.boxes = document.querySelectorAll('#qz-body .qz-bal-in').length;
    const b0 = document.querySelectorAll('#qz-body .qz-bal-in');
    const q0 = A.QB.find(x => x.id === A.QZ.paper.ids[0]);
    if (b0.length) {
      b0.forEach((el, i) => { el.value = String(q0.bl.ans[i]); el.dispatchEvent(new Event('input', { bubbles: true })); });
      await sleep(200);
      out.inputArr = A.QZ.paper.answers[q0.id];
    }
    A.qzClose();
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe118.html', page);
console.log('ok');
