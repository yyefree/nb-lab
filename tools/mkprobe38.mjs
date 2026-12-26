import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html','utf8');
const s = `
<script>
window.__errs=[];
window.addEventListener('error',e=>window.__errs.push(String(e.message)));
window.addEventListener('unhandledrejection',e=>window.__errs.push(String(e.reason)));
setTimeout(()=>{
  const T={};
  try{
    const NB=window.NB,api=NB.api,P=NB.state.P;
    T.nb=!!NB; T.ver=NB.version;
    T.chemCount=NB.catalog.chem.length; T.phyCount=NB.catalog.phy.length;
    T.libBtns=document.querySelectorAll('#phy-tools .tool').length;
    api.preset('series',true);
    const b=P.parts.find(p=>p.type==='bulb')||P.parts.find(p=>p.type==='resistor');
    T.seriesI=+(Math.abs(P.res.branch[b.id].I)).toFixed(4);
    api.preset('temp',true);
    const bt=P.parts.find(p=>p.type==='bulbt');
    T.tempBulb=!!bt; T.tempIcold=+(Math.abs(P.res.branch[bt.id].I)).toFixed(4);
    T.errs=window.__errs;
  }catch(e){T.fatal=String(e&&e.stack||e);T.errs=window.__errs;}
  document.body.insertAdjacentHTML('beforeend','<pre id="T">'+JSON.stringify(T)+'</pre>');
},1500);
</script>`;
fs.writeFileSync('probe43.html', html.replace('</body>', s+'</body>'));
console.log('probe43 ok');
