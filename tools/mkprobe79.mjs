/* mkprobe79.mjs — v5.40 化学条件反应探针：加热分解 / 点燃燃烧 / 受热分解沉淀 / 常温显色 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clr = () => { S.C.items.length = 0; S.C.next = 1; S.C.sel = null; A.renderChem(); };
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(200);
    const C = S.C;

    /* s1 未加热：高锰酸钾不分解，给出一次提示 */
    clr();
    const t1 = A.addItem('tube');
    A.addReagent(t1, 'kmno4', 2);
    A.renderChem();
    out.s1_noHeat = { gas: !!t1.gas, kmno4: +(t1.solids.kmno4 || 0).toFixed(2), warned: Object.keys(t1.warn || {}).length > 0 };

    /* s2 摆酒精灯加热：高锰酸钾分解放氧 */
    A.lampPlace(t1.id);
    await sleep(2200);
    out.s2_heated = { heating: !!t1.heating, gas: !!t1.gas, gasType: t1.gasType || null,
      kmno4: +(t1.solids.kmno4 || 0).toFixed(2), mgo: 0 };

    /* s3 铁与氧气点燃：燃烧火苗 + 生成四氧化三铁 */
    clr();
    const t2 = A.addItem('tube');
    A.addReagent(t2, 'fe', 1);
    A.addReagent(t2, 'o2');
    A.renderChem();
    A.lampPlace(t2.id);
    await sleep(3200);
    out.s3_ignite = { temp: +(t2.temp || 0).toFixed(0), burning: !!t2.burning, fe: +(t2.solids.fe || 0).toFixed(2),
      fe3o4: +(t2.solids.fe3o4 || 0).toFixed(2), hasFlame: !!document.querySelector('.burn') };

    /* s4 氢氧化铜沉淀受热变黑 */
    clr();
    const b = A.addItem('beaker');
    A.addReagent(b, 'cuso4', 20);
    A.addReagent(b, 'naoh', 20);
    const p0 = +(b.precip.cuoh2 || 0).toFixed(2);
    A.lampPlace(b.id);
    await sleep(4200);
    const bs = A.liquidStyle(b);
    out.s4_precip = { cuoh2_before: p0, cuoh2_after: +(b.precip.cuoh2 || 0).toFixed(2), cuo: +(b.solids.cuo || 0).toFixed(2), note: bs && bs.note ? bs.note : null };

    /* s5 常温显色：FeCl3 + KSCN 变血红色 */
    clr();
    const c = A.addItem('beaker');
    A.addReagent(c, 'fecl3', 10);
    A.addReagent(c, 'kscn', 10);
    const st = A.liquidStyle ? A.liquidStyle(c) : null;
    out.s5_color = { fescn: +(c.solutes.fescn || 0).toFixed(2), note: st && st.note ? st.note : null,
      fill: st && st.fill ? String(st.fill).slice(0, 24) : null };

    /* s6 燃烧会自己结束 */
    clr();
    const t3 = A.addItem('tube');
    A.addReagent(t3, 'mg', 1);
    A.addReagent(t3, 'o2');
    A.renderChem();
    A.lampPlace(t3.id);
    await sleep(3600);
    const mid = { burning: !!t3.burning, mgo: +(t3.solids.mgo || 0).toFixed(2) };
    const lamp = S.C.items.find(x => x.kind === 'lamp');
    if (lamp) { lamp.x = 600; lamp.y = 200; }
    await sleep(9000);
    out.s6_burnEnd = Object.assign(mid, { after: !!t3.burning });

    out.log = S.C.log.slice(0, 6).map(l => String(l.tx || '').replace(/<[^>]+>/g, ''));
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe79.html', page);
console.log('probe79.html', (page.length / 1024).toFixed(1) + ' KB');
