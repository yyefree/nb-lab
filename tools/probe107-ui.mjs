/* tools/probe107-ui.mjs — v5.107 手机/平板 UI 细化自检
 * 检查：器材库收成窄轨后画布变大、开关仍可点回来（旧版死路）、滚动条隐藏、
 *       实验记录折叠条不压实验台、四个学科都有开关按钮、四视口无横向溢出。
 * 产出：shots/ui107/*.png
 * 用法：node tools/probe107-ui.mjs [url]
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

async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __err: (r.exceptionDetails.exception || {}).description || r.exceptionDetails.text };
  return r.result.value;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(shotDir, name), Buffer.from(r.data, 'base64'));
}

const VPS = [
  { n: '手机竖屏 390×844', w: 390, h: 844, m: true },
  { n: '手机横屏 844×390', w: 844, h: 390, m: true },
  { n: '平板竖屏 800×1280', w: 800, h: 1280, m: true },
  { n: '平板横屏 1280×800', w: 1280, h: 800, m: false }
];
let pass = 0, fail = 0;
const ck = (name, cond, extra) => { console.log((cond ? '  ✓ ' : '  ✗ ') + name + (cond || extra === undefined ? '' : '  → ' + JSON.stringify(extra))); cond ? pass++ : fail++; };

for (const vp of VPS) {
  console.log('\n[' + vp.n + ']');
  await send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.m });
  await send('Page.navigate', { url });
  await sleep(2200);

  const before = await ev(`(function(){var c=document.querySelector('#view-chem .canvas-wrap').getBoundingClientRect();
    return {w:Math.round(c.width),h:Math.round(c.height),hs:document.documentElement.scrollWidth>window.innerWidth};})()`);
  ck('无横向溢出', before && before.hs === false, before);

  /* 四个学科都要有开关按钮 */
  const toggles = await ev(`document.querySelectorAll('.library .lib-toggle').length`);
  ck('四个学科都有器材库开关', toggles === 4, toggles);

  /* 收起 */
  const collapsed = await ev(`(function(){
    document.querySelector('#chem-libtoggle').click();
    var v=document.querySelector('#view-chem');
    var lib=document.querySelector('#chem-lib');
    var c=document.querySelector('#view-chem .canvas-wrap').getBoundingClientRect();
    var b=document.querySelector('#chem-libtoggle').getBoundingClientRect();
    return {cls:v.classList.contains('lib-collapsed'),
      bodyHidden:getComputedStyle(document.querySelector('#chem-libbody')).display==='none',
      toggleW:Math.round(b.width),toggleH:Math.round(b.height),
      inViewport:b.bottom<=window.innerHeight+1&&b.right<=window.innerWidth+1,
      cw:Math.round(c.width),ch:Math.round(c.height)};})()`);
  ck('点一下收成窄轨', collapsed && collapsed.cls === true, collapsed);
  ck('库内容隐藏', collapsed && collapsed.bodyHidden === true);
  ck('开关还在视口内（能点回来）', collapsed && collapsed.inViewport === true && collapsed.toggleW >= 36 && collapsed.toggleH >= 36, collapsed);
  ck('收起后画布变大', collapsed && (collapsed.cw > before.w + 20 || collapsed.ch > before.h + 20),
    { before, after: collapsed });
  /* 箭头方向要跟布局一致：库在下方用 ⌃，库在右侧用 ⟨ */
  const arrowInfo = await ev(`(function(){var cs=getComputedStyle(document.querySelector('#view-chem'));
    return {cols:cs.gridTemplateColumns.trim().split(/\\s+/).length,rows:cs.gridTemplateRows.trim().split(/\\s+/).length,
      arrow:document.querySelector('#chem-libtoggle').textContent};})()`);
  const bottomLayout = arrowInfo && arrowInfo.cols <= 1 && arrowInfo.rows >= 2;
  ck('收起箭头方向与布局匹配', arrowInfo && (bottomLayout ? arrowInfo.arrow === '⌃' : arrowInfo.arrow === '⟨'), arrowInfo);
  await shot('ui107_' + vp.w + 'x' + vp.h + '_collapsed.png');

  /* 展开 */
  const opened = await ev(`(function(){
    document.querySelector('#chem-libtoggle').click();
    var v=document.querySelector('#view-chem');
    return {cls:v.classList.contains('lib-collapsed'),
      bodyShown:getComputedStyle(document.querySelector('#chem-libbody')).display!=='none',
      toolCount:document.querySelectorAll('#chem-tools .tool').length};})()`);
  ck('再点一下能展开回来', opened && opened.cls === false && opened.bodyShown === true, opened);
  ck('展开后器材还在', opened && opened.toolCount > 5, opened && opened.toolCount);

  /* 滚轮条：窄屏应该被隐藏 */
  const sb = await ev(`getComputedStyle(document.querySelector('#chem-libbody')).scrollbarWidth || ''`);
  if (vp.w <= 1180) ck('器材库滚动条已隐藏', sb === 'none', sb);

  /* 实验记录折叠条不压实验台：≤900px 才要求贴角（宽屏上它本来就停在中左，不压台面） */
  const logPos = await ev(`(function(){
    var f=document.querySelector('#chem-logwrap').getBoundingClientRect();
    var stage=document.querySelector('#chem-stage').getBoundingClientRect();
    var chips=document.querySelector('#view-chem .stage-status').getBoundingClientRect();
    var ox=Math.max(0,Math.min(f.right,chips.right)-Math.max(f.left,chips.left));
    var oy=Math.max(0,Math.min(f.bottom,chips.bottom)-Math.max(f.top,chips.top));
    return {bottom:Math.round(stage.bottom-f.bottom),outside:f.right>=stage.right-12,
      overlap:Math.round(ox*oy),w:Math.round(f.width),h:Math.round(f.height),
      above:f.bottom<=chips.top+1};})()`);
  if (vp.w <= 900) {
    ck('实验记录胶囊不压芯片、不超宽', logPos && logPos.overlap <= 4 && logPos.h <= 44 && logPos.w <= 160, logPos);
  } else {
    ck('实验记录折叠条不遮台面中央（宽屏）', logPos && logPos.h <= 48 && logPos.w <= 320, logPos);
  }

  /* 实验记录折叠条不跟底部状态芯片（100% / 25℃ 101kPa）撞车 */
  const clash = await ev(`(function(){
    var f=document.querySelector('#chem-logwrap').getBoundingClientRect();
    var hits=[];
    document.querySelectorAll('#view-chem .stage-status').forEach(function(e){
      var r=e.getBoundingClientRect();
      var ox=Math.max(0,Math.min(r.right,f.right)-Math.max(r.left,f.left));
      var oy=Math.max(0,Math.min(r.bottom,f.bottom)-Math.max(r.top,f.top));
      if(ox*oy>4) hits.push((e.id||e.className)+':'+Math.round(ox)+'x'+Math.round(oy));
    });
    return {hits:hits,logRight:Math.round(f.right),logBottom:Math.round(f.bottom)};})()`);
  ck('折叠条不遮挡底部芯片/缩放键', clash && clash.hits.length === 0, clash);

  /* 顶栏高度 */
  const tb = await ev(`document.querySelector('.topbar').getBoundingClientRect().height`);
  ck('顶栏高度合理（≤108）', tb <= 108, tb);

  await shot('ui107_' + vp.w + 'x' + vp.h + '.png');
}

ck('全程无未捕获异常', exceps.length === 0, exceps.slice(0, 3));
console.log(`\nv5.107 UI 自检：${pass} 过 / ${fail} 失败`);
ws.close();
process.exit(fail ? 1 : 0);
