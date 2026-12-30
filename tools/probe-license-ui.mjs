/* tools/probe-license-ui.mjs — 用本机 Chrome 无头跑一遍授权链路（真实页面，非模拟）
 * 输出：shots/lic/01-free.png 02-panel.png 03-class-locked.png 04-activated.png 05-class-open.png
 *      + 关键断言结果
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { issue } from './license-core.mjs';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist', '物化实验室.html');
const shotDir = path.join(root, 'shots', 'lic');
fs.mkdirSync(shotDir, { recursive: true });

const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
].find((p) => fs.existsSync(p));
if (!chrome) { console.error('没找到 Chrome/Edge'); process.exit(1); }

const W = 1440, H = 900;
const port = 9700 + Math.floor(Math.random() * 200);
const prof = path.join(os.tmpdir(), 'liccdp' + Math.random().toString(36).slice(2, 8));
const child = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--hide-scrollbars',
  '--remote-debugging-port=' + port, '--user-data-dir=' + prof, '--window-size=' + W + ',' + H, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 80; i++) {
    try {
      const l = await fetch('http://127.0.0.1:' + port + '/json/list').then((r) => r.json());
      const p = l.find((t) => t.type === 'page');
      if (p) return p.webSocketDebuggerUrl;
    } catch (e) { }
    await sleep(200);
  }
  throw new Error('CDP 未就绪');
}
let id = 0;
const logs = [];
function call(ws, method, params) {
  return new Promise((res, rej) => {
    const mid = ++id;
    const on = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.id === mid) { ws.removeEventListener('message', on); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } };
    ws.addEventListener('message', on);
    ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
  });
}
async function shot(ws, name) {
  const r = await call(ws, 'Page.captureScreenshot', { format: 'png' });
  const f = path.join(shotDir, name);
  fs.writeFileSync(f, Buffer.from(r.data, 'base64'));
  console.log('  截图 ' + f);
}
const results = [];
function check(name, cond, extra) {
  results.push({ name, ok: !!cond });
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (cond ? '' : '  → ' + JSON.stringify(extra)));
}
async function ev(ws, expr) {
  const r = await call(ws, 'Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __err: r.exceptionDetails.exception?.description || r.exceptionDetails.text };
  return r.result.value;
}

try {
  const ws = new WebSocket(await target());
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  ws.addEventListener('message', (ev2) => {
    let m; try { m = JSON.parse(ev2.data); } catch (e) { return; }
    if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push('ERR ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
  });
  await call(ws, 'Page.enable'); await call(ws, 'Runtime.enable');
  await call(ws, 'Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

  const tea = issue({ plan: 'tea', days: 365, id: 'UI-TEA-0001', who: '自检' });
  const std = issue({ plan: 'std', days: 365, id: 'UI-STD-0001' });
  const expired = issue({ plan: 'tea', days: 1, id: 'UI-EXP-0001', exp: '2020-01-01' });

  console.log('\n[A] 首屏（免费版）');
  await call(ws, 'Page.navigate', { url: pathToFileURL(dist).href });
  await sleep(3000);
  const s0 = await ev(ws, 'NB.license.status()');
  check('NB.license 已挂载', s0 && s0.plan === 'free', s0);
  check('免费版 rep 不可用', (await ev(ws, "NB.license.allow('rep')")) === false);
  check('免费版 cls 不可用', (await ev(ws, "NB.license.allow('cls')")) === false);
  check('顶栏显示免费版', (await ev(ws, "(document.querySelector('#lic-tag')||{}).textContent")) === '免费版');
  await shot(ws, '01-free.png');

  console.log('\n[B] 资料 → 授权面板');
  await ev(ws, "document.querySelector('#kb-modal').classList.add('on'); kbShow('lic');");
  await sleep(400);
  check('面板渲染出激活按钮', (await ev(ws, "!!document.querySelector('#lic-go')")) === true);
  check('面板显示设备码', /^[0-9A-F]{8}$/.test(String(await ev(ws, "(document.querySelector('#lic-devcode')||{}).textContent"))) === true,
    await ev(ws, "(document.querySelector('#lic-devcode')||{}).textContent"));
  await shot(ws, '02-panel.png');

  console.log('\n[C] 未授权进班级页');
  await ev(ws, "document.querySelector('#kb-modal').classList.remove('on'); qzOpen('cls');");
  await sleep(500);
  check('班级页显示锁定说明', (await ev(ws, "!!document.querySelector('#qz-cls-unlock')")) === true);
  await shot(ws, '03-class-locked.png');

  console.log('\n[D] 激活教师版');
  await ev(ws, 'qzClose(); document.querySelector(\'#kb-modal\').classList.add("on"); kbShow("lic");');
  await sleep(300);
  const act = await ev(ws, `(function(){var i=document.querySelector('#lic-input');i.value=${JSON.stringify(tea.code)};document.querySelector('#lic-go').click();
      return document.querySelector('#lic-msg').textContent;})()`);
  check('激活提示为成功', /激活成功/.test(String(act)), act);
  await sleep(300);
  await shot(ws, '04-activated.png');
  check('激活后 rep 可用', (await ev(ws, "NB.license.allow('rep')")) === true);
  check('激活后 cls 可用', (await ev(ws, "NB.license.allow('cls')")) === true);
  await sleep(1500);   /* 面板会延迟 1.2s 重绘状态卡 */
  check('重绘后状态卡显示已授权', /已授权/.test(String(await ev(ws, "(document.querySelector('.lic-state')||{}).textContent"))),
    await ev(ws, "(document.querySelector('.lic-state')||{}).textContent"));
  check('顶栏变成教师版', (await ev(ws, "(document.querySelector('#lic-tag')||{}).textContent")) === '教师版');

  console.log('\n[E] 授权后进班级页');
  await ev(ws, "document.querySelector('#kb-modal').classList.remove('on'); qzOpen('cls');");
  await sleep(500);
  check('班级页不再是锁定页', (await ev(ws, "!!document.querySelector('#qz-cls-unlock')")) === false);
  check('班级页有新建班级输入框', (await ev(ws, "!!document.querySelector('#qz-cls-add')")) === true);
  await shot(ws, '05-class-open.png');

  console.log('\n[F] 过期 / 篡改 / 学生版');
  const bad = await ev(ws, `NB.license.activate(${JSON.stringify(expired.code)}).error`);
  check('过期码被拒', /过期/.test(String(bad)), bad);
  const bad2 = await ev(ws, `NB.license.activate(${JSON.stringify(tea.code.slice(0, -4) + 'AAAA')}).error`);
  check('篡改码被拒', /签名/.test(String(bad2)), bad2);
  const stu = await ev(ws, `NB.license.activate(${JSON.stringify(std.code)}).planName`);
  check('学生版可激活', stu === '学生版', stu);
  check('学生版 cls 仍锁定', (await ev(ws, "NB.license.allow('cls')")) === false);

  console.log('\n[G] 刷新后授权仍在（localStorage 持久）');
  await call(ws, 'Page.reload', {});
  await sleep(2600);
  const s2 = await ev(ws, 'NB.license.status()');
  check('重载后仍是学生版', s2 && s2.ok === true && s2.plan === 'std', s2);

  const errs = logs.filter((l) => /EXC/.test(l));
  check('无未捕获异常', errs.length === 0, logs.slice(0, 3));

  ws.close();
} catch (e) {
  console.error('ERR ' + (e && e.message));
  process.exitCode = 1;
} finally {
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n结果：${passed}/${results.length} 通过`);
  if (logs.length) console.log('--- 控制台 ---\n' + logs.slice(0, 12).join('\n'));
  try { child.kill(); } catch (e) { }
  await sleep(300);
  try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) { }
  if (passed !== results.length) process.exitCode = 1;
  process.exit();
}
