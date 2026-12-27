/* shot.mjs — 通过 CDP 截图（可等待脚本执行完再抓图）
   用法：node tools/shot.mjs <url> <out.png> [waitMs=2500] [w=1500] [h=940] */
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const [url, out, waitArg, wArg, hArg] = process.argv.slice(2);
const waitMs = +(waitArg || 2500), W = +(wArg || 1500), H = +(hArg || 940);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9300 + Math.floor(Math.random() * 400);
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
      const r = await fetch('http://127.0.0.1:' + port + '/json/list');
      const list = await r.json();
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
      if (m.id === mid) { ws.removeEventListener('message', onMsg); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
    };
    ws.addEventListener('message', onMsg);
    ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
  });
}

try {
  const wsUrl = await target();
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  await call(ws, 'Page.enable');
  await call(ws, 'Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await call(ws, 'Page.navigate', { url });
  await sleep(waitMs);
  const shot = await call(ws, 'Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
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
