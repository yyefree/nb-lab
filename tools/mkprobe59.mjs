/* mkprobe59 — 3D 实物视图与手部动画自检（基于 dist 单文件注入） */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
window.__err = [];
window.addEventListener('error', e => window.__err.push(String(e.message) + ' @' + (e.filename||'').split('/').pop() + ':' + e.lineno));
window.addEventListener('unhandledrejection', e => window.__err.push('reject:' + e.reason));
setTimeout(async () => {
  const A = window.NB.api, P = window.NB.state.P;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(300);
    A.preset('series', true);
    await sleep(400);
    out.parts = P.parts.map(p => p.type);
    out.on = A.phy3d.on(true);
    await sleep(1000);
    out.stats = A.phy3d.stats();
    out.cam = A.phy3d.cam();
    const cvs = document.getElementById('phy3d');
    out.cvs = { w: cvs.width, h: cvs.height, cw: cvs.clientWidth, ch: cvs.clientHeight, cls: cvs.className };
    const ctx = cvs.getContext('2d');
    let bright = 0, sampled = 0;
    if (cvs.width > 0 && cvs.height > 0) {
      const d = ctx.getImageData(0, 0, cvs.width, cvs.height).data;
      for (let i = 0; i < d.length; i += 4 * 199) { sampled++; if (d[i] + d[i+1] + d[i+2] > 70) bright++; }
    }
    out.pix = { sampled, bright };
    const sw = P.parts.find(p => p.type === 'switch');
    out.swBefore = sw.props.closed;
    out.play = A.phy3d.play(sw.id, 'press');
    await sleep(320);
    out.handMid = A.phy3d.handState();
    await sleep(1100);
    out.swAfter = P.parts.find(p => p.type === 'switch').props.closed;
    out.handEnd = A.phy3d.handState();
    out.stat2 = A.phy3d.stats();
    out.idle = A.phy3d.handIdle(true);
    await sleep(160);
    out.stat3 = A.phy3d.stats();
    A.phy3d.handIdle(false);
    out.orbit = A.phy3d.orbit(0.12, 0.03);
    out.zoom = A.phy3d.zoom(0.9);
    await sleep(200);
    out.stat4 = A.phy3d.stats();
    out.envText = (document.getElementById('phy-env') || {}).textContent;
    out.hintText = (document.getElementById('phy-3dhint') || {}).textContent;
    out.barOn = (document.getElementById('phy-3dinfo') || {}).className;
    /* 演示编排：合闸→断闸→再合闸（每步都由手执行） */
    const sw2 = P.parts.find(p => p.type === 'switch');
    sw2.props.closed = false; A.solveCircuit(); A.renderPhy();
    const f0 = A.phy3d.stats().handFired;
    out.demo = A.phy3d.demo('switch');
    await sleep(1800);
    out.demoMid = { closed: P.parts.find(p => p.type === 'switch').props.closed, fired: A.phy3d.stats().handFired - f0 };
    await sleep(1900);
    out.demoEnd = { closed: P.parts.find(p => p.type === 'switch').props.closed, fired: A.phy3d.stats().handFired - f0 };
    /* 定格摆姿 */
    out.pose = A.phy3d.pose(sw2.id, 1.02, 0.42);
    await sleep(120);
    out.poseHand = A.phy3d.handState();
    A.phy3d.handIdle(false);
    /* 关掉 3D 后二维视图要恢复 */
    out.close = A.phy3d.on(false);    out.svgVis = document.getElementById('phy-svg').style.visibility;
    out.err = window.__err;
  } catch (e) { out.fatal = String(e && e.stack || e); out.err = window.__err; }
  document.getElementById('T').textContent = JSON.stringify(out);
}, 500);
</script>`;
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
html = html.replace('</body>', inject + '</body>');
fs.writeFileSync('probe59.html', html);
console.log('probe59.html 已生成');
