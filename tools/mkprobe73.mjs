/* mkprobe73 — v5.34 取证：材质表 / 面板丝印 / 高光与轮廓光 / 软阴影 / 帧率 */
import fs from 'fs';
const inject = `
<pre id="T" style="position:fixed;left:-9999px">boot</pre>
<script>
window.__err = [];
window.addEventListener('error', e => window.__err.push(String(e.message) + ' @' + (e.filename||'').split('/').pop() + ':' + e.lineno));
setTimeout(async () => {
  const A = window.NB.api, S = window.NB.state, P3 = A.phy3d;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    await sleep(250);
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(150);
    A.preset('series', true);
    await sleep(200);

    /* s1 材质表命中：调色板里的金属/玻璃/塑料各自拿到正确材质 */
    const pa = (() => {
      const parts = S.P.parts;
      return parts.map(p => p.type);
    })();
    out.s1 = {
      brass: P3.mat([214, 176, 96]),
      glass: P3.mat([196, 226, 240]),
      body: P3.mat([226, 232, 240]),
      unknown: P3.mat([1, 2, 3]),
      types: pa
    };

    /* s2 面板丝印：类型 → 文案 */
    const byType = {};
    S.P.parts.forEach(p => { byType[p.type] = P3.label(p); });
    out.s2 = byType;

    /* s3 高光/轮廓光：同一基色、不同朝向的面，颜色必须不同且朝光面更亮 */
    const col = [226, 232, 240];
    const up = P3.shade({ x: 0, y: 1, z: 0 }, { x: 1, y: 1, z: 0 }, { x: 0, y: 1, z: 1 }, col);
    const dn = P3.shade({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, col);
    const lum = s => { const m = s.match(/rgb\\((\\d+),(\\d+),(\\d+)\\)/); return m ? (+m[1] + +m[2] + +m[3]) / 3 : -1; };
    out.s3 = { up: lum(up), down: lum(dn), diff: +(lum(up) - lum(dn)).toFixed(1), upStr: up };

    /* s4 金属拉丝：brass 相邻两面的亮度不完全一致（同一朝向也有纹理起伏） */
    const a1 = P3.shade({ x: 0.11, y: 0.20, z: 0.30 }, { x: 1.11, y: 0.20, z: 0.30 }, { x: 0.11, y: 0.20, z: 1.30 }, [214, 176, 96]);
    const a2 = P3.shade({ x: 0.11, y: 0.37, z: 0.30 }, { x: 1.11, y: 0.37, z: 0.30 }, { x: 0.11, y: 0.37, z: 1.30 }, [214, 176, 96]);
    out.s4 = { a1, a2, texed: a1 !== a2 };

    /* s5 打开 3D：帧率、面数、canvas 是否真的画出了内容（取像素多样性） */
    P3.on(true);
    await sleep(2200);
    const st = P3.stats();
    const cv = document.getElementById('phy3d');
    let variety = 0;
    try {
      const c2 = document.createElement('canvas');
      c2.width = 160; c2.height = 120;
      const g2 = c2.getContext('2d');
      g2.drawImage(cv, 0, 0, 160, 120);
      const data = g2.getImageData(0, 0, 160, 120).data;
      const set = new Set();
      for (let i = 0; i < data.length; i += 4) set.add((data[i] >> 3) + ',' + (data[i + 1] >> 3) + ',' + (data[i + 2] >> 3));
      variety = set.size;
    } catch (e) { variety = -1; }
    out.s5 = { on: st.on, faces: st.faces, fps: st.fps, variety, canvasW: cv.width, canvasH: cv.height };

    /* s6 相机转动后仍需有画面（高光跟着视线走，不能变黑） */
    P3.orbit(0.5, -0.15);
    await sleep(900);
    let variety2 = 0;
    try {
      const c2 = document.createElement('canvas');
      c2.width = 160; c2.height = 120;
      const g2 = c2.getContext('2d');
      g2.drawImage(cv, 0, 0, 160, 120);
      const data = g2.getImageData(0, 0, 160, 120).data;
      const set = new Set();
      for (let i = 0; i < data.length; i += 4) set.add((data[i] >> 3) + ',' + (data[i + 1] >> 3) + ',' + (data[i + 2] >> 3));
      variety2 = set.size;
    } catch (e) { variety2 = -1; }
    out.s6 = { cam: P3.cam(), variety2, stillDrawn: variety2 > 20 };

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
fs.writeFileSync('probe73.html', html.replace('</body>', inject + '</body>'));
console.log('probe73.html 已生成');
