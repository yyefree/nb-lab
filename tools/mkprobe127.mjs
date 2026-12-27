/* mkprobe127.mjs — v5.75 探针：饱和判断 satInfo + 饱和溶液 ω 换算块 + 2 个新模板 + 3 道新题 */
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
    out.names = ['饱和还是不饱和：20 ℃ 还能再溶多少', '饱和溶液的 ω：用溶解度直接算'];
    out.found = out.names.map(n => chem.some(d => d.name === n));

    /* ---- 1. satInfo：40 mL 水 + 10 g 食盐 ---- */
    NB.state.C.items = []; NB.state.C.log = [];
    const b = A.addItem('beaker');
    A.addReagent(b, 'h2o'); A.addReagent(b, 'h2o'); A.addReagent(b, 'nacl', 10);
    await sleep(300);
    const si = A.satInfo(b);
    out.sat1 = si ? { k: si.k, S: si.S, max: si.max, cur: si.cur, left: si.left, pct: si.pct, w: A.omegaOf(b) } : null;
    A.addReagent(b, 'nacl', 5);
    await sleep(400);
    const si2 = A.satInfo(b);
    out.sat2 = si2 ? { cur: si2.cur, max: si2.max, left: si2.left, pct: si2.pct, sol_d: +(b.solids.nacl || 0).toFixed(2) } : null;

    /* ---- 2. 资料面板 ③ 饱和溶液 ω 换算块 ---- */
    document.getElementById('kb-modal').classList.add('on');
    A.kbShow('frac');
    await sleep(250);
    const body = document.getElementById('kb-body');
    const sel = body.querySelector('#mf-c-id');
    sel.value = 'kno3';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const fire = (s, v) => { const el = body.querySelector(s); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    fire('#mf-c-t', 20);
    await sleep(80);
    out.fracC20 = { out: (body.querySelector('#mf-c-out') || {}).textContent.replace(/\\s+/g, ' ').trim(), id: A.MF.c.id, t: A.MF.c.t };
    fire('#mf-c-t', 80);
    await sleep(80);
    out.fracC80 = { out: (body.querySelector('#mf-c-out') || {}).textContent.replace(/\\s+/g, ' ').trim() };
    fire('#mf-c-t', 20);
    await sleep(60);

    /* ---- 3. 两个模板 ---- */
    const idx = n => chem.findIndex(d => d.name === n);
    const runSteps = async (name, opt) => {
      const i = idx(name);
      if (i < 0) return { miss: true };
      A.expStart('chem', i);
      const t0 = Date.now();
      const trail = [];
      let last = -1, fired = false;
      while (Date.now() - t0 < (opt.limit || 60000)) {
        const step = NB.state.EXP.step;
        if (step !== last) { trail.push(step); last = step; }
        if (opt.onStep && !fired && opt.onStep(step) === 'done') fired = true;
        if (step >= opt.total) break;
        await sleep(300);
      }
      return { total: opt.total, step: NB.state.EXP.step, trail, score: NB.state.EXP.score };
    };
    const beaker = () => NB.state.C.items.find(v => v.kind === 'beaker');

    out.t1 = await runSteps(out.names[0], {
      total: 4, limit: 40000,
      onStep: step => {
        if (step >= 3) { const v = beaker(); if (v && (v.solids.nacl || 0) < 0.2) { A.addReagent(v, 'nacl', 5); A.renderChem(); } return 'done'; }
      }
    });
    const b1 = beaker();
    out.t1Detail = b1 ? { vol: b1.vol, nas: +(b1.solutes.nacl || 0).toFixed(2), sol_d: +(b1.solids.nacl || 0).toFixed(2), w: A.omegaOf(b1), sat: A.satInfo(b1) } : null;

    out.t2 = await runSteps(out.names[1], { total: 4, limit: 30000 });
    const b2 = beaker();
    out.t2Detail = b2 ? { vol: b2.vol, kno3: +(b2.solutes.kno3 || 0).toFixed(2), sol_d: +(b2.solids.kno3 || 0).toFixed(2), w: A.omegaOf(b2), sat: A.satInfo(b2) } : null;

    /* ---- 4. 新题 ---- */
    out.q35rate = A.qzScoreRate(A.QB.find(q => q.id === 'c35'), 0.4);
    out.q36a = (A.QB.find(q => q.id === 'c36') || {}).a;
    out.q37rate = A.qzScoreRate(A.QB.find(q => q.id === 'c37'), 20);

    /* ---- 5. 回归 ---- */
    NB.state.C.items = []; NB.state.C.log = [];
    const t = A.addItem('tube');
    A.addReagent(t, 'hcl'); A.addReagent(t, 'naoh');
    out.regress = { vol: t.vol, temp: Math.round(t.temp), ok: t.vol > 0 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(out);
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe127.html', page);
console.log('ok');
