import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html','utf8');
const s = `
<script>
setTimeout(async () => {
  const R={}; const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const score=()=>{const e=document.querySelector('#phy-steps .sc');return e?e.textContent.trim():''};
  const dots=()=>[...document.querySelectorAll('#phy-steps .st-dots i')].map(n=>n.className);
  try{
    const A=window.NB.api,P=window.NB.state.P;
    document.querySelector('.tab[data-view="phy"]').click(); await sleep(300);
    A.expStart('phy',16); await sleep(600);
    const b=P.parts.find(p=>p.type==='bulbt'), s2=P.parts.find(p=>p.type==='switch');
    R.s0={score:score(),dots:dots()};
    b.props.heatT=0; s2.props.closed=false; P.res=A.solveCircuit(); A.renderPhy();
    await sleep(900); R.s1={score:score(),dots:dots()};
    s2.props.closed=true; P.res=A.solveCircuit(); A.renderPhy(); await sleep(700);
    R.s2={score:score(),dots:dots()};
    b.props.heatT=79; P.res=A.solveCircuit(); A.renderPhy(); await sleep(1400);
    R.s3={score:score(),dots:dots()};
    s2.props.closed=false; b.props.heatT=0; P.res=A.solveCircuit(); A.renderPhy(); await sleep(1600);
    R.s4={score:score(),dots:dots()};
    s2.props.closed=true; b.props.heatT=79; P.res=A.solveCircuit(); A.renderPhy(); await sleep(1200);
    R.s5={score:score(),dots:dots()};
  }catch(e){R.fatal=String(e.stack||e);}
  const pre=document.createElement('pre');pre.id='T';pre.textContent=JSON.stringify(R);document.body.appendChild(pre);
},1200);
</script>`;
fs.writeFileSync('probe44.html', html.replace('</body>', s+'</body>'));
console.log('probe44 ok');
