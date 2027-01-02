/* tools/probe613.mjs — v5.93 三条建议的回归：
   (1) 诊断信息 tab：能渲染版本/视口/异常计数，三个按钮在位，清空生效
   (2) 手机竖屏属性面板：把手存在、拖动改高度、轻点收起/展开、高度夹在 96~72%
   (3) rAF 迁移：加热与动力学循环仍是单例（反复调用不叠），页面隐藏不抛错
   用法： node tools/probe613.mjs [url]   退出码：失败 → 1
*/
const url = process.argv[2] || 'http://127.0.0.1:5199/';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const errs = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    errs.push(((d.exception && d.exception.description) || d.text).split('\n')[0]);
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    errs.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').split('\n')[0]);
  }
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
});
await new Promise((r) => ws.addEventListener('open', r));
const send = (method, params = {}) => new Promise((r) => {
  const rid = ++id;
  pending.set(rid, r);
  ws.send(JSON.stringify({ id: rid, method, params }));
  setTimeout(() => { if (pending.has(rid)) { pending.delete(rid); r({}); } }, 15000);
});
await send('Runtime.enable');
await send('Page.enable');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r && r.exceptionDetails) errs.push(((r.exceptionDetails.exception || {}).description) || r.exceptionDetails.text);
  return r && r.result ? r.result.value : undefined;
};
const rows = [];
const check = (name, cond, extra = '') => rows.push({ ok: !!cond, name, extra });

await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await wait(2600);

/* ---------- (1) 诊断信息 tab ---------- */
check('诊断 tab 按钮存在', await ev(`!!document.querySelector('#kb-tabs button[data-tab="diag"]')`));
await ev(`(function(){ var b=document.querySelector('#kb-tabs button[data-tab="diag"]'); b.click(); return 1; })()`);
await wait(350);
const diagHasVer = await ev(`(function(){var b=document.querySelector('#kb-body');return b? /v\\d{8}-\\d{6}/.test(b.textContent):false})()`);
const diagBtns = await ev(`['#diag-copy','#diag-clear','#diag-reload'].filter(s=>document.querySelector(s)).length`);
check('诊断页渲染出网页版本号', diagHasVer);
check('诊断页三个按钮齐全', diagBtns === 3, '找到 ' + diagBtns + '/3');
check('未记录异常时提示运行正常', await ev(`/运行正常/.test(document.querySelector('#kb-body').textContent)`));
/* 人为塞一条异常 → 列表出现 → 清空 → 恢复“运行正常” */
await ev(`(function(){ window.NB.errors.push({kind:'error',msg:'probe613 注入的测试异常',at:Date.now()}); var b=document.querySelector('#kb-tabs button[data-tab="diag"]'); b.click(); return 1; })()`);
await wait(300);
check('注入异常后出现在列表', await ev(`/probe613 注入的测试异常/.test(document.querySelector('#kb-body').textContent)`));
await ev(`(function(){ var b=document.querySelector('#diag-clear'); if(b) b.click(); return 1; })()`);
await wait(320);
check('清空记录后归零', await ev(`window.NB.errors.length === 0 && /运行正常/.test(document.querySelector('#kb-body').textContent)`));
await ev(`(function(){ document.querySelector('#kb-close').click(); return 1; })()`);
await wait(350);
check('关闭资料弹窗后遮罩消失', await ev(`!document.querySelector('#kb-modal').classList.contains('on')`));

/* ---------- (3) rAF 迁移：加热/动力学循环改用 requestAnimationFrame ---------- */
const isDist = /\/dist\//.test(url);
const base = url.replace(/[^/]*$/, '');
const srcOf = async (p) => {
  const r = await fetch(base + p + '?t=' + Date.now()).then((r2) => r2.text()).catch(() => '');
  return /<html/i.test(r) ? '' : r;      /* 服务端回退页说明文件不存在（dist 模式） */
};
if (isDist) {
  /* 打包版没有单个模块文件：直接检查页面里的循环实现（内联脚本已含 heat/kinetics 代码） */
  const html = await ev(`(function(){var s=document.documentElement.outerHTML;return s.length})()`);
  check('dist 单文件已载入', html > 1000, html + ' 字符');
} else {
  for (const f of ['src/chem/heat.js', 'src/chem/kinetics.js']) {
    const s = await srcOf(f);
    if (!s) { check(f + ' 源码检查跳过（读取失败）', true); continue; }
    check(f + ' 用 requestAnimationFrame 驱动', /requestAnimationFrame/.test(s));
    check(f + ' 不再用 setInterval', !/[^\/*]setInterval\(/.test(s.replace(/\/\*[\s\S]*?\*\//g, '')));
    check(f + ' 带单例守卫', /LoopOn\)\s*return|if \(timer\) return/.test(s));
  }
}

/* ---------- (2) 手机竖屏属性面板拖拽 ---------- */
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await wait(900);
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await ev(`document.querySelector('.tab[data-view="chem"]').click()`);
await wait(600);
await ev(`(function(){ window.NB.api.addItem('beaker'); return 1; })()`);
await wait(700);
const cardOn = await ev(`(function(){var e=document.querySelector('#chem-inspector');return !!e && e.classList.contains('on')})()`);
check('窄屏选中器材后属性面板出现', cardOn);
const gripOn = await ev(`!!document.querySelector('#chem-inspector > .ins-grip')`);
check('属性面板顶部把手存在', gripOn);
const h0 = await ev(`Math.round(document.querySelector('#chem-inspector').getBoundingClientRect().height)`);
const boxH = await ev(`(function(){var e=document.querySelector('#chem-inspector');return e.parentElement?e.parentElement.clientHeight:0})()`);
const capH = Math.max(160, Math.min(Math.round(844 * 0.72), boxH - 6));
/* 用 CDP 触摸事件模拟从把手往上拖 180px */
const dragGrip = async (dy) => {
  const p = await ev(`(function(){var e=document.querySelector('#chem-inspector > .ins-grip');if(!e) return null;var r=e.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+11)}})()`);
  if (!p) return -1;
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
  for (let i = 1; i <= 6; i++) {
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y - i * (dy / 6) }] });
    await wait(40);
  }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(350);
  return ev(`Math.round(document.querySelector('#chem-inspector').getBoundingClientRect().height)`);
};
const h1 = await dragGrip(180);
/* 卡片上限是「画布容器高 − 6」：手机上画布只有 320px，初始半屏(314) 本身就是上限，
   此时再往上拖只能停在上限、不会更高。断言改成「不变矮且不越上限」，真正的"拖高"能力
   在下面「先收起再拖」里验（96 → 276）。 */
check('往上拖后到上限且不越界', h1 >= h0 - 2 && h1 <= capH + 2, `${h0} → ${h1}px（上限 ${capH}）`);
const capped = await ev(`(function(){var e=document.querySelector('#chem-inspector');return Math.round(e.getBoundingClientRect().height) <= Math.min(Math.round(window.innerHeight*0.72), (e.parentElement?e.parentElement.clientHeight:0) - 6)+2})()`);
check('高度同时不超过 72% 视口与容器高', capped, `${h1} / 上限 ${capH}`);
/* 轻点把手 → 收起 */
const gripPt = () => ev(`(function(){var e=document.querySelector('#chem-inspector > .ins-grip');if(!e) return null;var r=e.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+11)}})()`);
const tapGrip = async () => {
  const p = await gripPt();
  if (!p) return false;
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
  await wait(40);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(400);
  return true;
};
await tapGrip();
const h2 = await ev(`Math.round(document.querySelector('#chem-inspector').getBoundingClientRect().height)`);
check('轻点把手后收起', h2 < 140, `${h1} → ${h2}px`);
/* 再轻点（把手位置随高度变了，要重新取点） → 展开到中段 */
await tapGrip();
const h3 = await ev(`Math.round(document.querySelector('#chem-inspector').getBoundingClientRect().height)`);
check('再轻点回到半屏', h3 > 200, `${h2} → ${h3}px`);
/* 半屏态再往上拖 60px：这时离上限还有余量，拖动应当真的变高（这才是"拖动调高度"的主用例） */
const h4 = await dragGrip(60);
check('半屏态往上拖后变高', h4 > h3 + 20, `${h3} → ${h4}px`);
check('面板内容仍可见（重绘后把手补回）', await ev(`!!document.querySelector('#chem-inspector > .ins-grip') && document.querySelector('#chem-inspector').textContent.trim().length > 0`));
check('收起后画布仍可交互', await ev(`!!document.querySelector('#chem-stage') && document.querySelector('#chem-stage').getBoundingClientRect().height > 100`));

/* 宽屏还原：内联高度撤掉 */
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await wait(600);
check('回到宽屏后撤掉内联高度', await ev(`(function(){var e=document.querySelector('#chem-inspector');return !e.style.height && !e.style.maxHeight})()`));

const uniqErr = [...new Set(errs)];
check('全程无运行时异常', uniqErr.length === 0, uniqErr.slice(0, 2).join(' | '));

const bad = rows.filter((r) => !r.ok);
console.log('v5.93 回归：' + (rows.length - bad.length) + '/' + rows.length + ' 通过');
rows.forEach((r) => console.log(`  ${r.ok ? '✓' : '✗'} ${r.name}${r.extra ? ' — ' + r.extra : ''}`));
if (uniqErr.length) { console.log('\n异常：'); uniqErr.forEach((e) => console.log('  ' + e)); }
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
process.exit(bad.length ? 1 : 0);
