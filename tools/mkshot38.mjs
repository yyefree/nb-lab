/* mkshot38 — v5.11 文件控制台截图：res（精品资源网格）| mine（我的实验 + 回收站）
   注意：headless 的 --screenshot 在首帧即抓图，定时器里改的 DOM 抓不到，所以这里全部同步执行。 */
import fs from 'fs';
const mode = process.argv[2] || 'res';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const script = `
<script>
(() => {
  try {
    const A = window.NB.api, CS = window.NB.state.CONSOLE;
    try { localStorage.removeItem('nbConsole.v1'); } catch (e) {}
    CS.mine.length = 0; CS.trash.length = 0; CS.fav.length = 0;
    document.querySelector('.tab[data-view="phy"]').click();
    A.preset('series');
    if ('${mode}' === 'res') {
      A.openConsole('res');
      const fav = document.querySelector('#cf-body .cf-fav');
      if (fav) fav.click();
      const g = document.querySelector('#cf-grade [data-grade="初中"]');
      if (g) g.click();
    } else {
      document.getElementById('doc-title').textContent = '串联电路 · 电流规律验证';
      document.getElementById('open-console').click();
      document.getElementById('cf-save').click();
      A.closeConsole();
      A.preset('parallel');
      document.getElementById('doc-title').textContent = '并联电路 · 干路支路电流';
      document.getElementById('open-console').click();
      document.getElementById('cf-save').click();
      A.openConsole('mine');
      if ('${mode}' === 'trash') {
        const del = document.querySelectorAll('#cf-body [data-mdel]');
        if (del[0]) del[0].click();
        document.querySelector('#cf-tabs [data-tab="trash"]').click();
      }
    }
    window.__ready = 1;
  } catch (e) {
    const p = document.createElement('pre'); p.id = 'E';
    p.textContent = String(e && e.stack || e);
    document.body.appendChild(p);
  }
})();
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot38.html', html);
console.log('shot38 ' + mode + ' ok');
