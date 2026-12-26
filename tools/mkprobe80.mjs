/* mkprobe80.mjs — v5.40 化学条件反应的模板探针：新模板能启动、能加热出气、燃烧步骤可判定 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(200);
    const list = NB.catalog.chem.map(e => e.name);
    out.chemCount = list.length;
    out.hasKMnO4 = list.indexOf('加热高锰酸钾制取氧气');
    out.hasMg = list.indexOf('镁条在氧气中燃烧');

    /* 启动「加热高锰酸钾制取氧气」 */
    A.expStart('chem', out.hasKMnO4);
    await sleep(2400);
    const t = S.C.items.find(v => v.kind === 'tube');
    const l = S.C.items.find(v => v.kind === 'lamp');
    out.tpl1 = { tube: !!t, kmno4: t ? +(t.solids.kmno4 || 0).toFixed(2) : 0, heating: t ? !!t.heating : false,
      gas: t ? !!t.gas : false, lamp: !!l, step: S.EXP ? S.EXP.step : -1, hasGJ: S.C.items.some(v => v.kind === 'gasjar') };

    /* 启动「镁条在氧气中燃烧」 */
    A.expStart('chem', out.hasMg);
    await sleep(2600);
    const t2 = S.C.items.find(v => v.kind === 'tube');
    out.tpl2 = { burning: t2 ? !!t2.burning : false, mgo: t2 ? +(t2.solids.mgo || 0).toFixed(2) : 0,
      step: S.EXP ? S.EXP.step : -1, flame: !!document.querySelector('.burn') };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe80.html', page);
console.log('probe80.html', (page.length / 1024).toFixed(1) + ' KB');
