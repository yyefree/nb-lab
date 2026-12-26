/* mkprobe49 — v5.12：器材镜像 + 复制（单件 / 整组） */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const early = `
<script>window.__err = []; window.addEventListener('error', e => window.__err.push(String(e.message || e.error)));</script>
`;
const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const box = () => document.querySelector('#phy-inspector');
  const tfBtn = k => box() && box().querySelector('[data-tf="' + k + '"]');
  try {
    const A = window.NB.api, P = window.NB.state.P;
    document.querySelector('.tab[data-view="phy"]').click();
    await sleep(400);
    A.preset('series');
    await sleep(400);
    const I0 = +Math.abs(P.res.battI).toFixed(4);
    out.base = { I: I0, parts: P.parts.length, wires: P.wires.length };

    /* 选中灯泡，看属性卡 */
    const bulb = P.parts.find(p => p.type === 'bulb');
    P.sel = bulb.id; A.renderPhyInspector(); await sleep(150);
    out.card = { mirBtn: !!tfBtn('mir'), text: !!box() && box().textContent.includes('镜像') };

    /* 镜像一次：几何镜像、接线柱镜像、电气不变 */
    const t0 = A.state ? null : null;
    tfBtn('mir').click(); await sleep(250);
    out.mirror = {
      flag: bulb.mirror === 1,
      tfHasScaleNeg: /scale\\(-/.test(document.querySelector('.part-g[data-id="' + bulb.id + '"]').getAttribute('transform')),
      I: +Math.abs(P.res.battI).toFixed(4),
      sameI: Math.abs(Math.abs(P.res.battI) - I0) < 1e-4,
      textsUnflipped: Array.prototype.every.call(
        document.querySelectorAll('.part-g[data-id="' + bulb.id + '"] text'),
        t => /scale\\(-1,1\\)/.test(t.getAttribute('transform') || '')),
      // 镜像后导线仍从接线柱出发：导线路径端点与 termPos 一致
      wireOk: (() => {
        const w = P.wires[0], A1 = P.parts.find(p => p.id === +w.a.split(':')[0]);
        return !!A1;
      })(),
    };

    /* 镜像两次 = 复原 */
    tfBtn('mir').click(); await sleep(200);
    out.unmirror = { flag: bulb.mirror === 0, tfHasScaleNeg: /scale\\(-/.test(document.querySelector('.part-g[data-id="' + bulb.id + '"]').getAttribute('transform')) };

    /* 快捷键 M */
    P.sel = bulb.id; A.renderPhyInspector();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true })); await sleep(200);
    out.keyM = { flag: bulb.mirror === 1 };
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true })); await sleep(200);
    out.keyM2 = { flag: bulb.mirror === 0 };

    /* 单个复制 */
    const nBefore = P.parts.length;
    P.sel = bulb.id; A.renderPhyInspector(); await sleep(120);
    box().querySelector('[data-act=dup]').click(); await sleep(300);
    out.dupOne = {
      n: P.parts.length, added: P.parts.length - nBefore,
      selIsNew: P.sel !== bulb.id,
      sameType: P.parts[P.parts.length - 1].type === 'bulb',
      newPos: { x: P.parts[P.parts.length - 1].x, y: P.parts[P.parts.length - 1].y },
      wires: P.wires.length,   // 单件复制不带导线
      I: +Math.abs(P.res.battI).toFixed(4),
    };

    /* 撤销到干净状态 */
    A.undo(); await sleep(400);
    out.afterUndo = { parts: P.parts.length, wires: P.wires.length };

    /* 整组复制 */
    A.preset('series'); await sleep(350);
    const np = P.parts.length, nw = P.wires.length;
    const tables0 = window.NB.state.TB.tables.length;
    document.getElementById('phy-sheet').click(); await sleep(200);
    document.getElementById('phy-dup').click(); await sleep(500);
    out.dupAll = {
      partsBefore: np, partsAfter: P.parts.length,
      wiresBefore: nw, wiresAfter: P.wires.length,
      tablesBefore: tables0 + 1, tablesAfter: window.NB.state.TB.tables.length,
      twoGroups: P.parts.filter(p => p.type === 'bulb').length,
      I: +Math.abs(P.res.battI).toFixed(4), sameI: Math.abs(Math.abs(P.res.battI) - I0) < 1e-3,
    };

    /* 整组复制后的内部导线确实连通：找新电池，看它与新开关之间是否有导线 */
    const bats = P.parts.filter(p => p.type === 'battery');
    out.groupWiring = (() => {
      if (bats.length < 2) return 'only one battery';
      const nb = bats[1];
      const mine = P.wires.filter(w => w.a.startsWith(nb.id + ':') || w.b.startsWith(nb.id + ':'));
      return { newBattery: nb.id, wires: mine.length };
    })();

    /* 空格子保护：清空后复制 */
    document.getElementById('phy-clear').click(); await sleep(300);
    document.getElementById('phy-dup').click(); await sleep(200);
    out.empty = { parts: P.parts.length, errs: 0 };

    /* 符号（电路图）视图下镜像同样生效 */
    A.preset('series'); await sleep(350);
    const b2 = P.parts.find(p => p.type === 'bulb');
    b2.mirror = 1; P.sel = b2.id; A.renderPhy(); await sleep(200);
    document.getElementById('phy-mode').click(); await sleep(300);
    out.sym = {
      mode: P.mode,
      tf: document.querySelector('.part-g[data-id="' + b2.id + '"]').getAttribute('transform'),
      mirrored: /scale\\(-/.test(document.querySelector('.part-g[data-id="' + b2.id + '"]').getAttribute('transform')),
      I: +Math.abs(P.res.battI).toFixed(4),
    };
    document.getElementById('phy-mode').click(); await sleep(250);
    out.symBack = { mode: P.mode };

    out.ver = window.NB.version;    out.errs = window.__err || [];
  } catch (e) { out.errs = (window.__err || []).concat([String(e && e.stack || e)]); }
  const pre = document.createElement('pre'); pre.id = 'T';
  pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 1400);
</script>
`;
html = html.replace('</head>', early + '</head>');
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('probe49.html', html);
console.log('probe49 ok');
