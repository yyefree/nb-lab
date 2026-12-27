/* audit604.mjs — 力学视图在手机/平板/桌面视口下的布局体检
   node tools/audit604.mjs [url] [--shot 目录] */
import fs from 'node:fs';
import path from 'node:path';

const url = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://127.0.0.1:5199/';
const si = process.argv.indexOf('--shot');
const shotDir = si > -1 ? process.argv[si + 1] : '';
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });

const VPS = [
  { n: '手机竖屏', w: 390, h: 844, m: 1 },
  { n: '手机横屏', w: 844, h: 390, m: 1 },
  { n: '平板竖屏', w: 800, h: 1280, m: 1 },
  { n: '平板横屏', w: 1280, h: 800, m: 1 },
  { n: '桌面', w: 1440, h: 900, m: 0 }
];

const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const logs = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + ((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text));
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
});
await new Promise(r => ws.addEventListener('open', r));
const send = (method, params = {}) => new Promise(r => {
  const rid = ++id;
  pending.set(rid, r);
  ws.send(JSON.stringify({ id: rid, method, params }));
  setTimeout(() => { if (pending.has(rid)) { pending.delete(rid); r({ error: 'timeout' }); } }, 20000);
});
const wait = ms => new Promise(r => setTimeout(r, ms));
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __err: r.exceptionDetails.exception?.description || r.exceptionDetails.text };
  return r.result ? r.result.value : r;
}
await send('Runtime.enable');
await send('Page.enable');
await wait(2500);

const out = [];
for (const v of VPS) {
  await send('Emulation.setDeviceMetricsOverride', { width: v.w, height: v.h, deviceScaleFactor: 1, mobile: !!v.m });
  await wait(700);
  await ev("[...document.querySelectorAll('.tab')].find(t=>t.dataset.view==='mech').click(); 1");
  await wait(600);
  const r = await ev(`(function(){
    const de=document.documentElement;
    const vw=window.innerWidth;
    const scroll=Math.max(de.scrollWidth, document.body.scrollWidth)-vw;
    const box=document.querySelector('#view-mech').getBoundingClientRect();
    const over=[];
    document.querySelectorAll('#view-mech *').forEach(el=>{
      const b=el.getBoundingClientRect();
      if(b.width===0&&b.height===0) return;
      if(el.classList.contains('cursor-tip')) return;            /* 鼠标提示层平时藏在画布左上角外 */
      /* 横屏下器材分类是单行横向滚动条：里面的按钮合法地超出容器右缘，不算溢出 */
      const sc=el.closest('.lib-cats');
      if(sc && getComputedStyle(sc).overflowX!=='visible') return;
      if(b.right>vw+1||b.left<-1){ over.push((el.id||el.className||el.tagName)+' '+Math.round(b.left)+'..'+Math.round(b.right)); }
      if(el.closest('.panel,.library') && b.bottom>box.bottom+2){ /* 面板内部滚动允许 */ }
    });
    const small=[];
    document.querySelectorAll('#view-mech input,#view-mech button').forEach(el=>{
      const b=el.getBoundingClientRect();
      if(b.width===0&&b.height===0) return;
      if(el.type==='text'||el.type==='search'||el.classList.contains('lib-search')) return; /* 文本输入沿用统一行高 */
      if(b.height<34||b.width<34) small.push((el.id||el.tagName)+' '+Math.round(b.width)+'×'+Math.round(b.height));
    });
    const svg=document.querySelector('#mech-svg').getBoundingClientRect();
    const ops=document.querySelectorAll('#mech-ops button').length;
    const reads=document.querySelectorAll('#mech-reads .mch-read').length;
    return {vw, scrollW: Math.round(scroll), over: over.slice(0,6), small: small.slice(0,6),
      viewH: Math.round(box.height), svgH: Math.round(svg.height), ops, reads,
      cat: document.querySelectorAll('#mech-cats button').length,
      params: document.querySelectorAll('#mech-params input').length};
  })()`);
  out.push(Object.assign({ vp: v.n + ' ' + v.w + '×' + v.h }, r));
  if (shotDir) {
    const s = await send('Page.captureScreenshot', { format: 'png' });
    if (s && s.data) fs.writeFileSync(path.join(shotDir, 'mech-' + v.w + 'x' + v.h + '.png'), Buffer.from(s.data, 'base64'));
  }
}
await send('Emulation.clearDeviceMetricsOverride');

console.log(JSON.stringify(out, null, 1));
const bad = out.filter(o => o.scrollW > 0 || (o.over && o.over.length) || (o.small && o.small.length));
const exc = logs.filter(l => l.startsWith('EXC'));
console.log('\n视口 ' + out.length + ' 个，问题视口 ' + bad.length + ' 个，异常 ' + exc.length + ' 条');
if (exc.length) console.log(exc.slice(0, 3).join('\n'));
process.exit(bad.length || exc.length ? 1 : 0);
