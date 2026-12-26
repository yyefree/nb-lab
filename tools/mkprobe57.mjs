/* mkprobe57 — 整组并入（组合并） + 班级成绩 CSV 导出 */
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
  const A = window.NB.api, P = window.NB.state.P;
  try {
    /* ---------- 一、整组并入 ---------- */
    const tab = document.querySelector('.tab[data-view="phy"]'); if (tab) tab.click();
    await sleep(200);
    A.preset('series', true);
    await sleep(400);
    const ps = P.parts.slice(0, 4);
    const gA = A.groupNew(); ps.slice(0, 2).forEach(p => A.groupJoin(gA, p)); A.groupRename(gA, 'A组');
    const gB = A.groupNew(); ps.slice(2, 4).forEach(p => A.groupJoin(gB, p)); A.groupRename(gB, 'B组');
    A.renderPhy();
    out.twoGroups = { groups: P.groups.map(g => g.name + ':' + A.groupParts(g).length), I: +A.solveCircuit().battI.toFixed(4) };

    /* 属性卡上应出现「整组并入 X」按钮 */
    P.sel = ps[0].id; P.selMulti = []; A.renderPhy(); A.renderPhyInspector();
    await sleep(200);
    out.mergeBtn = qa('#phy-inspector [data-grp^="merge:"]').map(b => b.textContent.trim());

    /* 点「整组并入 B组」 */
    const mb = qa('#phy-inspector [data-grp^="merge:"]')[0];
    if (mb) mb.click();
    await sleep(300);
    out.merged = {
      groups: P.groups.map(g => g.name + ':' + A.groupParts(g).length),
      aGone: !P.groups.some(g => g.name === 'A组'),
      bMembers: P.groups.filter(g => g.name === 'B组').map(g => A.groupParts(g).length)[0],
      labels: qa('.gbox text').map(t => t.textContent),
      I: +A.solveCircuit().battI.toFixed(4),
      status: (q('#phy-status') || {}).textContent
    };
    /* 撤销：回到两组 */
    await sleep(1100);
    A.undo();
    await sleep(400);
    out.undoMerge = P.groups.map(g => g.name + ':' + A.groupParts(g).length);

    /* ---------- 二、班级成绩 CSV ---------- */
    A.qzOpen();
    await sleep(300);
    const ctab = q('[data-qt="cls"]'); if (ctab) ctab.click();
    await sleep(250);
    const c = A.clsAdd('初三(1)班');
    A.clsAddStudents(c.id, '张三,李四,王五');
    A.QZ.sub = 'phy'; A.QZ.grade = 'all'; A.QZ.count = 5;
    const paper = A.qzGenerate({ sub: 'phy', grade: 'all', count: 5 });
    await sleep(300);
    const asg = A.clsAssign(c.id, paper || A.QZ.paper);
    await sleep(200);
    out.assignDbg = { hasPaper: !!(paper || A.QZ.paper), asg: !!asg, recs: c.students.map(s => s.records.length) };
    const ids = c.students.map(s => s.id);
    A.clsRecord(c.id, ids[0], 90);
    A.clsRecord(c.id, ids[1], 60);
    A.qzClose();
    A.qzOpen();
    await sleep(300);
    q('[data-qt="cls"]').click();
    await sleep(250);
    const cRow = q('[data-qcls="' + c.id + '"]');
    if (cRow) cRow.click();
    await sleep(300);
    out.clsUI = {
      hasExportBtn: !!q('#qz-cls-export'),
      btnText: (q('#qz-cls-export') || {}).textContent,
      rows: qa('.qz-stable .qz-tr').length
    };
    const csv = A.clsCSV(c.id);
    const lines = csv.split('\\r\\n');
    out.csv = {
      header: lines[0],
      row1: lines[1],
      row2: lines[2],
      row3: lines[3],
      hasClassRow: csv.indexOf('班级,初三(1)班') >= 0,
      passLine: lines.filter(l => l.indexOf('及格率') === 0)[0],
      avgLine: lines.filter(l => l.indexOf('班级平均分') === 0)[0],
      maxLine: lines.filter(l => l.indexOf('最高分') === 0)[0],
      total: lines.length
    };
    /* 点导出：拦截 a.click 拿到文件名 */
    let dl = null;
    const origClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { dl = { name: this.download, href: String(this.href).slice(0, 5) }; };
    URL.createObjectURL = URL.createObjectURL || (() => 'blob:x');
    const eb = q('#qz-cls-export');
    if (eb) eb.click();
    await sleep(200);
    HTMLAnchorElement.prototype.click = origClick;
    out.download = dl;
    out.ver = window.NB.version;
    out.errs = window.__err || [];
  } catch (err) {
    out.fatal = String(err && err.stack || err);
  }
  const pre = document.createElement('pre'); pre.id = 'T'; pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 600);
</script>`;
html = html.replace('</head>', early + '</head>').replace('</body>', script + '</body>');
fs.writeFileSync('probe57.html', html);
console.log('probe57.html 已生成');
