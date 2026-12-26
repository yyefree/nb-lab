/* mkprobe60 — 全量代码审查取证：固体称取 / 表格撤销 / 3D 隐藏时仍渲染 / 班级应交一致性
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
    /* ---- S1 固体称取：点固体试剂应弹出托盘天平 ---- */
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(300);
    const sIn = document.getElementById('chem-search');
    sIn.value = '锌'; sIn.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(250);
    const re = document.querySelector('#chem-reagents .reagent[data-sp="zn"]') || document.querySelector('#chem-reagents .reagent');
    out.s1 = { found: !!re, sp: re && re.dataset.sp };
    out.errBefore = window.__err.length;
    if (re) re.click();
    await sleep(400);
    const mask = document.querySelector('.weigh-mask');
    out.s1.mask = !!mask;
    out.s1.on = !!(mask && mask.classList.contains('on'));
    out.s1.errDelta = window.__err.length - out.errBefore;
    out.s1.err = window.__err.slice(0, 3);
    sIn.value = ''; sIn.dispatchEvent(new Event('input', { bubbles: true }));

    /* ---- S2 画布表格编辑能否撤销 ---- */
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(300);
    A.addTable(180, 120); A.syncTbLayer();
    await sleep(300);
    const cell = document.querySelector('.nbt-in[data-r="0"][data-c="0"]');
    out.s2 = { cell: !!cell };
    if (cell) {
      cell.value = '9.99';
      cell.dispatchEvent(new Event('input', { bubbles: true }));
      out.s2.wrote = S.TB.tables[0].cells[0][0];
      await sleep(1500);
      A.undo();
      await sleep(300);
      out.s2.afterUndo = S.TB.tables[0] ? String(S.TB.tables[0].cells[0][0]) : '(表格已不存在)';
      out.s2.tablesLen = S.TB.tables.length;
    }

    /* ---- S3 3D 循环在切到化学页后是否仍在跑 ---- */
    A.preset('series', true);
    await sleep(300);
    out.s3 = { on: A.phy3d.on(true) };
    await sleep(700);
    const f1 = A.phy3d.P3.stat.frames;
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(1200);
    const f2 = A.phy3d.P3.stat.frames;
    out.s3.hiddenDelta = f2 - f1;
    out.s3.fps = A.phy3d.stats().fps;
    out.s3.wires = S.P.wires.length;
    out.s3.parts = S.P.parts.length;
    A.phy3d.on(false);
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(200);

    /* ---- S4 班级：布置作业后再加学生，应交/总数是否一致 ---- */
    A.qzGenerate({ sub: 'phy', grade: '初中', count: 10 });
  A.clsAdd('审查测试班');
    const cid = A.QZ.classes[A.QZ.classes.length - 1].id;
    A.clsAddStudents(cid, '甲,乙');
    A.clsAssign(cid);
    A.clsAddStudents(cid, '丙');
    const cls = A.QZ.classes.find(c => c.id === cid);
    out.s4 = {
      assigns: cls.assigns.length,
      students: cls.students.length,
      recordsPerStu: cls.students.map(s => s.records.length),
      stats: A.clsStats().find(s => s.id === cid)
    };
    /* 记分后各生分数（应只落到各自那次作业） */
    cls.students.forEach((s, i) => A.clsRecord(cid, s.id, 90 - i * 10));
    out.s4.after = A.clsStats().find(s => s.id === cid);
    out.s4.csv = A.clsCSV(cid).split('\\r\\n').slice(0, 5);

    /* ---- S5 导线走向切换能否撤销 ---- */
    const w = S.P.wires[0];
    if (w) {
      w.route = 1; A.renderPhy(); await sleep(1500);
      w.route = 3; A.renderPhy(); await sleep(1500);
      A.undo(); await sleep(300);
      out.s5 = { setTo: [1, 3], afterUndo: (S.P.wires[0] || {}).route };
    }
    out.err = window.__err;
  } catch (e) { out.fatal = String(e && e.stack || e); out.err = window.__err; }
  document.getElementById('T').textContent = JSON.stringify(out);
}, 600);
</script>`;
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
html = html.replace('</body>', inject + '</body>');
fs.writeFileSync('_probe60.html', html);
console.log('_probe60.html 已生成');
