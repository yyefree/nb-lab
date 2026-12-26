/* mkshot39 — v5.12 截图：mirror（器材镜像 + 属性卡）| dup（复制整组） — 同步执行，规避首帧抓图 */
import fs from 'fs';
const mode = process.argv[2] || 'mirror';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
(() => {
  try {
    const A = window.NB.api, P = window.NB.state.P;
    document.querySelector('.tab[data-view="phy"]').click();
    A.preset('series');
    const bulb = P.parts.find(p => p.type === 'bulb');
    if ('${mode}' === 'mirror') {
      bulb.mirror = 1; bulb.scale = 1.15;
      const bat = P.parts.find(p => p.type === 'battery');
      bat.mirror = 1;
      P.sel = bulb.id;
      A.renderPhy(); A.renderPhyInspector();
      A.setStatus2('灯泡与电源已左右镜像：接线柱随符号翻转，电流仍 0.1422 A', true);
    } else {
      A.openConsole && 0;
      document.getElementById('phy-dup').click();
      A.setStatus2('已复制整套器材：10 个元件 + 10 根导线，两套电路各自独立读数', true);
    }
  } catch (e) {
    const p = document.createElement('pre'); p.id = 'E';
    p.textContent = String(e && e.stack || e); document.body.appendChild(p);
  }
})();
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot39.html', html);
console.log('shot39 ' + mode + ' ok');
