/* mkprobe105.mjs — v5.63 探针：托盘天平 / 质量守恒两个模板 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  const weigh = async id => {
    S.C.sel = id; A.renderChem(); A.renderInspector(); await sleep(120);
    const b = document.querySelector('#chem-inspector button[data-act="weigh"]');
    if (!b) return false;
    b.click(); await sleep(1500);
    return true;
  };
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(300);
    out.chemCount = NB.catalog.chem.length;
    out.tools = document.querySelectorAll('#chem-tools .tool').length;

    /* —— 1. 模板一：铁钉 + 硫酸铜，两次称量相等 —— */
    const i1 = NB.catalog.chem.findIndex(e => e.name.indexOf('质量守恒定律：铁钉') === 0);
    out.tpl1 = i1;
    A.expStart('chem', i1); await sleep(1400);
    const bl = find('balance')[0], fl = find('flask')[0];
    out.t1a = { bl: !!bl, flask: !!fl, reading: bl ? A.balanceReading(bl) : null, step: S.EXP ? S.EXP.step : -1 };
    out.t1b = { clicked: await weigh(bl.id), reads: bl.reads, step: S.EXP ? S.EXP.step : -1 };
    await sleep(1200);
    out.t1c = { step: S.EXP ? S.EXP.step : -1, hasFe: !!(fl.solids && fl.solids.fe),
      cuPrecip: fl.precip ? +(fl.precip.cu || 0).toFixed(2) : null, mLoss: fl.mLoss };
    await weigh(bl.id); await sleep(1600);
    out.t1d = { reads: bl.reads, equal: bl.reads.length >= 2 && Math.abs(bl.reads[0] - bl.reads[1]) < 0.15,
      step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };

    /* —— 2. 模板二：敞口产气，第二次示数变小 —— */
    const i2 = NB.catalog.chem.findIndex(e => e.name.indexOf('敞口容器') === 0);
    out.tpl2 = i2;
    A.expStart('chem', i2); await sleep(1400);
    const bl2 = find('balance')[0], fl2 = find('flask')[0];
    await weigh(bl2.id);
    A.addReagent(fl2, 'hcl'); await sleep(1800);
    out.t2a = { step: S.EXP ? S.EXP.step : -1, gasVented: fl2.gasVented };
    await weigh(bl2.id); await sleep(1600);
    out.t2b = { reads: bl2.reads, vented: fl2.gasVented, smaller: !!(fl2.gasVented > 0.5),
      step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };

    /* —— 3. 天平不能倒药 —— */
    out.guard = A.addReagent(find('balance')[0], 'water');
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe105.html', page);
console.log('probe105.html ok');
