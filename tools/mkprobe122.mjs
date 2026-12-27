/* mkprobe122.mjs — v5.72 探针：4 个新化学模板可载入并逐步判过（中和 / 复分解三现象 / NH₄⁺ 检验 / Fe³⁺ KSCN） */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const names = ['酸碱中和：酚酞由红变无色', '复分解反应的条件：沉淀、气体、水',
                 '铵盐与碱共热：检验 NH₄⁺', 'Fe³⁺ 的检验：KSCN 血红色'];
  try {
    out.ver = NB.version;
    const chem = NB.catalog.chem;
    out.chemCount = chem.length;
    out.found = names.map(n => chem.some(d => d.name === n));

    /* 学生要做的动作：按模板逐个"手动补加试剂"，分批执行（模拟一步一步操作） */
    const acts = {
      '酸碱中和：酚酞由红变无色': [
        () => A.addReagent(NB.state.C.items.find(v => v.kind === 'beaker'), 'hcl'),
        () => A.addReagent(NB.state.C.items.find(v => v.kind === 'beaker'), 'hcl')
      ],
      '复分解反应的条件：沉淀、气体、水': [
        () => A.addReagent(NB.state.C.items.filter(v => v.kind === 'beaker')[0], 'naoh'),
        () => A.addReagent(NB.state.C.items.filter(v => v.kind === 'beaker')[1], 'na2so4'),
        () => A.addReagent(NB.state.C.items.filter(v => v.kind === 'beaker')[2], 'hcl')
      ],
      '铵盐与碱共热：检验 NH₄⁺': [
        () => { const t = NB.state.C.items.find(v => v.kind === 'tube'); try { A.lampPlace(t.id); } catch (e) {} t.heating = true; }
      ],
      'Fe³⁺ 的检验：KSCN 血红色': [
        () => A.addReagent(NB.state.C.items.find(v => v.kind === 'beaker'), 'kscn')
      ]
    };

    const run = async (name, maxTick) => {
      const d = chem.find(x => x.name === name);
      if (!d) return { miss: true };
      NB.state.C.items = []; NB.state.C.log = []; NB.state.C.series = [];
      d.build();
      const plan = acts[name] || [];
      let step = 0, actIdx = 0, cool = 0;
      const trail = [];
      for (let i = 0; i < maxTick && step < d.steps.length; i++) {
        if (cool > 0) cool--;
        else if (actIdx < plan.length && i >= 3) {
          try { plan[actIdx](); } catch (e) { out.err.push('act:' + e.message); }
          actIdx++; cool = 3;
        }
        const st = d.steps[step];
        let ok = false, ok2 = false;
        try { ok = !!st.c(); } catch (e) { out.err.push(name + '#' + step + ':' + e.message); }
        await sleep(320);
        try { ok2 = !!st.c(); } catch (e) {}
        if (ok || ok2) { trail.push(step); step++; i = 0; }
      }
      return { steps: d.steps.length, done: step, trail, score: Math.round(Math.min(100, (step / d.steps.length) * 100)) };
    };

    out.neutral = await run(names[0], 40);
    const nb = NB.state.C.items.find(v => v.kind === 'beaker');
    out.neutralDetail = nb ? { naoh: +(nb.solutes.naoh || 0).toFixed(2), hcl: +(nb.solutes.hcl || 0).toFixed(2), phenol: +(nb.solutes.phenol || 0).toFixed(2), temp: nb.temp } : null;

    out.metathesis = await run(names[1], 40);
    out.metaDetail = NB.state.C.items.filter(v => v.precip && (v.precip.cuoh2 > 0 || v.precip.baso4 > 0)).map(v => v.kind + ':' + Object.keys(v.precip).join('+')).concat(
      NB.state.C.items.filter(v => v.gas).map(v => v.kind + ':gas=' + (v.gasType || '?')));

    out.nh4 = await run(names[2], 40);
    const nt = NB.state.C.items.find(v => v.kind === 'tube');
    out.nh4Detail = nt ? { heating: !!nt.heating, gas: !!nt.gas, gasType: nt.gasType, nh4: +(nt.solids.nh4cl || 0).toFixed(2) } : null;

    out.fe3 = await run(names[3], 40);
    const fb = NB.state.C.items.find(v => v.kind === 'beaker');
    out.fe3Detail = fb ? { fescn: +(fb.solutes.fescn || 0).toFixed(2), fe3: +(fb.solutes.fecl3 || 0).toFixed(2) } : null;

    /* 试剂架：氯化铵应能被选到、氨气应隐藏（氨气是产物，不能当药品倒） */
    const bodyText = document.body.innerText || '';
    out.libNh4 = bodyText.indexOf('氯化铵') >= 0;
    out.libNh3 = bodyText.indexOf('氨气') < 0;
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(out);
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe122.html', page);
console.log('ok');
