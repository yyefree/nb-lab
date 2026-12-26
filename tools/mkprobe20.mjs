import fs from 'fs';
const base = fs.readFileSync('dist/NB虚拟实验室.html','utf8');
const html = base.replace('</body>', `<script>
setTimeout(async () => {
  const NB = window.NB, A = NB.api, C = NB.state.C;
  const R = {};
  A.expStart('chem', 11);
  R.now = C.items.map(v => ({kind:v.kind, vol:v.vol, sol:Object.keys(v.solutes||{}), order:v.order}));
  await new Promise(r=>setTimeout(r,3000));
  R.after3s = C.items.map(v => ({kind:v.kind, vol:v.vol, sol:Object.keys(v.solutes||{}), turb:(v.precip&&v.precip.s)||0, km:v.kmeta}));
  await new Promise(r=>setTimeout(r,5000));
  R.after8s = C.items.map(v => ({kind:v.kind, vol:v.vol, km:v.kmeta}));
  const pre=document.createElement('pre'); pre.id='T'; pre.textContent=JSON.stringify(R); document.body.appendChild(pre);
}, 1500);
</script></body>`);
fs.writeFileSync('_probe_thio.html', html);
console.log('ok');
