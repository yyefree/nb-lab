/* 生成截图用页面：node tools/mkshot.mjs chem|phy */
import fs from 'node:fs';

const which = process.argv[2] || 'chem';
const html = fs.readFileSync('index.html', 'utf8');
const chem = `
<script type="module">
setTimeout(function(){
  const NB=window.NB, api=NB.api;
  const i=NB.catalog.chem.findIndex(e=>e.name.indexOf('导管导气')>=0);
  api.expStart('chem',i);
  document.body.classList.remove('present');
},800);
</script>`;
const phy = `
<script type="module">
setTimeout(function(){
  const NB=window.NB, api=NB.api;
  document.querySelector('.tab[data-view="phy"]').click();
  api.preset('magnet',true);
  const sw=NB.state.P.parts.find(p=>p.type==='switch'); sw.props.closed=true;
  NB.state.P.res=api.solveCircuit(); api.renderPhy(); api.renderPhyInspector();
},800);
</script>`;
fs.writeFileSync('_shot_' + which + '.html', html.replace('</body>', (which === 'chem' ? chem : phy) + '</body>'));
console.log('_shot_' + which + '.html 已生成');
