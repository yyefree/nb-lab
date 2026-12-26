/* mkprobe95.mjs — v5.54 探针：沸石 / 石棉网 / 温度计 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  const texts = () => S.C.log.map(x => String(x.txt || '').replace(/<[^>]+>/g, ''));
  const has = s => texts().some(t => t.indexOf(s) >= 0);
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(250);
    out.chemCount = NB.catalog.chem.length;
    out.tools = document.querySelectorAll('#chem-tools .tool').length;

    /* ---- 1. 沸石防暴沸 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const df = A.addItem('distflask'); df.x = 150; df.y = 468 - 134;
    A.addReagent(df, 'h2o'); A.addReagent(df, 'etoh');
    const chips = A.addReagent(df, 'chips');
    out.s0 = { antiBump: !!df.antiBump, chipsInSolids: +(df.solids.chips || 0),
      logChips: has('沸石') };

    /* 没加沸石前先加热到暴沸，再验证加了沸石不再暴沸 —— 这里先测无沸石容器 */
    const bk = A.addItem('beaker'); bk.x = 380; bk.y = 468 - 110;
    A.addReagent(bk, 'h2o');
    A.lampPlace(bk.id);
    for (let i = 0; i < 55; i++) { await sleep(400); if (bk.bump) break; }
    out.s1_bump = { bump: !!bk.bump, temp: +(bk.temp || 0).toFixed(1),
      warmNoGauze: has('石棉网') };

    /* 垫石棉网后另一个烧杯不再暴沸 */
    const bk2 = A.addItem('beaker'); bk2.x = 250; bk2.y = 468 - 110;
    A.addReagent(bk2, 'h2o'); A.addReagent(bk2, 'chips');
    const gz = A.addItem('gauze'); gz.x = 250; gz.y = 468 - 14;
    S.C.sel = gz.id; A.renderInspector();
    document.querySelector('#chem-inspector [data-act="gauzeOn"]').click();
    await sleep(300);
    out.s2_gauze = { under: gz.under === bk2.id, gzY: gz.y };
    A.lampPlace(bk2.id);
    for (let i = 0; i < 55; i++) { await sleep(400); if (bk2.temp > 95) break; }
    out.s2_bump = { bump: !!bk2.bump, temp: +(bk2.temp || 0).toFixed(1), gauzeHint: has('石棉网') };

    /* ---- 2. 温度计读数 ---- */
    const th = A.addItem('thermo'); th.x = 60; th.y = 468 - 150;
    S.C.sel = th.id; A.renderInspector();
    document.querySelector('#chem-inspector [data-act="therm"]').click();
    await sleep(400);
    out.s3_therm = { host: !!th.host, hostKind: (S.C.items.find(x => x.id === th.host) || {}).kind, x: th.x, y: th.y,
      inDom: !!document.querySelector('#chem-svg .item-g[data-id="' + th.id + '"]'),
      txt: (() => { const g = document.querySelector('#chem-svg .item-g[data-id="' + th.id + '"]'); return g ? String(g.textContent).trim() : ''; })(),
      readOut: (() => { const b = document.querySelector('#chem-inspector'); return b ? String(b.textContent).replace(/\\s+/g, ' ').slice(0, 120) : ''; })() };

    /* ---- 3. 模板：蒸馏装置安装 ---- */
    const i2 = NB.catalog.chem.findIndex(e => e.name === '蒸馏装置的安装（沸石 · 石棉网 · 温度计）');
    out.tplIdx = i2;
    A.expStart('chem', i2);
    await sleep(1200);
    const d3 = find('distflask')[0], g3 = find('gauze')[0], t3 = find('thermo')[0],
      c3 = find('condenser')[0], r3 = find('flask')[0];
    out.t0_build = { step: S.EXP ? S.EXP.step : -1, a: c3 && c3.a, b: c3 && c3.b };

    /* 第 1 步：加沸石 */
    S.C.sel = d3.id; A.renderInspector();
    A.addReagent(d3, 'chips');
    await sleep(1500);
    out.t1 = { step: S.EXP ? S.EXP.step : -1, antiBump: !!d3.antiBump };

    /* 第 2 步：垫石棉网 */
    S.C.sel = g3.id; A.renderInspector();
    document.querySelector('#chem-inspector [data-act="gauzeOn"]').click();
    await sleep(1500);
    out.t2 = { step: S.EXP ? S.EXP.step : -1, under: g3.under };

    /* 第 3 步：插温度计 */
    S.C.sel = t3.id; A.renderInspector();
    document.querySelector('#chem-inspector [data-act="therm"]').click();
    await sleep(1500);
    out.t3 = { step: S.EXP ? S.EXP.step : -1, host: t3.host };

    /* 第 4-5 步：加热 + 收馏出液 */
    A.lampPlace(d3.id);
    for (let i = 0; i < 50; i++) { await sleep(500); if ((r3.vol || 0) >= 5) break; }
    await sleep(1600);
    out.t4 = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1,
      temp: +(d3.temp || 0).toFixed(1), rcVol: +(r3.vol || 0).toFixed(1),
      recv: +(c3.recv || 0).toFixed(1), thTxt: (() => { const g = document.querySelector('#chem-svg .item-g[data-id="' + t3.id + '"]'); return g ? String(g.textContent).trim() : ''; })() };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe95.html', page);
console.log('probe95.html ok');
