/* mkshot112.mjs — 截图：化学方程式配平练习面板（已配平 + 反馈） */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(260);
  A.balJump(4);                       /* P + O2 → P2O5 */
  A.balOpen();
  await sleep(400);
  const ins = Array.from(document.querySelectorAll('#bal-eq .bal-in'));
  ins.forEach((el, k) => { el.value = String(A.BALQ[4].ans[k]); el.dispatchEvent(new Event('input', { bubbles: true })); });
  document.getElementById('bal-check').click();
  await sleep(500);
  document.getElementById('bal-prog').textContent = '已配平 5 / 24';
  window.__shotReady = true;
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_112.html', page);
console.log('ok');
