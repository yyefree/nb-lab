/* mkprobe75 — v5.36 取证：手按住滑片连续拖动（ratio 连续、手贴滑片、松手收手） */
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
    F.on(true);
    await sleep(900);

    const rh = S.P.parts.find(p => p.type === 'rheostat');
    if (!rh) throw new Error('preset 里没有滑动变阻器');
    const cvs = document.getElementById('phy3d');
    const rc = cvs.getBoundingClientRect();
    const ev = (type, x, y) => cvs.dispatchEvent(new PointerEvent(type, {
      clientX: rc.left + x, clientY: rc.top + y, bubbles: true, pointerId: 7, pointerType: 'mouse',
      isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1
    }));
    const pose = F.ppose(rh.id);
    const sliderScreen = () => {
      const r = rh.props.ratio == null ? 0.5 : rh.props.ratio;
      const sx = -pose.w * 0.4 + r * pose.w * 0.8;
      const q = F.proj(pose.cx + sx, 0.40, pose.cz);
      return { x: q.x, y: q.y };
    };

    /* s1 初始状态 */
    out.s1 = { ratio0: +(+rh.props.ratio).toFixed(3), pose, hand: F.handState().on, I: +(A.solveCircuit().branch[rh.id] ? 1 : 0) };

    /* s2 按住滑片往右拖 5 段，ratio 应连续增大、手一直在 */
    const p0 = sliderScreen();
    ev('pointerdown', p0.x, p0.y);
    await sleep(80);
    const seq = [], hands = [];
    for (let i = 1; i <= 5; i++) {
      ev('pointermove', p0.x + i * 22, p0.y);
      await sleep(70);
      seq.push(+(+rh.props.ratio).toFixed(3));
      hands.push(F.handState().on);
    }
    out.s2 = { seq, nonDecreasing: seq.every((v, i) => i === 0 || v >= seq[i - 1]), grewEnough: seq[seq.length - 1] - seq[0] > 0.2, steps: seq.length, handsOn: hands.every(Boolean) };

    /* s3 反向拖回 3 段，ratio 应连续减小 */
    const back = [];
    for (let i = 4; i >= 1; i--) {
      ev('pointermove', p0.x + i * 22, p0.y);
      await sleep(70);
      back.push(+(+rh.props.ratio).toFixed(3));
    }
    out.s3 = { back, decreasing: back.every((v, i) => i === 0 || v < back[i - 1]) };

    /* s4 手贴住滑片：手的位置与滑片的投影点应当在同一条视线上（屏幕距离很小） */
    const hs = F.handState();
    const sp = sliderScreen();
    const handScreen = F.proj(hs.aim.x, hs.aim.y, hs.aim.z);
    out.s4 = { aim: hs.aim, mode: hs.mode, hand: { x: +handScreen.x.toFixed(1), y: +handScreen.y.toFixed(1) }, slider: { x: +sp.x.toFixed(1), y: +sp.y.toFixed(1) }, gapPx: +Math.hypot(handScreen.x - sp.x, handScreen.y - sp.y).toFixed(1), curl: hs.curl };

    /* s5 松手：手收回（on 变 false），ratio 停住不再变 */
    const rHold = +(+rh.props.ratio).toFixed(3);
    ev('pointerup', p0.x + 22, p0.y);
    await sleep(900);
    out.s5 = { handOn: F.handState().on, ratioKept: +(+rh.props.ratio).toFixed(3), same: Math.abs(rHold - +(+rh.props.ratio).toFixed(3)) < 1e-6, hint: (document.getElementById('phy-3dhint') || {}).textContent };

    /* s6 同一次按住里左右拖：左边电阻小电流大，右边电阻大电流小 */
    const posSnapshot = () => S.P.parts.map(p => p.id + ':' + p.x + ',' + p.y).join('|');
    const before6 = posSnapshot();
    const c1 = sliderScreen();
    ev('pointerdown', c1.x, c1.y);
    await sleep(80);
    ev('pointermove', c1.x - 45, c1.y);
    await sleep(160);
    const rLeft = +(+rh.props.ratio).toFixed(3);
    const resL = A.solveCircuit();
    ev('pointermove', c1.x + 45, c1.y);
    await sleep(160);
    const rRight = +(+rh.props.ratio).toFixed(3);
    const resR = A.solveCircuit();
    ev('pointerup', c1.x + 45, c1.y);
    await sleep(400);
    const Iof = res => {
      let m = 0;
      Object.keys(res.branch || {}).forEach(k => { const b = res.branch[k]; if (Math.abs(b.I) > m) m = Math.abs(b.I); });
      return +m.toFixed(4);
    };
    out.s6 = {
      rLeft, rRight, leftSmaller: rLeft < rRight,
      iLeft: Iof(resL), iRight: Iof(resR), iLeftBigger: Iof(resL) > Iof(resR),
      othersMoved: posSnapshot() !== before6,
      handMode: F.handState().mode
    };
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
fs.writeFileSync('probe75.html', html.replace('</body>', inject + '</body>'));
console.log('probe75.html 已生成');
