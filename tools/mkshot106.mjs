/* mkshot106.mjs — 截图：托盘天平 + 质量守恒模板（铁钉/硫酸铜），已称两次 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(260);
  const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('质量守恒定律：铁钉') === 0);
  A.expStart('chem', i1);
  await sleep(1400);
  const bl = S.C.items.find(v => v.kind === 'balance');
  const weigh = async () => {
    S.C.sel = bl.id; A.renderChem(); A.renderInspector(); await sleep(200);
    const b = document.querySelector('#chem-inspector button[data-act="weigh"]');
    if (b) b.click();
    await sleep(1400);
  };
  await weigh(); await weigh();
  S.C.sel = bl.id; A.renderChem(); A.renderInspector();
  await sleep(600);
  window.__shotReady = true;
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_106.html', page);
console.log('ok');