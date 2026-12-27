/* shot603.mjs — 带预置脚本的 CDP 截图（v5.83 交付用）
   node tools/shot603.mjs <url> <out.png> <w> <h> <mobile 0|1> "<setupExpr>" [waitMs] */
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const [url, out, wArg, hArg, mobArg, setup, waitArg] = process.argv.slice(2);
const W = +(wArg || 1280), H = +(hArg || 800), MOB = mobArg === '1';
const waitMs = +(waitArg || 2600);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9500 + Math.floor(Math.random() * 300);
const prof = path.join(os.tmpdir(), 'nbcdp' + Math.random().toString(36).slice(2, 8));

const child = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--hide-scrollbars',
  '--remote-debugging-port=' + port, '--user-data-dir=' + prof,
  '--window-size=' + W + ',' + H, 'about:blank'
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await fetch('http://127.0.0.1:' + port + '/json/list').then(r => r.json());
      const pg = list.find(t => t.type === 'page');
      if (pg && pg.webSocketDebuggerUrl) return pg.webSocketDebuggerUrl;
    } catch (e) { }
    await sleep(200);
  }
  throw new Error('CDP 未就绪');
}
let id = 0;
function call(ws, method, params) {
  return new Promise((res, rej) => {
    const mid = ++id;
    const onMsg = ev => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.id === mid) {
        ws.removeEventListener('message', onMsg);
        m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
      }
    };
    ws.addEventListener('message', onMsg);
    ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
  });
}

try {
  const ws = new WebSocket(await target());
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  await call(ws, 'Page.enable');
  await call(ws, 'Runtime.enable');
  await call(ws, 'Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: MOB });
  await call(ws, 'Page.navigate', { url });
  await sleep(waitMs);
  if (setup) {
    const r = await call(ws, 'Runtime.evaluate', { expression: setup, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) console.error('setup 异常：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    await sleep(900);
  }
  const shot = await call(ws, 'Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log('shot ok -> ' + out + ' (' + fs.statSync(out).size + ' bytes)');
  ws.close();
} catch (e) {
  console.error('shot failed: ' + (e && e.message));
  process.exitCode = 1;
} finally {
  try { child.kill(); } catch (e) { }
  await sleep(300);
  try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) { }
  process.exit();
}
