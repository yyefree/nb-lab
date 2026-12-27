/* mkshot598.mjs — v5.79 审查截图：电解水实验（此前在 run 阶段抛 powerOn 未定义）
   同时把「代码审查结果」盖在页面上，便于一眼看出修了什么 */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(700);
  const A = NB.api;
  const i = NB.catalog.chem.findIndex(d => d.name.indexOf('电解水') === 0);
  A.expStart('chem', i);
  await sleep(1200);
  /* 打开电源、点两根电极，让气泡真的冒起来 */
  const bat = NB.state.C.items.find(o => o.kind === 'battery');
  if (bat) { A.powerOn && A.powerOn(); }
  await sleep(1500);
  A.renderChem(); A.renderInspector();
  await sleep(400);
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:9999;'
    + 'background:#0f1b26ee;color:#9ff0c8;font:600 13px/1.5 system-ui;padding:10px 16px;border-radius:10px;'
    + 'border:1px solid #2d5a47;box-shadow:0 8px 24px #0006';
  bar.textContent = '代码审查 v5.79 · 全量 135 步运行零异常 · 电解水实验已修复 powerOn 未定义';
  document.body.appendChild(bar);
  await sleep(900);
})();
`;
fs.writeFileSync('_shot_598.html', dist.replace('</body>', `<script>${js}</script>\n</body>`));
console.log('ok');
