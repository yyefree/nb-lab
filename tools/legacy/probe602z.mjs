const url='http://127.0.0.1:5199/index.html';
const probe=await fetch('http://127.0.0.1:9222/json/new?'+encodeURIComponent(url),{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(probe.webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const send=(m,p)=>new Promise(r=>{const rid=++id;const h=e=>{const o=JSON.parse(e.data);if(o.id===rid){ws.removeEventListener('message',h);r(o.result)}};ws.addEventListener('message',h);ws.send(JSON.stringify({id:rid,method:m,params:p}))});
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'EXC '+(r.exceptionDetails.exception?.description||'').split('\n')[0];return r.result?r.result.value:undefined};
await send('Page.enable',{});
for(const [w,h,d] of [[390,844,3],[844,390,3],[375,667,2]]){
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:d,mobile:true});
  await new Promise(r=>setTimeout(r,700));
  console.log(w+'x'+h, await ev(`(()=>{const g=s=>{const el=document.querySelector(s);if(!el)return null;const r=el.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]};return JSON.stringify({stage:g('#chem-stage'),zoom:g('#chem-zoom'),env:g('#chem-env'),log:g('#chem-logwrap'),card:g('#chem-inspector')})})()`));
}
await fetch('http://127.0.0.1:9222/json/close/'+probe.id);ws.close();
