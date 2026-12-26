/* mkshot37 — v5.10：画布内表格 */
import fs from 'fs';

const mode = process.argv[2] || 'sheet';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const PHY = `document.querySelector('.tab[data-view="phy"]').click(); await sleep(400);`;

const fill = (el, r, c, v) => {
  return `sIn(${r},${c},'${v}');`;
};

const body = mode === 'sheet' ? `
  ${PHY}
  A.preset('series'); await sleep(400);
  document.getElementById('phy-sheet').click(); await sleep(300);
  const tb = A.TB ? null : window.NB.state.TB.tables[0];
  const el = document.querySelector('#phy-tblayer .nbt');
  const sIn = (r, c, v) => { const i = el.querySelector('.nbt-in[data-r="' + r + '"][data-c="' + c + '"]'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
  const sH = (c, v) => { const i = el.querySelector('.nbt-h[data-hc="' + c + '"]'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
  sH(0, 'U/V'); sH(1, 'I/A'); sH(2, 'R/Ω');
  sIn(0, 0, '1.00'); sIn(0, 1, '0.048'); sIn(0, 2, '20.8');
  sIn(1, 0, '1.50'); sIn(1, 1, '0.072'); sIn(1, 2, '20.8');
  sIn(2, 0, '2.00'); sIn(2, 1, '0.096'); sIn(2, 2, '20.8');
  sIn(3, 0, '2.50'); sIn(3, 1, '0.120'); sIn(3, 2, '20.8');
  tb.x = 430; tb.y = 300;
  A.solveCircuit(); A.renderPhy(); A.syncTbLayer();
  await sleep(900);
  A.setStatus2('画布上可直接放一张表格：拖表头移动、双击单元格填数、表头按钮增删行列与隐藏列名，数据与电路互不干扰', true);
  await sleep(900);`
  : `
  ${PHY}
  A.preset('parallel'); await sleep(400);
  document.getElementById('phy-sheet').click(); await sleep(250);
  const tb = window.NB.state.TB.tables[0];
  const el = document.querySelector('#phy-tblayer .nbt');
  const sIn = (r, c, v) => { const i = el.querySelector('.nbt-in[data-r="' + r + '"][data-c="' + c + '"]'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
  el.querySelector('[data-tb="row"]').click(); await sleep(80);
  el.querySelector('[data-tb="col"]').click(); await sleep(80);
  el.querySelector('[data-tb="row"]').click(); await sleep(120);
  const el2 = document.querySelector('#phy-tblayer .nbt');
  const set = (r, c, v) => { const i = el2.querySelector('.nbt-in[data-r="' + r + '"][data-c="' + c + '"]'); if (i) { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); } };
  set(0, 0, '支路1'); set(0, 1, '0.25 A'); set(0, 2, '10 Ω'); set(0, 3, '2.5 V');
  set(1, 0, '支路2'); set(1, 1, '0.25 A'); set(1, 2, '10 Ω'); set(1, 3, '2.5 V');
  set(2, 0, '干路'); set(2, 1, '0.50 A'); set(2, 2, '5 Ω'); set(2, 3, '2.5 V');
  set(3, 0, '合计'); set(3, 1, '0.50 A'); set(3, 2, '5 Ω'); set(3, 3, '1.25 W');
  set(4, 0, '并联'); set(4, 1, 'I=I₁+I₂'); set(4, 2, '1/R=1/R₁+1/R₂'); set(4, 3, 'P=UI');
  tb.x = 350; tb.y = 430;
  A.renderPhy(); A.syncTbLayer();
  await sleep(800);
  /* 隐藏列名演示 */
  document.querySelector('[data-tb="head"]').click(); await sleep(250);
  A.setStatus2('表格可增行增列（这里加到 6 行 4 列）并可一键隐藏列名，记录多组测量数据', true);
  await sleep(1000);`;

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const A = window.NB.api, P = window.NB.state.P;
    ${body}
  } catch (e) {
    const pre = document.createElement('pre'); pre.id = 'ERR'; pre.textContent = String(e.stack || e);
    document.body.appendChild(pre);
  }
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot37.html', html);
console.log('_shot37.html →', mode);
