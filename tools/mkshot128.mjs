/* mkshot128.mjs — v5.75 截图：载入《饱和溶液的 ω》模板（烧杯底部剩食盐 + 资料面板 ③ 饱和 ω 块） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await sleep(600);
  const A = NB.api;
  const chem = NB.catalog.chem;
  const i = chem.findIndex(d => d.name.indexOf('饱和溶液的 ω') === 0);
  A.expStart('chem', i);
  await sleep(1400);
  const body = document.getElementById('kb-body');
  const sel = body.querySelector('#mf-c-id');
  if (sel) { sel.value = 'nacl'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
  const t = body.querySelector('#mf-c-t');
  if (t) { t.value = 20; t.dispatchEvent(new Event('input', { bubbles: true })); }
  const c = body.querySelector('#mf-c-out');
  if (c && c.scrollIntoView) c.scrollIntoView({ block: 'center' });
  await sleep(1200);
})();
`;
const page = dist.replace('</body>', `<script>${js}</script>\n</body>`);
fs.writeFileSync('_shot_128.html', page);
console.log('ok');
