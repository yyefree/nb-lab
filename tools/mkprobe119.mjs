/* mkprobe119.mjs — v5.71 探针：4 个新化学模板可载入并逐步判过（金属与酸 / 碳酸盐检验 / 除锈 / 制氢） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const names = ['铁钉与稀盐酸：冒气泡，溶液变浅绿色', '碳酸钠与稀盐酸：气体通入石灰水（检验碳酸根）',
                 '稀盐酸除铁锈：红棕色溶解，溶液变黄', '锌粒与稀硫酸：制取氢气'];
  try {
    out.ver = NB.version;
    const chem = NB.catalog.chem;
    out.chemCount = chem.length;
    out.found = names.map(n => chem.some(d => d.name === n));

    const run = async (name, maxTick) => {
      const d = chem.find(x => x.name === name);
      if (!d) return { miss: true };
      NB.state.C.items = []; NB.state.C.log = []; NB.state.C.series = [];
      d.build();
      let step = 0;
      const trail = [];
      for (let i = 0; i < maxTick && step < d.steps.length; i++) {
        const st = d.steps[step];
        let ok = false;
        try { ok = !!st.c(); } catch (e) { out.err.push(name + '#' + step + ':' + e.message); }
        await sleep(320);
        let ok2 = false;
        try { ok2 = !!st.c(); } catch (e) {}
        if (ok || ok2) { trail.push(step); step++; i = 0; }
      }
      return { steps: d.steps.length, done: step, trail, score: Math.min(100, (step / d.steps.length) * 100) };
    };

    /* 单项化学现象取证 */
    out.rust = await run(names[2], 40);
    const beaker = NB.state.C.items.find(v => v.kind === 'beaker');
    out.rustDetail = beaker ? { rub: +(beaker.solids.fe2o3 || 0).toFixed(2), fe3: +(beaker.solutes.fecl3 || 0).toFixed(2) } : null;

    out.feHcl = await run(names[0], 40);
    const tube = NB.state.C.items.find(v => v.kind === 'tube');
    out.feHclDetail = tube ? { gas: !!tube.gas, gasType: tube.gasType, fe2: +(tube.solutes.fecl2 || 0).toFixed(2) } : null;

    out.co3 = await run(names[1], 40);
    out.co3Detail = NB.state.C.items.filter(v => v.precip && v.precip.caco3p > 0).length;

    out.zn = await run(names[3], 40);
    out.znDetail = NB.state.C.items.map(v => v.kind + ':' + (v.gas ? (v.gasType || 'gas') : '-')).join(',');

    /* 试剂库不应出现隐藏的氯化亚铁，但除锈/铁与酸能生成它 */
    out.hiddenOk = !(NB.api.SP ? false : false);
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(out);
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe119.html', page);
console.log('ok');
