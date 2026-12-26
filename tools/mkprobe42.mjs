/* mkprobe42 — v5.10：画布内表格（插入/填数/增行增列/隐藏列名/撤销/随视图对齐） */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    const A = window.NB.api, P = window.NB.state.P, TB = window.NB.state.TB;
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(400);

    /* 插入表格 */
    document.getElementById('phy-sheet').click();
    await sleep(300);
    const el = document.querySelector('#phy-tblayer .nbt');
    out.insert = {
      n: TB.tables.length,
      dom: !!el,
      inputs: el ? el.querySelectorAll('.nbt-in').length : 0,
      rows: TB.tables[0].rows, cols: TB.tables[0].cols, head: TB.tables[0].head,
      left: el ? el.style.left : null, top: el ? el.style.top : null,
    };

    /* 填数（模拟真实输入事件） */
    const inp = el.querySelector('.nbt-in[data-r="0"][data-c="0"]');
    inp.value = '2.50';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    const inp2 = el.querySelector('.nbt-in[data-r="0"][data-c="1"]');
    inp2.value = '0.25';
    inp2.dispatchEvent(new Event('input', { bubbles: true }));
    const hd = el.querySelector('.nbt-h[data-hc="0"]');
    hd.value = 'U/V';
    hd.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(120);
    out.typing = { c00: TB.tables[0].cells[0][0], c01: TB.tables[0].cells[0][1], name0: TB.tables[0].names[0] };

    /* 加行 / 加列 */
    el.querySelector('[data-tb="row"]').click(); await sleep(120);
    el.querySelector('[data-tb="col"]').click(); await sleep(160);
    out.grow = {
      rows: TB.tables[0].rows, cols: TB.tables[0].cols,
      inputs: document.querySelector('#phy-tblayer .nbt').querySelectorAll('.nbt-in').length,
      cellKept: TB.tables[0].cells[0][0],
    };

    /* 隐藏列名 */
    document.querySelector('[data-tb="head"]').click(); await sleep(160);
    out.headOff = { head: TB.tables[0].head, thead: !!document.querySelector('#phy-tblayer .nbt thead') };
    document.querySelector('[data-tb="head"]').click(); await sleep(160);
    out.headBack = { head: TB.tables[0].head, thead: !!document.querySelector('#phy-tblayer .nbt thead') };

    /* 缩放后位置重新对齐（表格位置必须随画布视图变化） */
    const l0 = document.querySelector('#phy-tblayer .nbt').style.left;
    A.setPhyView(1.8, 350, 280); await sleep(200);
    const l1 = document.querySelector('#phy-tblayer .nbt').style.left;
    A.setPhyView(1, 350, 280); await sleep(200);
    const l2 = document.querySelector('#phy-tblayer .nbt').style.left;
    out.follow = { l0, l1, l2, changed: l0 !== l1 };

    /* 减行减列 + 删除 */
    document.querySelector('[data-tb="rowdel"]').click(); await sleep(120);
    document.querySelector('[data-tb="coldel"]').click(); await sleep(160);
    out.shrink = { rows: TB.tables[0].rows, cols: TB.tables[0].cols };

    /* 撤销（表格属于历史栈） */
    A.undo(); await sleep(400);
    out.undo = { tables: TB.tables.length, dom: document.querySelectorAll('#phy-tblayer .nbt').length };

    /* 再插一张，检查多表 */
    document.getElementById('phy-sheet').click(); await sleep(200);
    document.getElementById('phy-sheet').click(); await sleep(250);
    out.multi = { n: TB.tables.length, dom: document.querySelectorAll('#phy-tblayer .nbt').length };

    /* 表格不参与电路求解 */
    A.preset('series'); await sleep(300);
    out.circuit = { I: +Math.abs(P.res.battI).toFixed(4), tables: TB.tables.length, ok: !!P.res.ok };

    out.ver = window.NB.version;
    out.errs = [];
  } catch (e) { out.errs = [String(e && e.stack || e)]; }
  const pre = document.createElement('pre'); pre.id = 'T';
  pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 1400);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe47.html', html);
console.log('probe47 ok');
