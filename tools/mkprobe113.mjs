/* mkprobe113.mjs — v5.67 探针：碳的化学性质（木炭还原氧化铜 / 二氧化碳与水·石蕊变红再变紫） */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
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

    /* —— 1. 木炭还原氧化铜 —— */
    const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('木炭还原氧化铜') === 0);
    out.tpl1 = i1;
    A.expStart('chem', i1);
    await sleep(9000);
    { const lg = document.getElementById('chem-log'); out.log1 = lg ? lg.textContent.replace(/\s+/g, ' ').slice(-240) : null; }
    const tube1 = S.C.items.filter(v => v.kind === 'tube')[0];
    const tb1 = S.C.items.filter(v => v.kind === 'tube')[1];
    out.a = {
      step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      heating: !!tube1.heating, cu: +(tube1.solids.cu || 0).toFixed(2),
      carbonLeft: +(tube1.solids.carbon || 0).toFixed(2), cuoLeft: +(tube1.solids.cuo || 0).toFixed(2),
      gasType: tube1.gasType || null,
      lime: tb1 ? +(tb1.precip.caco3p || 0).toFixed(2) : null,
      limeCloudy: tb1 ? !!(A.liquidStyle(tb1) && /浑浊|沉淀/.test(A.liquidStyle(tb1).note || '')) : null
    };

    /* —— 2. 不加热就不反应（对照） —— */
    S.C.items.length = 0; S.C.next = 1;
    const t2 = A.addItem('tube'); A.addReagent(t2, 'cuo', 3); A.addReagent(t2, 'carbon', 1);
    A.renderChem ? A.renderChem() : null;
    await sleep(2500);
    out.noHeat = { cu: +(t2.solids.cu || 0).toFixed(2), fired: !!t2.fired };

    /* —— 3. 二氧化碳与水：石蕊变红，加热又变紫 —— */
    const i2 = NB.catalog.chem.findIndex(e => e.name.indexOf('二氧化碳与水') === 0);
    out.tpl2 = i2;
    A.expStart('chem', i2);
    await sleep(7000);
    const tb3 = S.C.items.filter(v => v.kind === 'tube')[0];
    const pRed = A.phOf(tb3);
    const stRed = tb3 ? A.liquidStyle(tb3) : null;
    out.bMid = { co2: +(tb3.solutes.co2 || 0).toFixed(2), ph: pRed ? pRed.ph : null,
      kind: pRed ? pRed.kind : null, note: stRed ? stRed.note : null,
      score: S.EXP ? S.EXP.score : -1, step: S.EXP ? S.EXP.step : -1 };
    await sleep(11000);
    const st2 = tb3 ? A.liquidStyle(tb3) : null;
    out.bEnd = { co2: +(tb3.solutes.co2 || 0).toFixed(2), carbGone: !!tb3.carbGone,
      temp: Math.round(tb3.temp || 0), note: st2 ? st2.note : null,
      ph: (A.phOf(tb3) || {}).ph, score: S.EXP ? S.EXP.score : -1, step: S.EXP ? S.EXP.step : -1 };
    const logTxt = document.getElementById('chem-log') ? document.getElementById('chem-log').textContent : '';
    out.logs = { carb: /碳酸不稳定|又变回紫色/.test(logTxt), reduce: /红色的铜|Cu₂O|Cu/.test(logTxt) };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe113.html', page);
console.log('ok');
