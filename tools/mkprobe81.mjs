/* mkprobe81.mjs — v5.41 探针：燃烧按物质配色 + 带火星木条检验氧气 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clr = () => { S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem(); };
  const burnFill = () => { const g = document.querySelector('.burn'); return g ? (g.innerHTML.match(/gBurn[A-Za-z]*/g) || []).join(',') : null; };
  const lastLog = () => { const l = S.C.log[S.C.log.length - 1]; return l ? String(l.txt || '').replace(/<[^>]+>/g, '') : null; };
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(200);

    /* s1 硫粉在氧气中燃烧 → 蓝紫 */
    clr();
    const t1 = A.addItem('tube'); A.addReagent(t1, 'sulfur', 1); A.addReagent(t1, 'o2');
    A.renderChem(); A.lampPlace(t1.id);
    await sleep(1400);
    out.s1_sulfur = { tint: t1.burnTint || null, burning: !!t1.burning, html: burnFill() };

    /* s2 氢气燃烧 → 淡蓝 */
    clr();
    const t2 = A.addItem('tube'); A.addReagent(t2, 'h2'); A.addReagent(t2, 'o2');
    A.renderChem(); A.lampPlace(t2.id);
    await sleep(1400);
    out.s2_h2 = { tint: t2.burnTint || null, burning: !!t2.burning, html: burnFill() };

    /* s3 铁丝燃烧 → 火星橙红 */
    clr();
    const t3 = A.addItem('tube'); A.addReagent(t3, 'fe', 1); A.addReagent(t3, 'o2');
    A.renderChem(); A.lampPlace(t3.id);
    await sleep(1400);
    out.s3_fe = { tint: t3.burnTint || null, html: burnFill() };

    /* s4 带火星木条检验氧气 */
    clr();
    const j = A.addItem('gasjar'); A.addReagent(j, 'o2');
    A.renderChem(); S.C.sel = j.id; A.renderInspector();
    await sleep(120);
    const b1 = document.querySelector('[data-act="smstick"]');
    out.s4_o2 = { btn: !!b1, before: { glowT: j.glowT || 0 } };
    if (b1) b1.click();
    await sleep(300);
    out.s4_o2.after = { glowT: j.glowT || 0, log: lastLog(), glowDom: !!document.querySelector('.smglow') };

    /* s5 木条伸进二氧化碳 → 熄灭 */
    clr();
    const j2 = A.addItem('gasjar'); A.addReagent(j2, 'co2');
    A.renderChem(); S.C.sel = j2.id; A.renderInspector();
    await sleep(120);
    const b2 = document.querySelector('[data-act="smstick"]');
    if (b2) b2.click();
    await sleep(300);
    out.s5_co2 = { log: lastLog(), glowT: j2.glowT || 0 };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe81.html', page);
console.log('probe81.html', (page.length / 1024).toFixed(1) + ' KB');
