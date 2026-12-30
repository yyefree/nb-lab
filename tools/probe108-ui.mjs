/* tools/probe108-ui.mjs — v5.107 其它学科与浮层的手机/平板适配自检
 * 覆盖：物理电学/力学/光热三个库的收起、更多面板、文件控制台
 * 产出：shots/ui107/other_*.png
 */
import fs from 'node:fs';
import path from 'node:path';

const url = process.argv[2] || 'http://127.0.0.1:5199/index.html';
const root = path.resolve(import.meta.dirname, '..');
const shotDir = path.join(root, 'shots', 'ui107');
fs.mkdirSync(shotDir, { recursive: true });

const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then((r) => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const send = (method, params) => new Promise((r) => {
  const rid = ++id;
  const h = (e) => { const m = JSON.parse(e.data); if (m.id === rid) { ws.removeEventListener('message', h); r(m.result); } };
  ws.addEventListener('message', h);
  ws.send(JSON.stringify({ id: rid, method, params: params || {} }));
});
const exceps = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') exceps.push(((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text || '').split('\n')[0]);
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Runtime.enable');
await send('Page.enable');
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __err: (r.exceptionDetails.exception || {}).description || r.exceptionDetails.text };
  return r.result.value;
};
const shot = async (n) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(shotDir, n), Buffer.from(r.data, 'base64'));
};
let pass = 0, fail = 0;
const ck = (n, c, x) => { console.log((c ? '  ✓ ' : '  ✗ ') + n + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); c ? pass++ : fail++; };

for (const vp of [{ w: 390, h: 844, m: true }, { w: 1280, h: 800, m: false }]) {
  console.log(`\n[${vp.w}×${vp.h}]`);
  await send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.m });
  await send('Page.navigate', { url });
  await sleep(2200);

  for (const key of ['phy', 'mech', 'opt']) {
    const r = await ev(`(function(){
      var tab=document.querySelector('.tab[data-view="${key}"]');
      if(!tab) return {__noTab:true};
      tab.click();
      var v=document.querySelector('#view-${key}');
      var btn=v.querySelector('.lib-toggle');
      if(!btn) return {__noBtn:true};
      var before=v.querySelector('.canvas-wrap').getBoundingClientRect();
      btn.click();
      var after=v.querySelector('.canvas-wrap').getBoundingClientRect();
      var b=btn.getBoundingClientRect();
      var res={cls:v.classList.contains('lib-collapsed'),
        grew:(Math.round(after.width)>Math.round(before.width)+20||Math.round(after.height)>Math.round(before.height)+20),
        inView:b.bottom<=window.innerHeight+1&&b.right<=window.innerWidth+1,
        arrow:btn.textContent};
      btn.click();
      res.back=!v.classList.contains('lib-collapsed');
      return res;})()`);
    ck(key + ' 库可收起', r && r.cls === true, r);
    ck(key + ' 收起后画布变大', r && r.grew === true, r && { grew: r.grew });
    ck(key + ' 开关留在视口内', r && r.inView === true, r);
    ck(key + ' 可原路展开', r && r.back === true, r);
    await shot(`other_${key}_${vp.w}.png`);
  }

  const more = await ev(`(function(){
    var b=document.querySelector('#more-btn,#act-more,.act-more-btn');
    if(!b) return {__noBtn:true};
    b.click();
    var p=document.querySelector('.act-pop');
    if(!p) return {__noPop:true};
    var r=p.getBoundingClientRect();
    return {open:r.width>0&&r.height>0,
      inView:r.left>=-1&&r.right<=window.innerWidth+1&&r.top>=-1&&r.bottom<=window.innerHeight+1,
      w:Math.round(r.width),h:Math.round(r.height),items:p.querySelectorAll('button').length};})()`);
  ck('更多面板在视口内', more && more.open === true && more.inView === true, more);
  await shot(`other_more_${vp.w}.png`);
  await send('Page.navigate', { url });
  await sleep(1600);

  const cf = await ev(`(function(){document.querySelector('#open-console').click(); return 1;})()`);
  await sleep(700); /* 等开合动画落定再量 */
  const cfBox = await ev(`(function(){
    var p=document.querySelector('.console');
    if(!p) return {__noPop:true};
    var r=p.getBoundingClientRect();
    return {w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top),bottom:Math.round(r.bottom),
      inView:r.left>=-1&&r.right<=window.innerWidth+1&&r.top>=-1&&r.bottom<=window.innerHeight+1,
      hScroll:document.documentElement.scrollWidth>window.innerWidth};})()`);
  ck('文件控制台不超出视口', cfBox && cfBox.inView === true && cfBox.hScroll === false, cfBox);
  await shot(`other_cf_${vp.w}.png`);
  await send('Page.navigate', { url });
  await sleep(1500);
}

ck('全程无未捕获异常', exceps.length === 0, exceps.slice(0, 3));
console.log(`\nv5.107 其它学科/浮层自检：${pass} 过 / ${fail} 失败`);
ws.close();
process.exit(fail ? 1 : 0);
