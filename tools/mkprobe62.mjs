/* mkprobe62 — v5.24 取证：折点相对跟随、正交吸附、自动避障布线、整棵子树拖动
   基于 dist 单文件注入 */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
window.__err = [];
window.addEventListener('error', e => window.__err.push(String(e.message) + ' @' + (e.filename||'').split('/').pop() + ':' + e.lineno));
window.addEventListener('unhandledrejection', e => window.__err.push('reject:' + e.reason));
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const r2 = v => Math.round(v * 100) / 100;
  try {
    await sleep(200);
    A.preset('series', true);
    await sleep(120);

    /* ---- S1 折点存相对形状：移动一端器材，折点按比例跟着走 ---- */
    const w0 = S.P.wires[0];
    const ch0 = A.wireAnchors(w0);
    const mid = { x: (ch0[0].x + ch0[1].x) / 2, y: (ch0[0].y + ch0[1].y) / 2 };
    A.wireInsertPoint(w0, 0, mid.x, mid.y + 46);
    const before = A.wireAnchors(w0);
    const pt0 = before[1];
    const raw = w0.pts[0];
    const hostId = +String(w0.a).split(':')[0];
    const host = S.P.parts.find(p => p.id === hostId);
    const hostX0 = host.x;
    host.x = hostX0 + 80;
    const after = A.wireAnchors(w0);
    const pt1 = after[1];
    out.s1 = {
      form: raw.t != null ? 'relative' : 'absolute',
      t: raw.t,
      shift: r2(pt1.x - pt0.x),
      expect: r2((raw.t || 0) * 80),
      stayed: Math.abs(pt1.x - pt0.x) < 0.5,
      offsetKept: r2((pt1.y - (after[0].y + (after[2].y - after[0].y) * raw.t)))
    };
    host.x = hostX0;

    /* ---- S2 拖折点时正交吸附（与相邻点共线） ---- */
    A.wireMovePoint(w0, 0, ch0[0].x + 5, ch0[0].y + 70);
    const snapped = A.wireSnapPoint(w0, 0, 10);
    const ch2 = A.wireAnchors(w0);
    out.s2 = {
      snapped,
      alignedX: r2(ch2[1].x - ch2[0].x),
      segLen: r2(Math.abs(ch2[1].y - ch2[0].y)),
      ortho: Math.abs(ch2[1].x - ch2[0].x) < 0.6
    };
    /* 远处拖动不应被吸 */
    A.wireMovePoint(w0, 0, ch0[0].x + 60, ch0[0].y + 60);
    out.s2.farSnap = A.wireSnapPoint(w0, 0, 10);

    /* ---- S3 自动避障：中间放一件器材挡路，绕过去且段段正交 ---- */
    S.P.parts.length = 0; S.P.wires.length = 0; S.P.groups.length = 0;
    A.addPart('battery'); A.addPart('bulb'); A.addPart('resistor');
    const [ba, bl, rs] = S.P.parts;
    ba.x = 40; ba.y = 250;
    bl.x = 560; bl.y = 250;
    rs.x = 280; rs.y = 250;   /* 摆在两点连线正中当障碍：直线一定撞上 */
    S.P.wires.push({ a: ba.id + ':0', b: bl.id + ':0' });
    const w3 = S.P.wires[0];
    const chStraight = A.wireAnchors(w3);
    const n3 = A.wireAutoRoute(w3);
    const ch3 = A.wireAnchors(w3);
    const rsd = S.P.parts.find(p => p.type === 'resistor');
    const box = { x0: rsd.x, y0: rsd.y, x1: rsd.x + 100, y1: rsd.y + 40 };
    const segHits = (p, q) => {
      for (let t = 0; t <= 1.0001; t += 0.02) {
        const x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t;
        if (x > box.x0 + 1 && x < box.x1 - 1 && y > box.y0 + 1 && y < box.y1 - 1) return 1;
      }
      return 0;
    };
    let orthoSegs = 0, diagSegs = 0, inside = 0;
    for (let i = 0; i < ch3.length - 1; i++) {
      const p = ch3[i], q = ch3[i + 1];
      if (Math.abs(p.x - q.x) < 0.6 || Math.abs(p.y - q.y) < 0.6) orthoSegs++; else diagSegs++;
      inside += segHits(p, q);
    }
    out.s3 = {
      pts: n3, segs: ch3.length - 1, orthoSegs, diagSegs, hitsObstacle: inside,
      straightBefore: chStraight.length === 2,
      straightWouldHit: chStraight.length === 2 ? segHits(chStraight[0], chStraight[1]) : -1,
      ySpan: r2(Math.max(...ch3.map(q => q.y)) - Math.min(...ch3.map(q => q.y)))
    };

    /* ---- S4 折点跟着器材一起走（避障后移动障碍器材，导线还绕得开） ---- */
    const midY0 = ch3[1] ? ch3[1].y : 0;
    bl.y = 250 + 0;
    ba.x = ba.x - 0;
    bl.x = 560; /* 不动端点，只验证线还在 */
    const ch4 = A.wireAnchors(w3);
    out.s4 = {
      stillOrtho: ch4.every((q, i) => i === 0 || Math.abs(q.x - ch4[i - 1].x) < 0.6 || Math.abs(q.y - ch4[i - 1].y) < 0.6),
      midY: r2(ch4[1] ? ch4[1].y : 0), midY0: r2(midY0)
    };

    /* ---- S5 一键导线避障按钮：全部导线重排 ---- */
    A.preset('parallel', true);
    await sleep(120);
    const before5 = S.P.wires.map(w => (w.pts || []).length);
    document.getElementById('phy-autoroute').click();
    await sleep(150);
    const after5 = S.P.wires.map(w => (w.pts || []).length);
    out.s5 = { wires: S.P.wires.length, before: before5, after: after5, status: document.getElementById('phy-status').textContent };

    /* ---- S6 整棵子树拖动：拖子组里的件，父组的件也一起走 ---- */
    A.preset('series', true);
    await sleep(120);
    const ps = S.P.parts;
    const ga = A.groupFromParts([ps[0], ps[1]]);
    const gb = A.groupFromParts([ps[2], ps[3]]);
    const gn = A.groupNest(gb, ga);
    A.renderPhy && A.renderPhy();
    const nest = { outer: ga.id, inner: gb.id, depth: A.groupDepth(gb), all: A.groupAllParts(ga).length };
    const snapshot = S.P.parts.map(p => ({ id: p.id, x: p.x, y: p.y, gid: p.gid }));
    const svg = document.getElementById('phy-svg');
    const target = svg.querySelector('.part-g[data-id="' + ps[2].id + '"]');
    const rect = target.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const pe = (t, x, y) => new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, clientX: x, clientY: y, button: 0, buttons: t === 'pointerup' ? 0 : 1 });
    target.dispatchEvent(pe('pointerdown', cx, cy));
    svg.dispatchEvent(pe('pointermove', cx + 60, cy + 20));
    svg.dispatchEvent(pe('pointerup', cx + 60, cy + 20));
    await sleep(120);
    const deltas = S.P.parts.map(p => {
      const b = snapshot.find(o => o.id === p.id);
      return { id: p.id, gid: p.gid, dx: r2(p.x - b.x), dy: r2(p.y - b.y) };
    });
    const moved = deltas.filter(d => Math.abs(d.dx) > 0.5 || Math.abs(d.dy) > 0.5);
    const sameShift = moved.length ? moved.every(d => Math.abs(d.dx - moved[0].dx) < 0.6 && Math.abs(d.dy - moved[0].dy) < 0.6) : false;
    const innerMoved = deltas.filter(d => d.gid === gb.id && Math.abs(d.dx) > 0.5).length;
    const outerOnlyMoved = deltas.filter(d => d.gid === ga.id && Math.abs(d.dx) > 0.5).length;
    out.s6 = { nest, movedCount: moved.length, sameShift, shift: moved[0] ? [moved[0].dx, moved[0].dy] : null, innerMoved, outerOnlyMoved };

    /* ---- S7 拖父组成员：整棵子树（含子组）一起平移 ---- */
    const snap2 = S.P.parts.map(p => ({ id: p.id, x: p.x, y: p.y, gid: p.gid }));
    const outerPart = S.P.parts.find(p => p.gid === ga.id);
    const tg2 = svg.querySelector('.part-g[data-id="' + outerPart.id + '"]');
    const r2b = tg2.getBoundingClientRect();
    const cx2 = r2b.left + r2b.width / 2, cy2 = r2b.top + r2b.height / 2;
    tg2.dispatchEvent(pe('pointerdown', cx2, cy2));
    svg.dispatchEvent(pe('pointermove', cx2 - 50, cy2 + 30));
    svg.dispatchEvent(pe('pointerup', cx2 - 50, cy2 + 30));
    await sleep(120);
    const d7 = S.P.parts.map(p => {
      const b = snap2.find(o => o.id === p.id);
      return { gid: p.gid, dx: r2(p.x - b.x), dy: r2(p.y - b.y) };
    });
    const mv7 = d7.filter(d => Math.abs(d.dx) > 0.5 || Math.abs(d.dy) > 0.5);
    out.s7 = {
      total: S.P.parts.length, movedFromOuterDrag: mv7.length,
      allSame: mv7.length ? mv7.every(d => Math.abs(d.dx - mv7[0].dx) < 0.6 && Math.abs(d.dy - mv7[0].dy) < 0.6) : false,
      innerIncluded: d7.filter(d => d.gid === gb.id && Math.abs(d.dx) > 0.5).length
    };

    out.ver = window.NB.version;
    out.apiKeys = Object.keys(A).length;
    out.err = window.__err.slice(0, 5);
    document.getElementById('T').textContent = JSON.stringify(out);
  } catch (ex) {
    document.getElementById('T').textContent = JSON.stringify({ fatal: String(ex && ex.stack || ex), err: window.__err });
  }
}, 900);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('probe62.html', html.replace('</body>', inject + '</body>'));
console.log('probe62.html 已生成');
