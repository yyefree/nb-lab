/* 撤销/重做探针（操作间拉开间隔，避免合并） */
import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8');
const inject = `<script>window.__errs=[];window.addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));</script>`;
const probe = `
<script type="module">
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
setTimeout(async function(){
  const T={};
  try{
    const NB=window.NB, {C,P}=NB.state;
    T.n0=C.items.length;
    NB.api.addItem('beaker');
    await sleep(1000);
    T.afterAdd1=C.items.length;
    NB.api.addItem('flask');
    await sleep(1000);
    T.afterAdd2=C.items.length;
    NB.api.addItem('dish');
    await sleep(1000);
    T.afterAdd3=C.items.length;
    NB.api.undo(); await sleep(400); T.undo1=C.items.map(v=>v.kind).join(',');
    NB.api.undo(); await sleep(400); T.undo2=C.items.map(v=>v.kind).join(',');
    NB.api.redo(); await sleep(400); T.redo1=C.items.map(v=>v.kind).join(',');
    // 化学段：加试剂后撤销，检查溶液是否回退
    const b=C.items.find(v=>v.kind==='beaker');
    if(b){ NB.api.addReagent(b,'cuso4'); await sleep(1000); }
    T.beforeUndoReagent=b?Object.keys(b.solutes).join(','):'-';
    NB.api.undo(); await sleep(400);
    const b2=C.items.find(v=>v.kind==='beaker');
    T.afterUndoReagent=b2?Object.keys(b2.solutes).join(','):'-';
    T.errs=window.__errs;
    document.body.insertAdjacentHTML('beforeend','<pre id="T">'+JSON.stringify(T)+'</pre>');
  }catch(e){
    T.fatal=String(e&&e.stack||e); T.errs=window.__errs;
    document.body.insertAdjacentHTML('beforeend','<pre id="T">'+JSON.stringify(T)+'</pre>');
  }
},1500);
</script>
`;
fs.writeFileSync('_probe8.html', html.replace('</head>', inject + '</head>').replace('</body>', probe + '</body>'));
console.log('_probe8.html 已生成');
