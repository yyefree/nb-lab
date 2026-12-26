/* mkshot_v523 — 截图：①五题型混合卷判分后 ②班级页统计图与 Excel 多表入口 */
import fs from 'fs';
const base = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const paper = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const A = window.NB.api;
  A.qzOpen('paper');
  await sleep(300);
  A.QZ.paper = { id: 'S' + Date.now(), title: '化学 · 初中 · 混合题型 · 6 题', at: Date.now(),
    ids: ['c62', 'c67', 'c71', 'c61', 'c36', 'p61'], answers: {}, submitted: false, score: 0, max: 60 };
  A.qzRender();
  await sleep(250);
  A.qzAnswer('c62', ['O2', 'H2']);
  A.qzAnswer('c67', '4.4 g');
  A.qzAnswer('c71', '通入澄清石灰水，若变浑浊则说明是二氧化碳');
  A.qzAnswer('c61', ['空气']);           /* 故意答错 */
  A.qzAnswer('c36', [0, 1, 3]);
  A.qzAnswer('p61', ['220']);
  A.qzSubmit();
  A.qzRender();
  await sleep(400);
}, 600);
</script>`;

const cls = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const A = window.NB.api;
  A.qzOpen('cls');
  await sleep(250);
  const c = A.clsAdd('初三(2)班') || (A.QZ.classes[0]);
  A.clsAddStudents(c.id, '张三,李四,王五,赵六,钱七');
  const p = A.qzGenerate({ sub: 'phy', grade: '初中', ch: 'all', lv: 'all', count: 10 });
  const a1 = A.clsAssign(c.id, p);
  const p2 = A.qzGenerate({ sub: 'chem', grade: '初中', ch: 'all', lv: 'all', count: 10 });
  A.clsAssign(c.id, p2);
  const st = A.QZ.classes.find(x => x.id === c.id);
  st.students.forEach((s, i) => {
    A.clsRecord(c.id, s.id, [92, 58, 75, 88, 64][i], a1.id);
    A.clsRecord(c.id, s.id, [86, 71, 79, 95, 52][i], st.assigns[1].id);
  });
  A.QZ.clsSel = c.id;
  A.QZ.tab = 'cls';
  A.qzRender();
  await sleep(500);
}, 600);
</script>`;

fs.writeFileSync('_shot_a.html', base.replace('</body>', paper + '</body>'));
fs.writeFileSync('_shot_b.html', base.replace('</body>', cls + '</body>'));
console.log('_shot_a.html / _shot_b.html 已生成');
