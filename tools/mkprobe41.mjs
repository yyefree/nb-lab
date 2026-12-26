/* mkprobe41 — v5.9：器材旋转/缩放 + 导线四向走向 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    const A = window.NB.api, P = window.NB.state.P;
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(300);
    A.preset('series');
    await sleep(300);
    const tc = A.solveCircuit();
    out.base = { I: +Math.abs(tc.battI).toFixed(4), ok: !!tc.ok, wires: P.wires.length };

    /* ---- 旋转：导线端点必须跟着接线柱走，拓扑与电流不变 ---- */
    out.types = P.parts.map(p => p.type);
    const r1 = P.parts.find(p => p.type === 'resistor' || p.type === 'bulb' || p.type === 'rheostat');
    const before = A.solveCircuit();
    const t0 = (() => { const d = A.PARTS ? null : null; return null; })();
    r1.rot = 90;
    P.res = A.solveCircuit(); A.renderPhy();
    await sleep(200);
    const tf = document.querySelector('.part-g[data-id="' + r1.id + '"]').getAttribute('transform');
    out.rot = { tfHasRotate: /rotate\\(90/.test(tf), I: +Math.abs(P.res.battI).toFixed(4), sameI: Math.abs(Math.abs(P.res.battI) - Math.abs(before.battI)) < 1e-6 };
    /* 导线几何端点 = 旋转后的接线柱坐标 */
    const svg = document.querySelector('#phy-svg');
    const hit = svg.querySelector('.wire-g .wire-hit').getAttribute('d');
    out.rot.pathStart = hit.slice(0, 26);

    /* ---- 缩放 ---- */
    r1.scale = 1.4; P.res = A.solveCircuit(); A.renderPhy();
    await sleep(150);
    out.scale = { tf: document.querySelector('.part-g[data-id="' + r1.id + '"]').getAttribute('transform').includes('scale(1.4)') };

    /* ---- 导线走向四向循环 ---- */
    r1.rot = 0; r1.scale = 1;
    const routes = [];
    for (let k = 0; k < 4; k++) {
      P.wires[0].route = k;
      A.renderPhy();
      await sleep(60);
      const d = svg.querySelector('.wire-g .wire-hit').getAttribute('d');
      routes.push({ k, kind: /C/.test(d) ? 'curve' : 'poly', seg: (d.match(/L/g) || []).length });
    }
    out.routes = routes;

    /* ---- 选中导线 → 属性卡出现走向按钮 ---- */
    P.selWire = 0; P.sel = null; A.renderPhy(); A.renderPhyInspector();
    await sleep(150);
    out.wireCard = {
      on: document.querySelector('#phy-inspector').classList.contains('on'),
      routeBtns: document.querySelectorAll('#phy-inspector [data-route]').length,
      selClass: !!svg.querySelector('.wire-g.sel'),
    };
    /* 点第 3 个走向按钮（正交折线） */
    const rb = document.querySelector('#phy-inspector [data-route="3"]');
    if (rb) rb.click();
    await sleep(150);
    out.routeClick = P.wires[0].route;

    /* ---- 符号视图下同样支持 ---- */
    document.getElementById('phy-mode').click();
    await sleep(200);
    A.renderPhy();
    await sleep(100);
    out.sym = { mode: P.mode, svgOk: !!svg.querySelector('.part-g') };

    /* ---- 旋转后仍能正常接线（新加一条线） ---- */
    if (P.mode === 'sym') document.getElementById('phy-mode').click();
    A.preset('series');
    await sleep(250);
    const g2 = P.parts.find(p => p.type === 'switch');
    g2.rot = 180; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await sleep(200);
    out.rotSolve = { I: +Math.abs(P.res.battI).toFixed(4), ok: !!P.res.ok };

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
fs.writeFileSync('probe46.html', html);
console.log('probe46 ok');
