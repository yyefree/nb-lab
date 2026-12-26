/* mkprobe48 — v5.11：文件控制台（精品资源/我的实验/回收站/筛选/搜索/保存还原） */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const cards = () => document.querySelectorAll('#cf-body .cf-card').length;
  const pick = t => document.querySelector('#cf-tabs [data-tab="' + t + '"]');
  try {
    const A = window.NB.api, P = window.NB.state.P, CS = window.NB.state.CONSOLE;
    try { localStorage.removeItem('nbConsole.v1'); } catch (e) {}
    CS.mine.length = 0; CS.trash.length = 0; CS.fav.length = 0;

    /* 进入物理视图并搭一个串联电路 */
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(300);
    A.preset('series');
    await sleep(400);
    const I0 = +Math.abs(P.res.battI).toFixed(4);
    const nParts = P.parts.length, nWires = P.wires.length;

    /* 打开控制台 */
    document.getElementById('open-console').click();
    await sleep(300);
    out.open = { mask: document.getElementById('cf-mask').classList.contains('on'), cards: cards() };
    out.res = {
      all: cards(),
      counts: (document.querySelector('#cf-body .cf-count') || {}).textContent,
    };

    /* 学科筛选 */
    document.querySelector('#cf-subj [data-subj="phy"]').click(); await sleep(150);
    out.phyOnly = { cards: cards(), hasChem: /化学 0/.test((document.querySelector('.cf-count')||{}).textContent) };
    document.querySelector('#cf-subj [data-subj="chem"]').click(); await sleep(150);
    out.chemOnly = { cards: cards() };
    document.querySelector('#cf-subj [data-subj="all"]').click(); await sleep(150);

    /* 搜索 */
    const s = document.getElementById('cf-search');
    s.value = '串联'; s.dispatchEvent(new Event('input', { bubbles: true })); await sleep(200);
    out.search = { cards: cards(), first: (document.querySelector('#cf-body .cf-card h4')||{}).textContent };
    s.value = 'zzz不存在zzz'; s.dispatchEvent(new Event('input', { bubbles: true })); await sleep(200);
    out.searchMiss = { cards: cards(), empty: !!document.querySelector('#cf-body .cf-empty') };
    s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); await sleep(200);

    /* 收藏 */
    const fav = document.querySelector('#cf-body .cf-fav');
    fav.click(); await sleep(200);
    out.fav = { n: CS.fav.length, on: !!document.querySelector('#cf-body .cf-fav.on') };

    /* 保存当前实验 */
    document.getElementById('cf-save').click(); await sleep(400);
    out.saveMine = { n: CS.mine.length, tab: CS.tab, cards: cards(), kind: CS.mine[0].data.kind,
      parts: CS.mine[0].data.parts.length, wires: CS.mine[0].data.wires.length };

    /* 改动现场后从「我的实验」还原 */
    A.preset('parallel'); await sleep(400);
    const Ipara = +Math.abs(P.res.battI).toFixed(4);
    pick('mine').click(); await sleep(200);
    document.querySelector('#cf-body [data-mopen]').click(); await sleep(500);
    out.restore = {
      closed: !document.getElementById('cf-mask').classList.contains('on'),
      parts: P.parts.length, wires: P.wires.length,
      I: +Math.abs(P.res.battI).toFixed(4), I0, Ipara, back: Math.abs(Math.abs(P.res.battI) - I0) < 1e-3,
      title: document.getElementById('doc-title').textContent,
    };

    /* 删除 → 回收站 → 还原 */
    A.openConsole('mine'); await sleep(300);
    document.querySelector('#cf-body [data-mdel]').click(); await sleep(250);
    out.del = { mine: CS.mine.length, trash: CS.trash.length, empty: !!document.querySelector('#cf-body .cf-empty') };
    pick('trash').click(); await sleep(250);
    out.trashView = { cards: cards() };
    document.querySelector('#cf-body [data-trestore]').click(); await sleep(250);
    out.restoreBack = { mine: CS.mine.length, trash: CS.trash.length };
    pick('trash').click(); await sleep(200);

    /* 持久化（localStorage 写盘） */
    out.persist = (() => { try { const o = JSON.parse(localStorage.getItem('nbConsole.v1')); return { mine: o.mine.length, trash: o.trash.length, fav: o.fav.length }; } catch (e) { return String(e); } })();

    /* 打开精品资源：化学条目应切到化学视图并载入 */
    pick('res').click(); await sleep(200);
    document.querySelector('#cf-subj [data-subj="chem"]').click(); await sleep(200);
    document.querySelector('#cf-body [data-open]').click(); await sleep(600);
    out.openRes = {
      closed: !document.getElementById('cf-mask').classList.contains('on'),
      chemActive: document.querySelector('.tab[data-view="chem"]').classList.contains('active'),
      exp: window.NB.state.EXP.def && window.NB.state.EXP.def.name,
      items: window.NB.state.C.items.length,
    };

    /* Esc 关闭 */
    A.openConsole('res'); await sleep(200);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(200);
    out.esc = !document.getElementById('cf-mask').classList.contains('on');

    /* 学段筛选（高中） */
    A.openConsole('res'); await sleep(200);
    document.querySelector('#cf-grade [data-grade="高中"]').click(); await sleep(200);
    out.grade = { cards: cards(), count: (document.querySelector('#cf-body .cf-count')||{}).textContent };
    document.querySelector('#cf-grade [data-grade="all"]').click(); await sleep(150);

    A.closeConsole ? 0 : 0;
    document.getElementById('cf-close').click(); await sleep(200);

    out.ver = window.NB.version;
    out.errs = window.__err || [];
  } catch (e) { out.errs = (window.__err || []).concat([String(e && e.stack || e)]); }
  const pre = document.createElement('pre'); pre.id = 'T';
  pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 1400);
</script>
`;
const early = `
<script>
window.__err = [];
window.addEventListener('error', e => window.__err.push(String(e.message || e.error)));
</script>
`;
html = html.replace('</head>', early + '</head>');
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe48.html', html);
console.log('probe48 ok');
