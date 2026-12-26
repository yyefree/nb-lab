/* mkshot43 — 试卷面板截图页：node tools/mkshot43.mjs paper|cls|bank */
import fs from 'fs';
const mode = process.argv[2] || 'paper';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const body = `
<script>
setTimeout(() => {
  const A = window.NB.api, QZ = A.QZ, QB = A.QB;
  const q = s => document.querySelector(s);
  try { localStorage.removeItem('nbQuiz.v1'); } catch (e) {}
  document.querySelector('[data-open="quiz"]').click();
  if ('${mode}' === 'paper') {
    A.qzGenerate({ sub: 'phy', grade: '初中', count: 10 });
    A.qzRender();
    const p = QZ.paper;
    p.ids.forEach((id, i) => {
      const it = QB.find(x => x.id === id);
      const wrong = it.type === 'judge' ? !it.a : (it.a + 1) % it.opts.length;
      A.qzAnswer(id, i < 3 ? wrong : it.a);
    });
    A.qzSubmit();
    A.qzRender();
    const b = q('#qz-body'); if (b) b.scrollTop = 0;
  } else if ('${mode}' === 'cls') {
    A.qzGenerate({ sub: 'phy', grade: '初中', count: 10 });
    const c = A.clsAdd('初三(2)班');
    A.clsAddStudents(c.id, '张三,李四,王五,赵六,孙七,周八');
    A.clsAssign(c.id);
    const sc = [92, 85, 78, 66, 58, null];
    c.students.forEach((s, i) => { if (sc[i] != null) A.clsRecord(c.id, s.id, sc[i]); });
    QZ.clsSel = c.id; QZ.tab = 'cls';
    A.qzRender();
  } else {
    QZ.tab = 'bank';
    A.qzRender();
    const inp = q('#qz-search'); if (inp) { inp.value = '电流'; inp.dispatchEvent(new Event('input', { bubbles: true })); }
  }
}, 600);
</script>`;
html = html.replace('</body>', body + '</body>');
fs.writeFileSync('_shot43_' + mode + '.html', html);
console.log('_shot43_' + mode + '.html');
