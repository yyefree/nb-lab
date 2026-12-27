/* audit598.mjs — 全量运行审查：多文件 index.html 载入后，把目录里的每个实验、每个弹窗、每张资料页都过一遍
   用法: node tools/audit598.mjs [url]
   输出：每一步的成功/异常，最后汇总 */
const url = process.argv[2] || 'http://localhost:5199/index.html';
const probe = await fetch('http://127.0.0.1:9222/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(probe.webSocketDebuggerUrl);
let id = 0;
const exceps = [];
ws.addEventListener('open', () => { ws.send(JSON.stringify({ id: ++id, method: 'Runtime.enable' })); });
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    exceps.push(((d.exception && d.exception.description) || d.text || '').split('\n')[0]);
  }
});
await new Promise(r => setTimeout(r, 3500));

const script = `(async () => {
  const out = { ok: [], fail: [], info: {} };
  const step = (name, fn) => { try { fn(); out.ok.push(name); } catch (e) { out.fail.push(name + ' :: ' + (e && e.message || e)); } };
  const NB = window.NB;
  if (!NB) return JSON.stringify({ fatal: 'no window.NB' });
  out.info.version = NB.version;
  out.info.catalog = { chem: NB.catalog.chem.length, phy: NB.catalog.phy.length };
  out.info.quiz = NB.api.qzCount ? NB.api.qzCount() : null;
  out.info.bank = NB.api.BALQ ? NB.api.BALQ.length : null;

  // 1) 每个化学实验：载入 + 跑 12 拍
  NB.catalog.chem.forEach((e, i) => step('chem#' + i + ' ' + e.name, () => {
    NB.api.expStart('chem', i);
    for (let k = 0; k < 12; k++) NB.api.expTick ? NB.api.expTick() : null;
    NB.api.renderChem(); NB.api.renderInspector();
  }));
  // 2) 每个物理实验：载入 + 解一次电路 + 渲染
  NB.catalog.phy.forEach((e, i) => step('phy#' + i + ' ' + e.name, () => {
    NB.api.expStart('phy', i);
    NB.state.P.res = NB.api.solveCircuit();
    NB.api.renderPhy(); NB.api.renderPhyInspector();
  }));
  // 3) 资料页 7 个标签
  ['ar', 'sol', 'el', 'rule', 'curve', 'frac', 'gear'].forEach(t => step('kb:' + t, () => {
    document.getElementById('kb-modal').classList.add('on'); NB.api.kbShow(t);
  }));
  document.getElementById('kb-modal').classList.remove('on');
  // 4) 各弹窗开关
  step('weigh', () => { NB.api.preset('series', true); });
  step('quiz-open', () => { NB.api.qzOpen(); }); step('quiz-render', () => { NB.api.qzRender(); }); step('quiz-close', () => { NB.api.qzClose(); });
  step('bal-open', () => { NB.api.balOpen(); }); step('bal-next', () => { NB.api.balNext(); }); step('bal-close', () => { NB.api.balClose(); });
  step('console-open', () => { NB.api.openConsole(); }); step('console-shot', () => { NB.api.snapshot(); }); step('console-close', () => { NB.api.closeConsole(); });
  step('drawer-chem', () => { document.getElementById('chem-exps').click(); }); step('drawer-close', () => { document.getElementById('drawer-close').click(); });
  step('drawer-phy', () => { document.getElementById('phy-exps').click(); }); step('drawer-close2', () => { document.getElementById('drawer-close').click(); });
  // 5) 3D 开关
  step('3d-on', () => { NB.api.phy3d.on(true); }); step('3d-stats', () => { NB.api.phy3d.stats(); }); step('3d-off', () => { NB.api.phy3d.on(false); });
  // 6) 计算器与曲线
  step('massfrac', () => { NB.api.mfCalcA(5, 45); NB.api.mfCalcB(100, 20, 100); NB.api.mfCalcC('nacl', 20); });
  step('solub', () => { NB.api.suAt('kno3', 40); NB.api.suFrac('nacl', 20); });
  step('gear', () => { NB.api.kbShow('gear'); });
  // 7) 数据表与拟合
  step('dt-record', () => { NB.api.dtRecord(); }); step('dt-fit', () => { NB.api.dtRender(); });
  // 8) 仪器：欧姆表/多用电表
  step('ohm', () => { NB.api.ohmMeasure && NB.api.ohmMeasure(); });
  // 9) 撤销/重做
  step('undo', () => { NB.api.undo(); }); step('redo', () => { NB.api.redo(); });
  // 10) 化学常用动作（空烧杯也要不炸）
  step('chem-actions', () => { NB.api.stir && NB.api.stir('b1'); NB.api.renderChem(); });
  out.info.done = true;
  return JSON.stringify(out);
})()`;

const rid = ++id;
ws.send(JSON.stringify({ id: rid, method: 'Runtime.evaluate', params: { expression: script, returnByValue: true, awaitPromise: true } }));
const res = await new Promise(r => {
  const h = ev => { const m = JSON.parse(ev.data); if (m.id === rid) { ws.removeEventListener('message', h); r(m); } };
  ws.addEventListener('message', h);
  setTimeout(() => r({ timeout: true }), 120000);
});
if (res.timeout) { console.log('TIMEOUT'); }
else if (res.result && res.result.result && res.result.result.value) {
  const o = JSON.parse(res.result.result.value);
  console.log('version', o.info.version, '| catalog', JSON.stringify(o.info.catalog), '| quiz', o.info.quiz, '| bank', o.info.bank);
  console.log('OK ' + o.ok.length + ' 步');
  if (o.fail.length) { console.log('--- 失败 ---'); o.fail.forEach(x => console.log('  ' + x)); }
  else console.log('无失败步骤');
} else console.log('EVAL RESULT', JSON.stringify(res.result || res).slice(0, 800));
console.log('--- 页面异常 ---');
console.log(exceps.length ? [...new Set(exceps)].join('\n') : '(none)');
await fetch('http://127.0.0.1:9222/json/close/' + probe.id);
ws.close();
