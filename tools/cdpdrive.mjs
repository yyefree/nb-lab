/* cdpdrive — 在**多文件 ES Module 模式**（index.html + 真 src 模块）下驱动真实浏览器，
   跑一段脚本并打印异常，用来抓"只有单文件能跑、多文件漏导入"这类缺陷。
   node tools/cdpdrive.mjs <url> <waitMs> <脚本文件> */
const url = process.argv[2];
const wait = +(process.argv[3] || 6000);
const script = process.argv[4] ? (await import('node:fs')).readFileSync(process.argv[4], 'utf8') : '1';

const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' })
  .then(r => r.json())
  .catch(() => fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'GET' }).then(r => r.json()));
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const send = (method, params) => ws.send(JSON.stringify({ id: ++id, method, params }));
const logs = [];
ws.addEventListener('open', () => { send('Runtime.enable'); send('Log.enable'); send('Page.enable'); });
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    logs.push('EXC: ' + ((d.exception && (d.exception.description || d.exception.value)) || d.text) + ' @' + d.url + ':' + d.lineNumber);
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type !== 'log') {
    logs.push('LOG[' + m.params.type + ']: ' + m.params.args.map(a => (a.value !== undefined ? a.value : a.description)).join(' '));
  }
});
await new Promise(r => setTimeout(r, wait));
send('Runtime.evaluate', {
  expression: `(async () => { ${script} })()`,
  awaitPromise: true, returnByValue: true, allowUnsafeEvalBlockedByCSP: true
});
const val = await new Promise(r => {
  const h = ev => { const m = JSON.parse(ev.data); if (m.result && m.result.result) { ws.removeEventListener('message', h); r(m.result.result.value !== undefined ? m.result.result.value : JSON.stringify(m.result)); } };
  ws.addEventListener('message', h);
  setTimeout(() => r('(timeout)'), 20000);
});
console.log('--- RESULT ---\n' + (typeof val === 'string' ? val : JSON.stringify(val)));
console.log('--- EXC/LOGS ---\n' + (logs.join('\n') || '(none)'));
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
