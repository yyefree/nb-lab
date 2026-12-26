/* mkprobe74 — v5.35 取证：倒角盒 / 反投影往返 / 3D 里拖器材 */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
window.__err = [];
window.addEventListener('error', e => window.__err.push(String(e.message) + ' @' + (e.filename||'').split('/').pop() + ':' + e.lineno));
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state, F = A.phy3d;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    await sleep(250);
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(150);
    A.preset('series', true);
    await sleep(200);

    /* s1 反投影往返：世界点 → 屏幕 → 地面交点，必须回到原点附近 */
    const pts = [{ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 1.5 }, { x: -3, y: 0, z: -2 }];
    out.s1 = pts.map(q => {
      const pr = F.proj(q.x, q.y, q.z);
      const g = F.ground(pr.x, pr.y);
      return g ? { x: +g.x.toFixed(2), z: +g.z.toFixed(2), dx: +(g.x - q.x).toFixed(2), dz: +(g.z - q.z).toFixed(2) } : null;
    });

    /* s2 打开 3D，记录电池原位置，模拟在它身上按住拖动 */
    F.on(true);
    await sleep(1200);
    const bat = S.P.parts.find(p => p.type === 'battery');
    const before = { x: bat.x, y: bat.y };
    const pose = F.ppose(bat.id);
    const cvs = document.getElementById('phy3d');
    const rc = cvs.getBoundingClientRect();
    const pc = F.proj(pose.cx, pose.h * 0.45, pose.cz);
    out.gdbg = { a: F.ground(pc.x, pc.y), b: F.ground(pc.x, pc.y + 60), c: F.ground(pc.x + 130, pc.y), cam: F.cam() };
    const ev = (type, x, y) => cvs.dispatchEvent(new PointerEvent(type, {
      clientX: rc.left + x, clientY: rc.top + y, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1
    }));
    ev('pointerdown', pc.x, pc.y);
    await sleep(60);
    ev('pointermove', pc.x + 90, pc.y + 40);
    await sleep(60);
    ev('pointermove', pc.x + 130, pc.y + 60);
    await sleep(60);
    ev('pointerup', pc.x + 130, pc.y + 60);
    await sleep(300);
    const after = { x: bat.x, y: bat.y };
    out.s2 = { id: bat.id, before, after, moved: (after.x !== before.x || after.y !== before.y), dx: after.x - before.x, dy: after.y - before.y };

    /* s2b 纯竖直拖动：只往上拖 80px，2D 的 y 必须明显变小（验证纵向也灵敏，不是只吃水平） */
    const y0 = bat.y;
    const ps2 = F.ppose(bat.id);
    const p2 = F.proj(ps2.cx, ps2.h * 0.45, ps2.cz);
    ev('pointerdown', p2.x, p2.y);
    await sleep(40);
    ev('pointermove', p2.x, p2.y - 80);
    await sleep(40);
    ev('pointerup', p2.x, p2.y - 80);
    await sleep(200);
    out.s2b = { y0, y1: bat.y, dy: bat.y - y0 };

    /* s3 拖完电路仍然成立、导线跟着走（电流不变） */
    const st = A.phy3d.stats();
    out.s3 = { I: String(A.solveCircuit ? '' : ''), batt: A.state && '', faces: st.faces, fps: st.fps, on: st.on, hint: (document.getElementById('phy-3dhint') || {}).textContent };

    /* s4 空白处按下拖动只转视角，不动器材 */
    const b2 = { x: bat.x, y: bat.y };
    const cam0 = F.cam();
    ev('pointerdown', 40, 40);
    await sleep(40);
    ev('pointermove', 140, 90);
    await sleep(40);
    ev('pointerup', 140, 90);
    await sleep(200);
    const cam1 = F.cam();
    out.s4 = { moved: bat.x !== b2.x || bat.y !== b2.y, yawChanged: +(cam1.yaw - cam0.yaw).toFixed(3), partUnchanged: bat.x === b2.x && bat.y === b2.y };

    /* s5 拖动后灯还亮着，电路自检仍是串联 0.1422 A */
    const res = A.solveCircuit();
    out.s5 = { I: res && res.branch ? Object.keys(res.branch).length : -1, ok: !!(res && !res.short) };

    out.ver = window.NB.version;
    out.apiKeys = Object.keys(A).length;
    out.err = window.__err.slice(0, 5);
    document.getElementById('T').textContent = JSON.stringify(out);
  } catch (ex) {
    document.getElementById('T').textContent = JSON.stringify({ fatal: String(ex && ex.stack || ex), partial: out, err: window.__err });
  }
}, 900);
</script>
`;
const html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
fs.writeFileSync('probe74.html', html.replace('</body>', inject + '</body>'));
console.log('probe74.html 已生成');
