/* mkprobe109.mjs — v5.65 探针：金属活动性顺序两模板 + 容器内物料精细绘制 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const T = n => S.C.items.filter(v => v.na === n);
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(300);
    out.chemCount = NB.catalog.chem.length;

    /* —— 1. 铁 / 铜 / 银 置换验证 —— */
    const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('金属活动性顺序') === 0);
    out.tpl1 = i1;
    A.expStart('chem', i1);
    await sleep(6500);
    const fa = T('铁+硫酸铜')[0], cb = T('铜+硝酸银')[0], cc = T('铜+稀盐酸')[0];
    out.a = {
      step: S.EXP ? S.EXP.step : -1,
      fe: fa ? +(fa.solids.fe || 0).toFixed(2) : null,
      cuPrecip: fa ? +(fa.precip.cu || 0).toFixed(2) : null,
      ag: cb ? +(cb.solids.ag || 0).toFixed(2) : null,
      cuLeft: cc ? +(cc.solids.cu || 0).toFixed(2) : null,
      gasHcl: cc ? !!cc.gas : null,
      score: S.EXP ? S.EXP.score : -1
    };

    /* —— 2. 锌 / 铁 / 铜 与硫酸铜 —— */
    const i2 = NB.catalog.chem.findIndex(e => e.name.indexOf('锌、铁、铜') === 0);
    out.tpl2 = i2;
    A.expStart('chem', i2);
    await sleep(6500);
    const za = T('锌')[0], fb = T('铁')[0], cu = T('铜')[0];
    out.b = {
      step: S.EXP ? S.EXP.step : -1,
      znCu: za ? +(za.precip.cu || 0).toFixed(2) : null,
      feCu: fb ? +(fb.precip.cu || 0).toFixed(2) : null,
      cuCu: cu ? +(cu.precip.cu || 0).toFixed(2) : null,
      cuLeft: cu ? +(cu.solids.cu || 0).toFixed(2) : null,
      score: S.EXP ? S.EXP.score : -1
    };

    /* —— 3. 渲染：液面加深层 + 沉淀丘 + 铁钉 + 锈斑 —— */
    S.C.items.length = 0; S.C.next = 1;
    const t = A.addItem('tube'); A.addReagent(t, 'h2o'); A.addReagent(t, 'fe', 1);
    await sleep(4200);
    const html = document.getElementById('chem-svg').innerHTML;
    out.r = {
      liquidBotGrad: html.indexOf('gLiqBot') >= 0,
      rustColor: html.indexOf('#a4532a') >= 0,
      moundPath: /fill="#a4532a"/.test(html),
      rusted: +(t.rusted || 0).toFixed(2),
      fe2o3: +(t.solids.fe2o3 || 0).toFixed(2)
    };

    /* —— 4. 无固体时不应出现沉积层 —— */
    S.C.items.length = 0; S.C.next = 1;
    const t2 = A.addItem('beaker'); A.addReagent(t2, 'h2o');
    await sleep(500);
    const h2 = document.getElementById('chem-svg').innerHTML;
    out.nosolid = { hasRust: h2.indexOf('#a4532a') >= 0, hasLiq: h2.indexOf('gLiqBot') >= 0 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe109.html', page);
console.log('ok');

