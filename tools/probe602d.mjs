const url='http://127.0.0.1:5199/index.html';
const probe=await fetch('http://127.0.0.1:9222/json/new?'+encodeURIComponent(url),{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(probe.webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const send=(m,p)=>new Promise(r=>{const rid=++id;const h=e=>{const o=JSON.parse(e.data);if(o.id===rid){ws.removeEventListener('message',h);r(o.result)}};ws.addEventListener('message',h);ws.send(JSON.stringify({id:rid,method:m,params:p}))});
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'EXC '+(r.exceptionDetails.exception?.description||'').split('\n')[0];return r.result?r.result.value:undefined};
await send('Page.enable',{});
for(const [w,h] of [[768,1024],[800,1280],[844,390]]){
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:2,mobile:true});
  await new Promise(r=>setTimeout(r,2600));
  const out=await ev(`(async()=>{
    document.querySelector('.tab[data-view=phy]').click();
    await new Promise(r=>setTimeout(r,600));
    NB.api.phy3d.on(true);
    await new Promise(r=>setTimeout(r,900));
    const R=s=>{const el=document.querySelector(s);if(!el)return null;const r=el.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];};
    const bar=R('#phy-3dinfo'),log=R('#phy-meterswrap'),zoom=R('#phy-zoom'),env=R('#phy-energy');
    const hit=(a,b)=>{if(!a||!b)return false;return !(a[0]+a[2]<=b[0]||b[0]+b[2]<=a[0]||a[1]+a[3]<=b[1]||b[1]+b[3]<=a[1]);};
    return JSON.stringify({vp:[${w},${h}],bar,log,zoom,env,barXlog:hit(bar,log),barXzoom:hit(bar,zoom),barXenv:hit(bar,env)});
  })()`);
  console.log(out);
}
await fetch('http://127.0.0.1:9222/json/close/'+probe.id);ws.close();
