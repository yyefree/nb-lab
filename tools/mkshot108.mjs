/* mkshot108.mjs — 截图：铁生锈条件三支试管（水/食盐水已生锈） */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.querySelector('.tab[data-view="chem"]').click();
  await sleep(260);
  const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('铁生锈的条件') === 0);
  A.expStart('chem', i1);
  await sleep(1200);
  const T = n => S.C.items.filter(v => v.na === n);
  A.addReagent(T('水')[0], 'h2o');
  A.addReagent(T('食盐水')[0], 'h2o');
  A.addReagent(T('食盐水')[0], 'nacl', 2);
  await sleep(9000);
  S.C.sel = null; A.renderChem(); A.renderInspector();
  await sleep(400);
  window.__shotReady = true;
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_108.html', page);
console.log('ok');