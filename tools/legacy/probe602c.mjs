const url='http://127.0.0.1:5199/index.html';
const probe=await fetch('http://127.0.0.1:9222/json/new?'+encodeURIComponent(url),{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(probe.webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const send=(m,p)=>new Promise(r=>{const rid=++id;const h=e=>{const o=JSON.parse(e.data);if(o.id===rid){ws.removeEventListener('message',h);r(o.result)}};ws.addEventListener('message',h);ws.send(JSON.stringify({id:rid,method:m,params:p}))});
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'EXC '+(r.exceptionDetails.exception?.description||'').split('\n')[0];return r.result?r.result.value:undefined};
await send('Page.enable',{});
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:3,mobile:true});
await new Promise(r=>setTimeout(r,3200));
await ev(`NB.api.openConsole && NB.api.openConsole()`);
await new Promise(r=>setTimeout(r,800));
console.log(await ev(`(()=>{
  const d=s=>{const el=document.querySelector(s);if(!el)return null;const r=el.getBoundingClientRect();const cs=getComputedStyle(el);
    return {r:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],dir:cs.flexDirection,disp:cs.display,wrap:cs.flexWrap};};
  return JSON.stringify({console:d('.console'),head:d('.cf-head'),title:d('.cf-title'),tools:d('.cf-tools'),bar:d('.cf-bar'),tabs:d('.cf-tabs'),body:d('.cf-body'),grid:d('.cf-grid')},null,1);
})()`));
await fetch('http://127.0.0.1:9222/json/close/'+probe.id);ws.close();
