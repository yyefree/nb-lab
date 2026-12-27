/* 生成自动化探针页面：node tools/mkprobe.mjs [源html] [输出html] */
import fs from 'node:fs';

const srcFile = process.argv[2] || 'index.html';
const outFile = process.argv[3] || 'probe.html';
const html = fs.readFileSync(srcFile, 'utf8');
const inject = `
<script>window.__errs=[];window.addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));</script>
`;
const probe = `
<script type="module">
setTimeout(function(){
  const T={};
  try{
    T.nb=!!window.NB; T.ver=window.NB&&window.NB.version;
    const {C,P}=window.NB.state, api=window.NB.api, cat=window.NB.catalog;
    const i=cat.chem.findIndex(e=>e.name.indexOf('导管导气')>=0);
    api.expStart('chem',i);
    T.chemItems=C.items.map(v=>v.kind);
    const h=C.items.find(x=>x.kind==='hose');
    T.hose=[h.a,h.b];
    T.chemCount=cat.chem.length; T.phyCount=cat.phy.length;
    api.preset('series',true);
    const b=P.parts.find(p=>p.type==='bulb');
    T.seriesI=+(Math.abs(P.res.branch[b.id].I)).toFixed(4);
    api.preset('magnet',true);
    const em=P.parts.find(p=>p.type==='electromagnet');
    T.magnetOff=+(Math.abs(P.res.branch[em.id].I)).toFixed(4);
    P.parts.find(p=>p.type==='switch').props.closed=true; P.res=api.solveCircuit();
    T.magnetOn=+(Math.abs(P.res.branch[em.id].I)).toFixed(4);
    T.items=document.querySelectorAll('#chem-svg .item-g').length;
    T.libBtns=document.querySelectorAll('#phy-tools .tool').length;
    setTimeout(function(){
      const g=C.items.find(x=>x.kind==='gasjar');
      T.precip=g?JSON.stringify(g.precip):'no';
      T.hoseFlow=h.flow;
      T.step=window.NB.state.EXP.step;
      T.errs=window.__errs;
      document.body.insertAdjacentHTML('beforeend','<pre id="T">'+JSON.stringify(T)+'</pre>');
    },3000);
  }catch(e){
    T.fatal=String(e&&e.stack||e); T.errs=window.__errs;
    document.body.insertAdjacentHTML('beforeend','<pre id="T">'+JSON.stringify(T)+'</pre>');
  }
},900);
</script>
`;
fs.writeFileSync(outFile, html.replace('</head>', inject + '</head>').replace('</body>', probe + '</body>'));
console.log(outFile + ' 已生成');
