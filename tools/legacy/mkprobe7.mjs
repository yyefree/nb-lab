/* 全量实验模板体检：逐个载入，记录自动推进到第几步、各步判定真假 */
import fs from 'node:fs';

const srcFile = process.argv[2] || 'index.html';
const html = fs.readFileSync(srcFile, 'utf8');
const inject = `<script>window.__errs=[];window.addEventListener('error',e=>window.__errs.push(String(e.message||e.error)));</script>`;
const probe = `
<script type="module">
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
setTimeout(async function(){
  const out={chem:[],phy:[],errs:null};
  try{
    const NB=window.NB;
    for (const view of ['chem','phy']) {
      const list=NB.catalog[view];
      for (let i=0;i<list.length;i++){
        NB.api.expStart(view,i);
        await sleep(2400);
        const E=NB.state.EXP;
        out[view].push({
          name:list[i].name.slice(0,14),
          step:E.step, total:list[i].steps.length, score:E.score,
          conds:list[i].steps.map(s=>{try{return s.c()?1:0}catch(e){return 'E'}})
        });
      }
    }
    out.errs=window.__errs;
  }catch(e){ out.fatal=String(e&&e.stack||e); }
  document.body.insertAdjacentHTML('beforeend','<pre id="T">'+JSON.stringify(out)+'</pre>');
},1200);
</script>
`;
fs.writeFileSync('_probe7.html', html.replace('</head>', inject + '</head>').replace('</body>', probe + '</body>'));
console.log('_probe7.html 已生成');
