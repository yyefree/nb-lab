/* 生成 v4.1 截图页：node tools/mkshot2.mjs weigh|meter */
import fs from 'node:fs';

const which = process.argv[2] || 'weigh';
const html = fs.readFileSync('index.html', 'utf8');
const weigh = `
<script type="module">
setTimeout(function(){
  const NB=window.NB;
  NB.api.addItem('beaker'); NB.api.addItem('flask');
  setTimeout(function(){
    document.querySelector('.reagent[data-sp="caco3"]').click();
    const r=document.querySelector('.w-range'); r.value=2.5; r.dispatchEvent(new Event('input'));
  },300);
},700);
</script>`;
const meter = `
<script type="module">
setTimeout(function(){
  const NB=window.NB, P=NB.state.P, api=NB.api;
  document.querySelector('.tab[data-view="phy"]').click();
  api.preset('series',true);
  const am=P.parts.find(p=>p.type==='ammeter');
  P.sel=am.id;
  P.res=api.solveCircuit(); api.renderPhy(); api.renderPhyInspector();
},700);
</script>`;
fs.writeFileSync('_shot2_' + which + '.html', html.replace('</body>', (which === 'weigh' ? weigh : meter) + '</body>'));
console.log('_shot2_' + which + '.html 已生成');
