/* mkprobe126.mjs — v5.74 探针：质量分数计算器 + ω 计算 + 3 个新模板 + 5 道新题 */
import fs from 'fs';
const dist = fs.readFileSync('dist/物化实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    out.ver = NB.version;
    const chem = NB.catalog.chem;
    out.chemCount = chem.length;
    out.qb = A.QB.length;
    out.calcQ = A.QB.filter(q => q.type === 'calc').length;
    out.names = ['配制溶液：5 g 食盐溶进 40 g 水，ω 是多少', '加水稀释：溶质不变，ω 变小', '蒸发浓缩：水分蒸走，ω 越来越大直到析出晶体'];
    out.found = out.names.map(n => chem.some(d => d.name === n));

    /* ---- 1. 纯计算函数 ---- */
    const a1 = A.mfCalcA(5, 40), a2 = A.mfCalcA(10, 40);
    const b1 = A.mfCalcB(100, 20, 100), b2 = A.mfCalcB(100, 20, 0);
    out.calc = { a1: a1.w, a1tot: a1.tot, a2: a2.w, b1: b1.w, b1sol: b1.solute, b1tot: b1.tot, b2: b2.w };

    /* ---- 2. 资料面板「质量分数」标签页 ---- */
    document.getElementById('kb-modal').classList.add('on');
    A.kbShow('frac');
    await sleep(200);
    const body = document.getElementById('kb-body');
    out.fracTab = {
      open: !!A.MF.open,
      inputs: body.querySelectorAll('.mf-row input').length,
      hasA: !!body.querySelector('#mf-a-m') && !!body.querySelector('#mf-a-v'),
      hasB: !!body.querySelector('#mf-b-m') && !!body.querySelector('#mf-b-p') && !!body.querySelector('#mf-b-add'),
      tabOn: !!document.querySelector('#kb-tabs [data-tab=frac].on')
    };
    const fire = (sel, val) => {
      const el = body.querySelector(sel);
      el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    fire('#mf-a-m', 7); fire('#mf-a-v', 33);
    await sleep(60);
    out.fracA = { out: (body.querySelector('#mf-a-out') || {}).textContent.replace(/\\s+/g, ' ').trim() };
    fire('#mf-b-m', 200); fire('#mf-b-p', 15); fire('#mf-b-add', 200);
    await sleep(60);
    out.fracB = { out: (body.querySelector('#mf-b-out') || {}).textContent.replace(/\\s+/g, ' ').trim() };

    /* ---- 3. 三个模板逐一载入跑分 ---- */
    const idx = n => chem.findIndex(d => d.name === n);
    const runSteps = async (name, opt) => {
      const i = idx(name);
      if (i < 0) return { miss: true };
      A.expStart('chem', i);
      const t0 = Date.now();
      const trail = [];
      let last = -1, fired = false;
      while (Date.now() - t0 < (opt.limit || 90000)) {
        const step = NB.state.EXP.step;
        if (step !== last) { trail.push(step); last = step; }
        if (opt.onStep && !fired) {
          const r = opt.onStep(step);
          if (r === 'done') fired = true;
        }
        if (step >= opt.total) break;
        await sleep(320);
      }
      return { total: opt.total, step: NB.state.EXP.step, trail, score: NB.state.EXP.score };
    };
    const beaker = () => NB.state.C.items.find(v => v.kind === 'beaker');

    /* 模板一：5 g 食盐 + 40 mL 水 */
    out.t1 = await runSteps(out.names[0], { total: 3, limit: 20000 });
    const b1v = beaker();
    out.t1Detail = b1v ? { vol: b1v.vol, nacl: +(b1v.solutes.nacl || 0).toFixed(2), sol_d: +(b1v.solids.nacl || 0).toFixed(2), w: A.omegaOf(b1v) } : null;

    /* 模板二：先读 20%，再加水 20 mL */
    out.t2 = await runSteps(out.names[1], {
      total: 4, limit: 40000,
      onStep: step => {
        if (step >= 2) {
          const v = beaker();
          if (v && v.vol < 50) { A.addReagent(v, 'h2o'); A.renderChem(); }
          return 'done';
        }
      }
    });
    const b2v = beaker();
    out.t2Detail = b2v ? { vol: b2v.vol, nacl: +(b2v.solutes.nacl || 0).toFixed(2), w: A.omegaOf(b2v) } : null;

    /* 模板三：蒸发浓缩（真实加热到水快蒸干） */
    out.t3 = await runSteps(out.names[2], { total: 5, limit: 90000 });
    const d3 = NB.state.C.items.find(v => v.kind === 'dish');
    out.t3Detail = d3 ? {
      vol: +(+d3.vol).toFixed(1), heating: !!d3.heating, temp: Math.round(d3.temp),
      nacl: +(d3.solutes.nacl || 0).toFixed(2), sol_d: +(d3.solids.nacl || 0).toFixed(2), w: A.omegaOf(d3)
    } : null;

    /* ---- 4. 新题判分 ---- */
    out.q30 = A.qzAnsText(A.QB.find(q => q.id === 'c30'));
    out.q30rate = A.qzScoreRate(A.QB.find(q => q.id === 'c30'), 5);
    out.q31rate = A.qzScoreRate(A.QB.find(q => q.id === 'c31'), 10);
    out.q32rate = A.qzScoreRate(A.QB.find(q => q.id === 'c32'), 170);

    /* ---- 5. 回归：倒点液体确认引擎没坏 ---- */
    NB.state.C.items = []; NB.state.C.log = [];
    const t = A.addItem('tube');
    A.addReagent(t, 'hcl'); A.addReagent(t, 'naoh');
    out.regress = { vol: t.vol, temp: Math.round(t.temp), ok: t.vol > 0 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(out);
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe126.html', page);
console.log('ok');
