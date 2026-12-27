/* tools/lib/cdp.mjs — 自检脚本共用的 Chrome DevTools 连接（v5.95 抽出）
   以前 26 个 probe/audit 脚本各自抄了一遍「新建标签页 + WebSocket + Runtime.enable +
   15s 超时 + Page.close」，改一处要改 26 处。现在统一走这里。

   用法：
     import { openPage } from './lib/cdp.mjs';
     const p = await openPage();                 // 默认 1440x900 打开 http://127.0.0.1:5199/
     await p.ev('NB.api.addItem("beaker")');     // 求值取返回值（异常返回 {__err}）
     await p.waitFor('!!NB.api.undo', 3000);     // 轮询直到表达式为真
     await p.shot('shots/xxx.png');              // 截图（目录自动创建）
     const bad = await p.close();                // 关标签页，返回页面异常列表
   要点（都是踩过的坑）：
     · 新建标签页必须 PUT /json/new，GET 会回 "Using unsafe HTTP verb GET"
     · Emulation.setDeviceMetricsOverride{mobile:true} 不会让 pointer:coarse 生效
     · CDP 的 exceptionThrown.stackTrace 常为空，要看页面内 NB.errors 取堆栈
*/
import fs from 'node:fs';
import path from 'node:path';

export const CDP = process.env.NB_CDP || 'http://127.0.0.1:9222';
export const HOME = process.env.NB_HOME || 'http://127.0.0.1:5199/';
export const DIST = process.env.NB_DIST || HOME + 'dist/%E7%89%A9%E5%8C%96%E5%AE%9E%E9%AA%8C%E5%AE%A4.html';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function openPage({ url = HOME, w = 1440, h = 900, mobile = false, wait = 3000 } = {}) {
  const tab = await fetch(CDP + '/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
  if (!tab.webSocketDebuggerUrl) throw new Error('无法新建标签页：' + JSON.stringify(tab));
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push((d.exception && d.exception.description) || d.text || 'unknown');
    }
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error || {}); pending.delete(m.id); }
  });
  await new Promise(r => ws.addEventListener('open', r));
  const send = (method, params = {}) => new Promise(resolve => {
    const rid = ++id;
    pending.set(rid, resolve);
    ws.send(JSON.stringify({ id: rid, method, params }));
    setTimeout(() => { if (pending.has(rid)) { pending.delete(rid); resolve({ __timeout: method }); } }, 15000);
  });

  await send('Runtime.enable');
  await send('Page.enable');
  if (w && h) await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile });

  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) return { __err: (r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text };
    if (r.__timeout) return { __err: 'timeout: ' + expr.slice(0, 40) };
    return r.result ? r.result.value : r;
  };

  const waitFor = async (expr, ms = 5000, step = 100) => {
    for (let t = 0; t < ms; t += step) { if (await ev(expr)) return true; await sleep(step); }
    return false;
  };

  const shot = async file => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    if (!r.data) return null;
    const abs = path.resolve(process.cwd(), file);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, Buffer.from(r.data, 'base64'));
    return abs;
  };

  const close = async () => {
    try { await send('Page.close'); } catch (e) { /* 页面已关 */ }
    try { ws.close(); } catch (e) { /* 忽略 */ }
    return errors;
  };

  if (wait) await sleep(wait);
  return { ev, shot, close, waitFor, send, errors, pageId: tab.id };
}

/* 拿页面内的异常清单（比 CDP 的 stackTrace 可靠），探针收尾统一用 */
export const NB_ERRORS = "(() => (window.NB && NB.errors) ? NB.errors.slice() : [])()";
