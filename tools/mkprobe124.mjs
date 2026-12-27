/* mkprobe124.mjs — v5.73 探针：溶解度曲线面板 + 降温结晶机制 + 3 个新模板 + 9 道新题 */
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
    out.names = ['溶解度曲线怎么读：陡升、缓升与下降', '降温结晶：热溶冷析，提纯硝酸钾', '温度改变溶解限度：20 ℃ 与 60 ℃ 各能溶多少'];
    out.found = out.names.map(n => chem.some(d => d.name === n));

    /* ---- 1. 溶解度曲线数据 ---- */
    out.su = {
      kno3_20: A.suAt('kno3', 20), kno3_80: A.suAt('kno3', 80), kno3_0: A.suAt('kno3', 0),
      nacl_20: A.suAt('nacl', 20), nacl_80: A.suAt('nacl', 80), caoh2_80: A.suAt('caoh2', 80),
      w_nacl20: A.suFrac('nacl', 20)
    };

    /* ---- 2. 资料面板的曲线标签页 ---- */
    document.getElementById('kb-modal').classList.add('on');
    A.kbShow('curve');
    await sleep(200);
    const body = document.getElementById('kb-body');
    out.curveTab = {
      open: !!A.SU.open,
      hasRange: !!body.querySelector('#su-range'),
      hasSvg: !!body.querySelector('.su-svg'),
      rows: body.querySelectorAll('tr[data-su]').length,
      tabOn: !!document.querySelector('#kb-tabs [data-tab=curve].on')
    };
    A.suSetTemp(40);
    await sleep(60);
    out.at40 = {
      kno3: body.querySelector('tr[data-su=kno3] .su-v').textContent,
      nacl: body.querySelector('tr[data-su=nacl] .su-v').textContent,
      tv: body.querySelector('#su-tv').textContent,
      marker: body.querySelector('#su-mk line').getAttribute('x1')
    };
    A.suSetTemp(80); await sleep(40);
    A.suSetTemp(0); await sleep(40);
    out.seen = Object.keys(A.SU.seen).map(Number).sort((a, b) => a - b);

    /* ---- 3. 模板一：曲线怎么读（判据靠 SU.seen） ---- */
    const idx = n => chem.findIndex(d => d.name === n);
    const runSteps = async (name, opt) => {
      const i = idx(name);
      if (i < 0) return { miss: true };
      A.expStart('chem', i);
      const t0 = Date.now();
      const trail = [];
      let last = -1, removed = false;
      while (Date.now() - t0 < (opt.limit || 90000)) {
        const step = NB.state.EXP.step;
        if (step !== last) { trail.push(step); last = step; }
        if (opt.onStep) opt.onStep(step, () => { removed = true; }, () => removed);
        if (step >= opt.total) break;
        await sleep(320);
      }
      return { total: opt.total, step: NB.state.EXP.step, trail, score: NB.state.EXP.score };
    };

    out.t1 = await runSteps(out.names[0], { total: 4, limit: 12000 });

    /* ---- 4. 模板二：降温结晶（先加热溶完，再撤火冷却） ---- */
    const bk = () => NB.state.C.items.find(v => v.kind === 'beaker');
    out.t2 = await runSteps(out.names[1], {
      total: 4, limit: 80000,
      onStep: (step, mark, isRemoved) => {
        if (step >= 3 && !isRemoved()) {
          const v = bk();
          NB.state.C.items = NB.state.C.items.filter(x => x.kind !== 'lamp');
          if (v) { v.temp = 52; v.heating = false; }
          mark();
        }
      }
    });
    const b2 = bk();
    out.t2Detail = b2 ? {
      temp: Math.round(b2.temp), heating: !!b2.heating,
      kno3sol: +(b2.solutes.kno3 || 0).toFixed(2), kno3sol_d: +(b2.solids.kno3 || 0).toFixed(2),
      cryst: +(b2.cryst || 0).toFixed(2), vol: b2.vol
    } : null;

    /* ---- 5. 模板三：温度改变溶解限度（两只烧杯，一只加热） ---- */
    out.t3 = await runSteps(out.names[2], { total: 5, limit: 80000 });
    out.t3Detail = NB.state.C.items.filter(v => v.kind === 'beaker').map(v => ({
      na: v.na, heating: !!v.heating, temp: Math.round(v.temp),
      sol: +(v.solutes.kno3 || 0).toFixed(1), sol_d: +(v.solids.kno3 || 0).toFixed(1), vol: v.vol
    }));

    /* ---- 6. 药品架 / 新题 ---- */
    const txt = document.body.innerText || '';
    out.libKno3 = txt.indexOf('硝酸钾') >= 0;
    out.q26 = A.qzAnsText(A.QB.find(q => q.id === 'c26'));
    out.q25rate = A.qzScoreRate(A.QB.find(q => q.id === 'c25'), 26.5);

    /* ---- 7. 回归：随手倒点东西，确认引擎没被改坏 ---- */
    NB.state.C.items = []; NB.state.C.log = [];
    const t = A.addItem('tube');
    A.addReagent(t, 'hcl'); A.addReagent(t, 'naoh');
    out.regress = { vol: t.vol, temp: Math.round(t.temp), ok: t.vol > 0 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(out);
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe124.html', page);
console.log('ok');
