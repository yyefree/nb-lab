/* mkshot119.mjs — v5.70 配平题试卷截图 */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  A.qzGenerate({ sub: 'chem', grade: '初中', ch: '化学方程式配平', lv: 'all', count: 5 });
  A.qzOpen('paper');
  await sleep(900);
  /* 前 3 题填对、第 4 题只填非最简、第 5 题留空，提交后展示判分 */
  const ids = A.QZ.paper.ids;
  for (let i = 0; i < 3; i++) {
    const q = A.QB.find(x => x.id === ids[i]);
    A.qzAnswer(ids[i], q.bl.ans.slice());
  }
  const q4 = A.QB.find(x => x.id === ids[3]);
  A.qzAnswer(ids[3], q4.bl.ans.map(v => v * 2));
  A.qzSubmit();
  A.qzRender();
  await sleep(700);
  document.querySelector('#qz-body').scrollIntoView();
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_119.html', page);
console.log('ok');
