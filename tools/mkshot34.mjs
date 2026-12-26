/* mkshot34 — v5.7：pol 表笔反接指针反偏 / fuse 保险丝熔断 / exp 模板17 满分 */
import fs from 'fs';

const mode = process.argv[2] || 'pol';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');

const PHY = `document.querySelector('.tab[data-view="phy"]').click(); await sleep(400);`;

const body = mode === 'pol' ? `
  ${PHY}
  P.parts = []; P.wires = []; P.sel = null; P.pending = null;
  const bat = A.addPart('battery'); bat.x = 30; bat.y = 80; bat.props.voltage = 3; bat.props.r = 0;
  const sw = A.addPart('switch'); sw.x = 190; sw.y = 86; sw.props.closed = true;
  const rx = A.addPart('resistor'); rx.x = 470; rx.y = 80; rx.props.r = 10;
  const m = A.addPart('ohmmeter'); m.x = 420; m.y = 300;
  P.wires.push({ a: bat.id + ':1', b: sw.id + ':0' }, { a: sw.id + ':1', b: rx.id + ':0' },
    { a: rx.id + ':1', b: bat.id + ':0' },
    { a: m.id + ':0', b: rx.id + ':0' }, { a: m.id + ':1', b: rx.id + ':1' });
  m.props.mode = 'dcv'; m.props.dcv = 10; m.props.jackR = 'v'; m.props.polRev = 1;
  P.sel = m.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1200);
  A.setStatus2('红黑表笔接反了：10 V 直流电压挡本该指到 30%，现在指针反偏到零位左侧，读数变成 -3.00 V——直流挡指针只能朝一个方向摆', true);
  await sleep(1000);`
  : mode === 'fuse' ? `
  ${PHY}
  P.parts = []; P.wires = []; P.sel = null; P.pending = null;
  const bat = A.addPart('battery'); bat.x = 30; bat.y = 80; bat.props.voltage = 3; bat.props.r = 0;
  const sw = A.addPart('switch'); sw.x = 190; sw.y = 86; sw.props.closed = true;
  const rx = A.addPart('resistor'); rx.x = 500; rx.y = 80; rx.props.r = 1;
  const m = A.addPart('ohmmeter'); m.x = 330; m.y = 300;
  P.wires.push({ a: bat.id + ':1', b: sw.id + ':0' }, { a: sw.id + ':1', b: rx.id + ':0' },
    { a: rx.id + ':1', b: bat.id + ':0' },
    { a: m.id + ':0', b: rx.id + ':0' }, { a: m.id + ':1', b: rx.id + ':1' });
  m.props.mode = 'dcv'; m.props.dcv = 10; m.props.jackR = 'a'; m.props.polRev = 0;
  P.sel = m.id;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(600);
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1200);
  A.setStatus2('红笔插在 A 孔去测电压，回路里瞬间冲出 3 A 电流：A 孔串着的 0.5 A 保险丝当场熔断，表的电流支路断路，读数显示「保险断」', true);
  await sleep(1000);`
  : `
  ${PHY}
  A.expStart('phy', 16); await sleep(600);
  const b = P.parts.find(p => p.type === 'bulbt');
  const s = P.parts.find(p => p.type === 'switch');
  b.props.heatT = 0; s.props.closed = false;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(900);
  s.props.closed = true;
  P.res = A.solveCircuit(); A.renderPhy();
  await sleep(700);
  b.props.heatT = 79; P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1400);
  /* 第 5 步：断开开关让灯丝冷却（拿满 5/5、100 分） */
  s.props.closed = false; b.props.heatT = 0;
  P.res = A.solveCircuit(); A.renderPhy(); A.renderPhyInspector();
  await sleep(1400);
  /* 再回到"已发热"状态展示读数，分数已结算保留 */
  s.props.closed = true; b.props.heatT = 79;
  P.res = A.solveCircuit(); A.renderPhy();
  P.sel = b.id; A.renderPhyInspector();
  await sleep(900);
  A.setStatus2('灯丝热起来后电阻从 10 Ω 升到 16.3 Ω，电流由冷态 0.30 A 降到 0.18 A：电压没变，电阻变大电流变小，5/5 步、100 分', true);
  await sleep(1200);`;

const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    const A = window.NB.api, P = window.NB.state.P;
    ${body}
  } catch (e) {
    const pre = document.createElement('pre'); pre.id = 'ERR'; pre.textContent = String(e.stack || e);
    document.body.appendChild(pre);
  }
}, 1200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync('_shot34.html', html);
console.log('_shot34.html →', mode);
