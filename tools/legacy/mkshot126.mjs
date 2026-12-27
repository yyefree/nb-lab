/* mkshot126.mjs — v5.74 截图一：资料面板「质量分数」计算器（5 g + 40 mL → 11.1%） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const A = NB.api;
  document.getElementById('kb-modal').classList.add('on');
  A.kbShow('frac');
  await sleep(300);
  const body = document.getElementById('kb-body');
  const fire = (sel, val) => {
    const el = body.querySelector(sel);
    if (!el) return;
    el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  fire('#mf-a-m', 5); fire('#mf-a-v', 40);
  fire('#mf-b-m', 100); fire('#mf-b-p', 20); fire('#mf-b-add', 100);
  await sleep(800);
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_126.html', page);
console.log('ok');
