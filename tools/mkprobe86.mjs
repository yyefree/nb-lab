/* mkprobe86.mjs — v5.45 补测：水槽「注满水」按钮 + 气泡/排空过程 */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(200);
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();

    const tr = A.addItem('trough');
    S.C.sel = tr.id; A.renderInspector();
    const btn = document.querySelector('#chem-inspector button[data-act="fillwater"]');
    out.btnExists = !!btn;
    if (btn) btn.click();
    out.fill = { vol: +tr.vol.toFixed(0), solute: +(tr.solutes.h2o || 0).toFixed(0) };

    /* 水槽液体表面应画出（liquidGeom trough 分支不报错） */
    const liq = document.querySelector('#chem-svg .liq');
    out.liqPath = liq ? (liq.getAttribute('d') || '').slice(0, 40) : null;

    /* 集气瓶倒扣 → 直接看 vol 与 DOM 是否带 rotate(180 */
    const jar = A.addItem('gasjar');
    S.C.sel = jar.id; A.renderInspector();
    document.querySelector('#chem-inspector button[data-act="topple"]').click();
    const g = document.querySelector('#chem-svg .item-g[data-id="' + jar.id + '"]');
    out.topple = { inverted: !!jar.inverted, vol: +jar.vol.toFixed(0), transform: g ? g.getAttribute('transform') : null };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe86.html', page);
console.log('probe86.html ok');
