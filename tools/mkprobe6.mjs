/* 精细探针：dump 化学场景与步骤判定结果 */
import fs from 'node:fs';

const srcFile = process.argv[2] || 'index.html';
const html = fs.readFileSync(srcFile, 'utf8');
const inject = `<script>window.__errs=[];window.addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));</script>`;
const probe = `
<script type="module">
setTimeout(function(){
  const T={};
  try{
    const NB=window.NB, {C}=NB.state, api=NB.api;
    const i=NB.catalog.chem.findIndex(e=>e.name.indexOf('导管导气')>=0);
    api.expStart('chem',i);
    T.def=NB.state.EXP.def&&NB.state.EXP.def.name;
    T.timer=!!NB.state.EXP.timer;
    T.items=C.items.map(v=>({k:v.kind,vol:v.vol,sol:v.solutes,solids:v.solids,gas:v.gas,gasType:v.gasType,heat:v.heating}));
    setTimeout(function(){
      T.step1=NB.state.EXP.step; T.score=NB.state.EXP.score;
      T.steps=NB.state.EXP.def.steps.map((s,k)=>{let r='err';try{r=!!s.c()}catch(e){r='E:'+e.message}return r;});
      T.stepsBox=document.querySelector('#chem-steps').className+'|'+document.querySelector('#chem-steps').textContent.slice(0,80);
      T.items2=C.items.map(v=>({k:v.kind,gas:v.gas,gt:v.gasType,p:v.precip}));
      T.errs=window.__errs;
      document.body.insertAdjacentHTML('beforeend','<pre id="T">'+JSON.stringify(T)+'</pre>');
    },2600);
  }catch(e){
    T.fatal=String(e&&e.stack||e); document.body.insertAdjacentHTML('beforeend','<pre id="T">'+JSON.stringify(T)+'</pre>');
  }
},1200);
</script>
`;
fs.writeFileSync('_probe6.html', html.replace('</head>', inject + '</head>').replace('</body>', probe + '</body>'));
console.log('_probe6.html 已生成');
