import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html','utf8');
const s = `
<script>
setTimeout(async () => {
  const R={}; const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const sc=()=>{const e=document.querySelector('#phy-steps .sc');return e?e.textContent.trim():''};
  try{
    const NB=window.NB,A=NB.api,P=NB.state.P;
    document.querySelector('.tab[data-view="phy"]').click(); await sleep(300);

    /* 一、双掷开关：3V + spdt + 10Ω / 20Ω */
    A.preset('spdt'); await sleep(300);
    const s1=P.parts.find(p=>p.type==='spdt');
    const r1=P.parts.find(p=>p.type==='resistor'&&p.props.r===10);
    const r2=P.parts.find(p=>p.type==='resistor'&&p.props.r===20);
    const I=id=>+Math.abs((P.res.branch[id]||{I:0}).I).toFixed(4);
    R.spdt_p1={pos:s1.props.pos, I10:I(r1.id), I20:I(r2.id)};
    s1.props.pos=1; P.res=A.solveCircuit(); A.renderPhy();
    R.spdt_p2={pos:s1.props.pos, I10:I(r1.id), I20:I(r2.id)};
    /* 符号视图也能解 */
    A.setPhyView&&0;
    P.mode='sym'; A.renderPhy(); R.symOk=!!(P.res&&P.res.ok); P.mode='real'; A.renderPhy();

    /* 二、电池组：3 节 vs 6 节 */
    A.preset('cell'); await sleep(300);
    const bt=P.parts.find(p=>p.type==='battery2');
    R.cell3={cells:bt.props.cells,E:+bt.props.voltage,r:+bt.props.r,I:+P.res.battI.toFixed(4),U:+P.res.battU.toFixed(3)};
    bt.props.cells=6; bt.props.voltage=9; bt.props.r=1.8;
    P.res=A.solveCircuit(); A.renderPhy();
    R.cell6={cells:6,E:bt.props.voltage,r:bt.props.r,I:+P.res.battI.toFixed(4),U:+P.res.battU.toFixed(3)};
    bt.props.cells=3; bt.props.voltage=4.5; bt.props.r=0.9;
    P.res=A.solveCircuit(); A.renderPhy();

    /* 三、模板 18 时间线 */
    R.t18=NB.catalog.phy[17].name; R.t19=NB.catalog.phy[18].name;
    A.expStart('phy',17); await sleep(600);
    const tl=[];
    const tick=async(t,ms)=>{await sleep(ms||800);tl.push(t+' '+sc());};
    await tick('载入',400);
    let sd=P.parts.find(p=>p.type==='spdt'); sd.props.pos=0; P.res=A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('p1');
    sd.props.pos=1; P.res=A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('p2',1800);
    sd.props.pos=0; P.res=A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick('回p1',1800); await tick('结算',1200);
    R.tl18=tl;
    R.dots18=[...document.querySelectorAll('#phy-steps .st-dots i')].filter(n=>n.className==='done').length;

    /* 四、模板 19 时间线 */
    A.expStart('phy',18); await sleep(600);
    const tl2=[];
    const tick2=async(t,ms)=>{await sleep(ms||800);tl2.push(t+' '+sc());};
    const b2=()=>P.parts.find(p=>p.type==='battery2');
    const sw2=P.parts.find(p=>p.type==='switch');
    sw2.props.closed=true; P.res=A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick2('闭合',700);
    b2().props.cells=6; b2().props.voltage=9; b2().props.r=1.8; P.res=A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick2('6节',800); await tick2('U',800);
    b2().props.cells=3; b2().props.voltage=4.5; b2().props.r=0.9; P.res=A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
    await tick2('3节',900); await tick2('结算',900);
    R.tl19=tl2;
    R.dots19=[...document.querySelectorAll('#phy-steps .st-dots i')].filter(n=>n.className==='done').length;
    R.ver=NB.version;
    R.counts={chem:NB.catalog.chem.length, phy:NB.catalog.phy.length, libBtns:document.querySelectorAll('#phy-tools .tool').length};
    R.errs=window.__errs||[];
  }catch(e){R.fatal=String(e.stack||e);}
  const pre=document.createElement('pre');pre.id='T';pre.textContent=JSON.stringify(R);document.body.appendChild(pre);
},1200);
</script>`;
fs.writeFileSync('probe45.html', html.replace('</body>', s+'</body>'));
console.log('probe45 ok');
