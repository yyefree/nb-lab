/* mkprobe51 — 器材分组：编组 / 整组拖动 / 整组旋转镜像缩放 / 复制整组 / 移出解散 / 撤销 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const early = `<script>window.__err = []; window.addEventListener('error', e => window.__err.push(String(e.message || e.error)));</script>`;
const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const svg = () => document.getElementById('phy-svg');
  const box = () => document.getElementById('phy-inspector');
  const clickBtn = sel => { const b = box().querySelector(sel); if (b) { b.click(); return true; } return false; };
  const ctm = () => svg().getScreenCTM();
  const toClient = (wx, wy) => {
    const m = ctm(), p = svg().createSVGPoint(); p.x = wx; p.y = wy;
    const q = p.matrixTransform(m); return { clientX: q.x, clientY: q.y };
  };
  try {
    const A = window.NB.api, P = window.NB.state.P;
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(300);
    A.preset('series');
    await sleep(350);
    const I0 = +Math.abs(P.res.battI).toFixed(4);
    const bat = P.parts.find(p => p.type === 'battery');
    const bulb = P.parts.find(p => p.type === 'switch');  /* 电源与开关直接相连：可验证组内导线复制 */

    /* ① 选中电源 → 新建分组 */
    P.sel = bat.id; A.renderPhy(); A.renderPhyInspector();
    await sleep(120);
    out.ui1 = { hasNew: !!box().querySelector('[data-grp="new"]'), txt: (box().textContent.match(/未分组/) || [''])[0] };
    clickBtn('[data-grp="new"]');
    await sleep(200);
    out.newGroup = {
      groups: P.groups.length, gid: bat.gid,
      name: P.groups[0] && P.groups[0].name,
      boxDom: document.querySelectorAll('.gbox').length,
    };

    /* ② 选中灯泡 → 并入组1 */
    P.sel = bulb.id; A.renderPhy(); A.renderPhyInspector();
    await sleep(150);
    out.ui2 = { hasJoin: !!box().querySelector('[data-grp^="join:"]') };
    clickBtn('[data-grp^="join:"]');
    await sleep(200);
    const g = P.groups[0];
    out.join = {
      members: A.groupParts(g).length, bulbGid: bulb.gid,
      boxW: +(document.querySelector('.gbox rect') || { getAttribute: () => 0 }).getAttribute('width'),
      label: (document.querySelector('.gbox text') || {}).textContent,
    };

    /* ③ 整组拖动：抓电源，屏幕右移 120px */
    const g0 = document.querySelector('.part-g[data-id="' + bat.id + '"]');
    const before = { b: { x: bat.x, y: bat.y }, u: { x: bulb.x, y: bulb.y } };
    const rc = g0.getBoundingClientRect();
    const sx = rc.left + rc.width / 2, sy = rc.top + rc.height / 2;
    g0.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: sx, clientY: sy, pointerId: 3, button: 0 }));
    svg().dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: sx + 120, clientY: sy + 40, pointerId: 3 }));
    svg().dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: sx + 120, clientY: sy + 40, pointerId: 3 }));
    await sleep(250);
    out.dragGroup = {
      dBat: { x: bat.x - before.b.x, y: bat.y - before.b.y },
      dBulb: { x: bulb.x - before.u.x, y: bulb.y - before.u.y },
      same: (bat.x - before.b.x) === (bulb.x - before.u.x) && (bat.y - before.b.y) === (bulb.y - before.u.y),
      I: +Math.abs(P.res.battI).toFixed(4),
      boxMoved: !!document.querySelector('.gbox rect'),
    };

    /* ④ 整组旋转（属性卡按钮） */
    P.sel = bat.id; A.renderPhy(); A.renderPhyInspector();
    await sleep(120);
    clickBtn('[data-grp="rot"]');
    await sleep(250);
    out.groupRot = {
      rotB: bat.rot || 0, rotU: bulb.rot || 0,
      both: (bat.rot || 0) === 90 && (bulb.rot || 0) === 90,
      I: +Math.abs(P.res.battI).toFixed(4), sameI: Math.abs(Math.abs(P.res.battI) - I0) < 1e-4,
    };

    /* ⑤ 整组镜像 */
    P.sel = bat.id; A.renderPhy(); A.renderPhyInspector();
    await sleep(120);
    clickBtn('[data-grp="mir"]');
    await sleep(250);
    out.groupMir = {
      mirB: !!bat.mirror, mirU: !!bulb.mirror, both: !!bat.mirror && !!bulb.mirror,
      I: +Math.abs(P.res.battI).toFixed(4),
    };
    /* 复位旋转/镜像，便于后面比对 */
    clickBtn('[data-tf="reset"]'); await sleep(120);
    P.sel = bulb.id; A.renderPhy(); A.renderPhyInspector(); await sleep(120);
    clickBtn('[data-tf="reset"]'); await sleep(150);

    /* ⑥ 复制本组 */
    P.sel = bat.id; A.renderPhy(); A.renderPhyInspector(); await sleep(150);
    const before6 = { parts: P.parts.length, wires: P.wires.length, groups: P.groups.length };
    clickBtn('[data-grp="dup"]');
    await sleep(300);
    const ng = P.groups[P.groups.length - 1];
    out.dupGroup = {
      parts: P.parts.length, wires: P.wires.length, groups: P.groups.length,
      addedParts: P.parts.length - before6.parts, addedWires: P.wires.length - before6.wires,
      newMembers: A.groupParts(ng).length, newName: ng.name,
      boxes: document.querySelectorAll('.gbox').length,
      I: +Math.abs(P.res.battI).toFixed(4),
    };

    /* ⑦ Shift+单击快速并入：选第一组电源，Shift 点变阻器 */
    const rheo = P.parts.find(p => p.type === 'rheostat');
    if (rheo && !rheo.gid) {
      P.sel = bat.id; A.renderPhy(); A.renderPhyInspector(); await sleep(120);
      const ge = document.querySelector('.part-g[data-id="' + rheo.id + '"]');
      const r2 = ge.getBoundingClientRect();
      ge.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r2.left + 8, clientY: r2.top + 8, pointerId: 4, button: 0 }));
      ge.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: r2.left + 8, clientY: r2.top + 8, pointerId: 4, button: 0, shiftKey: true }));
      await sleep(250);
      out.shiftJoin = { rheoGid: rheo.gid, members: A.groupParts(P.groups[0]).length, grouped: rheo.gid === P.groups[0].id };
    }

    /* ⑧ 移出组 → 只剩 1 个成员时自动解散 */
    P.sel = bulb.id; A.renderPhy(); A.renderPhyInspector(); await sleep(120);
    clickBtn('[data-grp="out"]');
    await sleep(200);
    out.leave = { bulbGid: bulb.gid, groups: P.groups.length, members: A.groupParts(P.groups[0] || { id: -1 }).length };
    /* 解散剩余组 */
    P.sel = bat.id; A.renderPhy(); A.renderPhyInspector(); await sleep(120);
    clickBtn('[data-grp="dis"]');
    await sleep(200);
    out.disband = { groups: P.groups.length, gidAll: P.parts.map(p => p.gid || 0).filter(x => x).length, parts: P.parts.length };

    /* ⑨ 撤销能回退分组 */
    A.undo(); await sleep(200);
    out.undo = { groups: P.groups.length, members: P.parts.filter(p => p.gid).length };

    /* ⑩ 空画布 */
    A.preset('series'); await sleep(200);
    P.parts.forEach(p => { }); /* noop */
    out.empty = { groups: P.groups.length, boxes: document.querySelectorAll('.gbox').length };
    out.ver = window.NB.version;
    out.errs = window.__err || [];
  } catch (e) { out.errs = (window.__err || []).concat([String(e && e.stack || e)]); }
  const pre = document.createElement('pre'); pre.id = 'T';
  pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 1400);
</script>
`;
html = html.replace('</head>', early + '</head>');
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe51.html', html);
console.log('probe51 ok');
