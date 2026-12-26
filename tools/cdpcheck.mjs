/* cdpcheck — 真时间打开页面并打印控制台/异常，用于定位 headless 下的脚本错误
   node tools/cdpcheck.mjs <url> [waitMs] */
import fs from 'fs';
const url = process.argv[2];
const wait = +(process.argv[3] || 4000);
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json()).catch(async () => {
  return await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'GET' }).then(r => r.json());
});
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const send = (method, params) => ws.send(JSON.stringify({ id: ++id, method, params }));
const logs = [];
ws.addEventListener('open', () => {
  send('Runtime.enable'); send('Log.enable'); send('Page.enable');
});
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    logs.push('EXC: ' + (d.exception && (d.exception.description || d.exception.value) || d.text) + ' @' + d.url + ':' + d.lineNumber);
  }
  if (m.method === 'Runtime.consoleAPICalled') logs.push('LOG[' + m.params.type + ']: ' + m.params.args.map(a => a.value !== undefined ? a.value : a.description).join(' '));
  if (m.method === 'Log.entryAdded') logs.push('ENTRY[' + m.params.entry.level + ']: ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
});
await new Promise(r => setTimeout(r, wait));
send('Runtime.evaluate', { expression: "document.getElementById('T') ? document.getElementById('T').textContent.slice(0,4000) : 'no T'", returnByValue: true });
const val = await new Promise(r => {
  const h = ev => { const m = JSON.parse(ev.data); if (m.result && m.result.result) { ws.removeEventListener('message', h); r(m.result.result.value); } };
  ws.addEventListener('message', h);
  setTimeout(() => r('(timeout)'), 2500);
});
console.log('--- T ---\n' + val);
console.log('--- logs ---\n' + logs.join('\n'));
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
