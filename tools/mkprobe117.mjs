/* mkprobe117.mjs — v5.69 探针：一氧化碳还原氧化铁（红棕色变黑 + 石灰水变浑浊） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(300);
    out.chemCount = NB.catalog.chem.length;
    out.ver = NB.version;
    out.hasCo = !!window.NB.state && !!A.sp ? !!A.sp('co') : null;

    const i = NB.catalog.chem.findIndex(e => e.name.indexOf('一氧化碳还原氧化铁') === 0);
    out.tpl = i;
    A.expStart('chem', i);
    await sleep(11000);
    const tube = S.C.items.filter(v => v.kind === 'tube')[0];
    const lime = S.C.items.filter(v => v.kind === 'tube')[1];
    out.a = {
      step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      heating: !!tube.heating,
      fe2o3Left: +(tube.solids.fe2o3 || 0).toFixed(2),
      fe: +(tube.solids.fepow || 0).toFixed(2),
      coLeft: +(tube.solutes.co || 0).toFixed(2),
      gasType: tube.gasType || null,
      lime: lime ? +(lime.precip.caco3p || 0).toFixed(2) : null,
      limeNote: lime && A.liquidStyle(lime) ? A.liquidStyle(lime).note : null
    };
    const lg = document.getElementById('chem-log');
    const txt = lg ? lg.textContent.replace(/\\s+/g, ' ') : '';
    out.log = txt.slice(-260);
    out.logHit = { eq: /Fe₂O₃/.test(txt), black: /黑色/.test(txt), gas: /石灰水/.test(txt) };

    /* 对照：只加热不通 CO，不反应 */
    S.C.items.length = 0; S.C.next = 1;
    const t2 = A.addItem('tube');
    t2.solids = { fe2o3: 4 };
    A.renderChem && A.renderChem();
    await sleep(2500);
    out.noCo = { fe: +(t2.solids.fepow || 0).toFixed(2), fe2o3: +(t2.solids.fe2o3 || 0).toFixed(2) };

    /* 气体药品库里能选到一氧化碳 */
    const panel = document.getElementById('chem-reagents');
    out.libHasCo = panel ? /一氧化碳/.test(panel.innerHTML) : null;
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe117.html', page);
console.log('ok');
