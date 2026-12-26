/* mkprobe54 — 框选多选 / 批量操作 / 组改名 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const early = `<script>window.__err = []; window.addEventListener('error', e => window.__err.push(String(e.message || e.error)));</script>`;
const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const q = s => document.querySelector(s);
  const qa = s => Array.from(document.querySelectorAll(s));
  const A = window.NB.api, P = window.NB.state.P;
  const svg = () => document.getElementById('phy-svg');
  const boxOf = list => {
    const xs = list.map(p => p.x), ys = list.map(p => p.y);
    return { x0: Math.min.apply(null, xs) - 15, y0: Math.min.apply(null, ys) - 20,
             x1: Math.max.apply(null, xs) + 150, y1: Math.max.apply(null, ys) + 120 };
  };
  const marquee = async b => {
    ev('pointerdown', b.x0, b.y0, { shiftKey: true, button: 0 });
    ev('pointermove', (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, { shiftKey: true });
    ev('pointermove', b.x1, b.y1, { shiftKey: true });
    ev('pointerup', b.x1, b.y1, { shiftKey: true });
    await sleep(280);
  };
  const scr = (x, y) => { const m = svg().getScreenCTM(); return { x: m.a * x + m.e, y: m.d * y + m.f }; };
  const ev = (type, wx, wy, extra) => {
    const s = scr(wx, wy);
    svg().dispatchEvent(new PointerEvent(type, Object.assign({ clientX: s.x, clientY: s.y, bubbles: true, pointerId: 1, pointerType: 'mouse' }, extra || {})));
  };
  try {
    /* ① 切到物理视图并载入串联电路 */
    const tab = document.querySelector('.tab[data-view="phy"]'); if (tab) tab.click();
    await sleep(200);
    A.preset('series', true);
    await sleep(400);
    out.base = { parts: P.parts.length, wires: P.wires.length, I: +A.solveCircuit().battI.toFixed(4) };

    /* ② 真实拖框：Shift + 空白处拖一个覆盖前 3 件的框 */
    const ps = P.parts.slice(0, 3);
    const bb = boxOf(ps);
    ev('pointerdown', bb.x0, bb.y0, { shiftKey: true, button: 0 });
    ev('pointermove', (bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2, { shiftKey: true });
    out.marqDrawing = { rect: !!q('.marq') };
    ev('pointermove', bb.x1, bb.y1, { shiftKey: true });
    ev('pointerup', bb.x1, bb.y1, { shiftKey: true });
    await sleep(300);
    out.sel = {
      n: P.selMulti.length,
      ids: P.selMulti.slice(),
      cls: qa('.part-g.multi').length,
      rectGone: !q('.marq'),
      inspTitle: (q('#phy-inspector .insp-title .k') || {}).textContent,
      inspBtns: qa('#phy-inspector [data-multi]').map(b => b.dataset.multi),
      status: (q('#phy-status') || {}).textContent
    };

    /* ③ 批量旋转 / 镜像（快捷键 R / M） */
    const rot0 = ps.map(p => p.rot || 0);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true }));
    await sleep(250);
    out.keyRot = { before: rot0, after: P.parts.slice(0, 3).map(p => p.rot), I: +A.solveCircuit().battI.toFixed(4) };
    const mir0 = P.parts.slice(0, 3).map(p => p.mirror || 0);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }));
    await sleep(250);
    out.keyMir = { before: mir0, after: P.parts.slice(0, 3).map(p => p.mirror), I: +A.solveCircuit().battI.toFixed(4) };

    /* ④ 合成分组 + 改名（属性卡输入框 + 回车） */
    const gb = q('#phy-inspector [data-multi="group"]');
    if (gb) gb.click();
    await sleep(900);
    const g = P.groups[0];
    out.group = {
      groups: P.groups.length, name: g && g.name, members: g ? P.parts.filter(p => p.gid === g.id).length : 0,
      label: (q('.gbox text') || {}).textContent, grpInput: !!q('#grp-name')
    };
    const inp = q('#grp-name');
    if (inp) {
      inp.value = '电源组A';
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    }
    await sleep(400);
    out.rename = { name: P.groups[0] && P.groups[0].name, label: (q('.gbox text') || {}).textContent };

    /* ⑤ 改名可撤销（历史签名含组名） */
    await sleep(1300);
    A.undo();
    await sleep(400);
    out.undoRename = { name: P.groups[0] && P.groups[0].name, toast: (document.querySelector('.toast') || {}).textContent };
    A.redo();
    await sleep(300);

    /* ⑥ 再框选 → 批量复制 → 批量删除 */
    await marquee(boxOf(P.parts.slice(0, 3)));
    const selN = P.selMulti.length;
    const beforeParts = P.parts.length;
    const dupBtn = q('#phy-inspector [data-multi="dup"]');
    if (dupBtn) dupBtn.click();
    await sleep(350);
    out.dup = { selN, before: beforeParts, after: P.parts.length, selAfter: P.selMulti.length, I: +A.solveCircuit().battI.toFixed(4) };
    const partsAfterDup = P.parts.length;
    const wiresBefore = P.wires.length;
    const delBtn = q('#phy-inspector [data-multi="del"]');
    if (delBtn) delBtn.click();
    await sleep(350);
    out.del = {
      parts: P.parts.length, removed: partsAfterDup - P.parts.length, wiresBefore, wires: P.wires.length,
      selMulti: P.selMulti.length, I: +A.solveCircuit().battI.toFixed(4),
      inspOn: q('#phy-inspector').classList.contains('on')
    };

    /* ⑦ 框选空白 → 0 件；单击器材 → 清空多选 */
    A.preset('series', true);
    await sleep(400);
    ev('pointerdown', 640, 500, { shiftKey: true });
    ev('pointermove', 690, 550, { shiftKey: true });
    ev('pointerup', 690, 550, { shiftKey: true });
    await sleep(250);
    const emptyN = P.selMulti.length;
    const p0 = P.parts[0];
    ev('pointerdown', p0.x + 8, p0.y + 8, {});
    ev('pointerup', p0.x + 8, p0.y + 8, {});
    await sleep(250);
    out.edge = { emptyN, afterClickSel: P.sel, afterClickMulti: P.selMulti.length, I: +A.solveCircuit().battI.toFixed(4) };

    out.ver = window.NB.version;
    out.errs = window.__err || [];
  } catch (e) { out.errs = (window.__err || []).concat([String(e && e.stack || e)]); }
  const pre = document.createElement('pre'); pre.id = 'T';
  pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 1500);
</script>
`;
html = html.replace('<head>', '<head>' + early);
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe54.html', html);
console.log('probe54 ok');
