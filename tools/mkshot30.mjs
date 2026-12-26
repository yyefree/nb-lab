/* mkshot30 — v5.3 欧姆挡倍率：x1 指针挤左 / x100 调零后读数准 / beep 通断挡蜂鸣音 */
import fs from 'fs';

const mode = process.argv[2] || 'x100';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const body = mode === 'beep'
  ? `
  A.expStart('phy', 11);
  await sleep(400);
  const sw = P.parts.find(p => p.type === 'switch');
  const rx = P.parts.find(p => p.type === 'resistor');
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  sw.props.closed = false;
  mm.props.mode = 'cont'; mm.props.mechErr = 0;
  P.wires = P.wires.filter(w => !w.a.startsWith(mm.id + ':') && !w.b.startsWith(mm.id + ':'));
  P.wires.push({ a: mm.id + ':0', b: rx.id + ':0' }, { a: mm.id + ':1', b: rx.id + ':1' });
  P.sel = mm.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  A.setStatus2('通断挡导通：指针摆到右端、状态栏亮起「蜂鸣」，同时真实发出 2.2 kHz 蜂鸣音（点一下页面即可解锁声音）', true);
  await sleep(1500);`
  : mode === 'x1'
  ? `
  A.expStart('phy', 12);
  await sleep(420);
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  P.sel = mm.id;
  mm.props.mult = 1; mm.props.zeroedAt = 1;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1600);
  A.setStatus2('×1 挡测 1 kΩ：指针几乎没动、挤在左端，这个挡位读不准——应换 ×100 挡', true);
  await sleep(1200);`
  : `
  A.expStart('phy', 12);
  await sleep(420);
  const mm = P.parts.find(p => p.type === 'ohmmeter');
  P.sel = mm.id;
  /* 按模板顺序推进，让评分逐格计上：×1 调零 → 指针挤左 → ×100 → 重新调零（每步至少留一个判定周期） */
  mm.props.mult = 1; mm.props.zeroedAt = 1;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900);
  await sleep(900);
  mm.props.mult = 100;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900);
  mm.props.zeroedAt = 100;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900);
  A.setStatus2('×100 挡（中值 1.5 kΩ）重新调零后：指针落在中值附近 55%，读数 1000 Ω，5/5 完成', true);
  await sleep(1400);`;

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const A = window.NB.api, P = window.NB.state.P, DT = window.NB.state.DT;
    ${body}
  } catch (e) {
    const pre = document.createElement('pre'); pre.id = 'ERR'; pre.textContent = String(e.stack || e);
    document.body.appendChild(pre);
  }
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot30.html', html);
console.log('_shot30.html →', mode);
