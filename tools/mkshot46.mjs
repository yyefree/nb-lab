/* mkshot46 — 整组并入 / 班级成绩导出 截图页：node tools/mkshot46.mjs merge|export */
import fs from 'fs';
const mode = process.argv[2] || 'merge';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const body = `
<script>
setTimeout(() => {
  const A = window.NB.api, P = window.NB.state.P;
  const tab = document.querySelector('.tab[data-view="phy"]'); if (tab) tab.click();
  if ('${mode}' === 'export') {
    const c = A.clsAdd('初三(1)班');
    A.clsAddStudents(c.id, '张三,李四,王五,赵六');
    A.QZ.sub = 'phy'; A.QZ.grade = 'all'; A.QZ.count = 5;
    const p = A.qzGenerate({ sub: 'phy', grade: 'all', count: 5 });
    A.clsAssign(c.id, p);
    const ids = c.students.map(s => s.id);
    A.clsRecord(c.id, ids[0], 90); A.clsRecord(c.id, ids[1], 60); A.clsRecord(c.id, ids[2], 75);
    A.qzClose(); A.qzOpen();
    setTimeout(() => {
      const ct = document.querySelector('[data-qt="cls"]'); if (ct) ct.click();
      setTimeout(() => {
        const row = document.querySelector('[data-qcls="' + c.id + '"]'); if (row) row.click();
      }, 250);
    }, 300);
  } else {
    A.preset('series', true);
    setTimeout(() => {
      const ps = P.parts.slice(0, 4);
      const gA = A.groupNew(); ps.slice(0, 2).forEach(p => A.groupJoin(gA, p)); A.groupRename(gA, 'A组');
      const gB = A.groupNew(); ps.slice(2, 4).forEach(p => A.groupJoin(gB, p)); A.groupRename(gB, 'B组');
      P.sel = ps[0].id; P.selMulti = []; P.selWire = null;
      A.renderPhy(); A.renderPhyInspector();
      A.setStatus2('选中 A组 里的元件时，属性卡底部有「整组并入 B组」——两个组并成一个（一层）', true);
    }, 500);
  }
}, 600);
</script>`;
html = html.replace('</body>', body + '</body>');
fs.writeFileSync('_shot46_' + mode + '.html', html);
console.log('_shot46_' + mode + '.html');
