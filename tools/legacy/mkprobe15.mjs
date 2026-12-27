/* 托盘天平称量探针 */
import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8');
const inject = `<script>window.__errs=[];window.addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));</script>`;
const probe = `
<script type="module">
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
setTimeout(async function(){
  const T={};
  try{
    const NB=window.NB, {C}=NB.state;
    NB.api.addItem('beaker');
    await sleep(300);
    // 1. 点固体试剂 → 应该弹称量框
    document.querySelector('.reagent[data-sp="caco3"]').click();
    await sleep(250);
    T.mask=!!document.querySelector('.weigh-mask.on');
    T.hd=document.querySelector('.weigh-hd b').textContent;
    // 2. 调滑块到 2.5 并确定
    const rng=document.querySelector('.w-range');
    rng.value=2.5; rng.dispatchEvent(new Event('input'));
    T.read=document.querySelector('.w-val').textContent;
    document.querySelector('.weigh-ok').click();
    await sleep(250);
    T.maskAfter=!!document.querySelector('.weigh-mask.on');
    T.pick=C.pick; T.pickMass=C.pickMass;
    // 3. 加入容器
    const b=C.items.find(v=>v.kind==='beaker');
    NB.api.addReagent(b,'caco3',C.pickMass);
    await sleep(200);
    T.solids=JSON.stringify(b.solids);
    // 4. 加酸看反应量与沉淀
    NB.api.addReagent(b,'hcl');
    await sleep(300);
    T.precip=JSON.stringify(b.precip);
    T.log=document.querySelector('#chem-log')?document.querySelector('#chem-log').textContent.slice(0,120):'-';
    T.errs=window.__errs;
    document.body.insertAdjacentHTML('beforeend','<pre id="T">'+JSON.stringify(T)+'</pre>');
  }catch(e){
    T.fatal=String(e&&e.stack||e); T.errs=window.__errs;
    document.body.insertAdjacentHTML('beforeend','<pre id="T">'+JSON.stringify(T)+'</pre>');
  }
},1200);
</script>
`;
fs.writeFileSync('_probe15.html', html.replace('</head>', inject + '</head>').replace('</body>', probe + '</body>'));
console.log('_probe15.html 已生成');
