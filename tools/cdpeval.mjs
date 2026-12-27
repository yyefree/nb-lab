/* cdpeval.mjs — 打开页面并执行一段表达式，打印结果与异常
   node tools/cdpeval.mjs <url> <expr> [waitMs] */
const url = process.argv[2];
const expr = process.argv[3];
const wait = +(process.argv[4] || 4000);
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const logs = [];
ws.addEventListener('open', () => { ws.send(JSON.stringify({ id: ++id, method: 'Runtime.enable' })); });
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    logs.push('EXC ' + ((d.exception && d.exception.description) || d.text));
  }
});
await new Promise(r => setTimeout(r, wait));
const rid = ++id;
ws.send(JSON.stringify({ id: rid, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true, awaitPromise: true } }));
const out = await new Promise(r => {
  const h = ev => { const m = JSON.parse(ev.data); if (m.id === rid) { ws.removeEventListener('message', h); r(m.result); } };
  ws.addEventListener('message', h);
  setTimeout(() => r({ error: 'timeout' }), 8000);
});
console.log('RESULT:', JSON.stringify(out.result ? out.result.value : out, null, 1).slice(0, 3000));
console.log('LOGS:', logs.join('\n') || '(none)');
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
