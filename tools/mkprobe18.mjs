/* mkprobe18 — v4.2 电动机 + 指针表盘实测 */
import fs from 'fs';

const src = process.argv[2] || 'dist/NB虚拟实验室.html';
const out = process.argv[3] || 'probe18.html';
let html = fs.readFileSync(src, 'utf8');

const probe = `
<script>
window.__errs = [];
window.addEventListener('error', e => window.__errs.push(String(e.message)));
</script>
`;
html = html.replace('<head>', '<head>' + probe);

const script = `
<script>
setTimeout(() => {
  const R = {};
  try {
    const NB = window.NB, A = NB.api;
    R.version = NB.version;

    // 1. 电动机预设
    A.preset('motor', true);
    const mo = NB.state.P.parts.find(p => p.type === 'motor');
    const rhe = NB.state.P.parts.find(p => p.type === 'rheostat');
    const br = NB.state.P.res.branch[mo.id];
    R.motor_I = +Math.abs(br.I).toFixed(4);
    R.motor_U = +br.U.toFixed(3);
    R.motor_on = Math.abs(br.I) > 0.02;

    // 2. 实物视图里有旋转动画与文字
    const g = document.querySelector('[data-id="' + mo.id + '"] .motor-rotor');
    R.rotor_anim = !!g && /animation:\\s*spin/.test(g.getAttribute('style') || '');
    R.motor_text = (document.querySelector('[data-id="' + mo.id + '"] text:last-of-type') || {}).textContent || '';
    R.motor_dir_attr = !!g && /animation-direction:\\s*(normal|reverse)/.exec(g.getAttribute('style') || '')?.[1];

    // 3. 滑片变化 → 转速变化
    rhe.props.ratio = 0.9;
    NB.state.P.res = A.solveCircuit();
    const I2 = Math.abs(NB.state.P.res.branch[mo.id].I);
    R.motor_I_slow = +I2.toFixed(4);
    R.speed_drops = I2 < Math.abs(br.I);
    rhe.props.ratio = 0.3;
    NB.state.P.res = A.solveCircuit();

    // 4. 反接 → 方向翻转
    mo.props.rev = 1;
    A.renderPhy();
    const g2 = document.querySelector('[data-id="' + mo.id + '"] .motor-rotor');
    R.rev_dir = /animation-direction:\\s*(\\w+)/.exec(g2.getAttribute('style') || '')?.[1];
    mo.props.rev = 0; A.renderPhy();

    // 5. 断开开关 → 停转
    const sw = NB.state.P.parts.find(p => p.type === 'switch');
    sw.props.closed = false;
    NB.state.P.res = A.solveCircuit(); A.renderPhy();
    const g3 = document.querySelector('[data-id="' + mo.id + '"] .motor-rotor');
    R.stopped = !/animation/.test(g3.getAttribute('style') || '');

    // 6. 指针表盘：串联预设电流表
    A.preset('series', true);
    const am = NB.state.P.parts.find(p => p.type === 'ammeter');
    const amp = NB.state.P.res.branch[am.id];
    const needle = document.querySelector('[data-id="' + am.id + '"] circle[r="2.4"]');
    const nl = document.querySelectorAll('[data-id="' + am.id + '"] line.needle');
    R.meter_I = +Math.abs(amp.I).toFixed(4);
    R.meter_needle_node = !!needle;
    R.meter_ticks = document.querySelectorAll('[data-id="' + am.id + '"] line').length;
    const nx = nl.length ? +nl[nl.length - 1].getAttribute('x2') : null;
    R.meter_needle_x2 = nx === null ? null : +nx.toFixed(1);
    // 电流变小 → 指针应向左偏（x2 变小）；量程换大 → 指针也向左
    const rhe2 = NB.state.P.parts.find(p => p.type === 'rheostat');
    rhe2.props.ratio = 0.95; NB.state.P.res = A.solveCircuit(); A.renderPhy();
    const nd2 = document.querySelector('[data-id="' + am.id + '"] line.needle');
    R.needle_x2_weak = +(+nd2.getAttribute('x2')).toFixed(1);
    R.needle_left = R.needle_x2_weak < R.meter_needle_x2;
    // 把电流表导线换到 3A 接线柱（大量程），指针应回到左侧
    NB.state.P.wires.forEach(w => ['a', 'b'].forEach(k => {
      const seg = String(w[k]).split(':');
      if (+seg[0] === am.id && +seg[1] === 0) w[k] = am.id + ':2';
    }));
    NB.state.P.res = A.solveCircuit(); A.renderPhy();
    R.range_after_rewire = am.props.range;
    const nd3 = document.querySelector('[data-id="' + am.id + '"] line.needle');
    R.needle_x2_bigrange = +(+nd3.getAttribute('x2')).toFixed(1);
    R.needle_left_bigrange = R.needle_x2_bigrange < R.needle_x2_weak;

    // 7. 符号视图
    NB.state.P.mode = 'sym'; A.renderPhy();
    R.sym_motor = (() => { A.preset('motor', true); NB.state.P.mode = 'sym'; A.renderPhy();
      const m = NB.state.P.parts.find(p => p.type === 'motor');
      const t = document.querySelector('[data-id="' + m.id + '"] text');
      return t ? t.textContent : null; })();
    NB.state.P.mode = 'real'; A.renderPhy();

    // 8. 新建元件面板含电动机
    R.tool_count = document.querySelectorAll('#phy-tools .tool').length;
    R.has_motor_tool = [...document.querySelectorAll('#phy-tools .tool')].some(e => /电动机/.test(e.textContent));

    // 9. 实验库
    R.exp_phy = NB.catalog.phy.length;
    R.exp_motor = NB.catalog.phy.some(e => e.name === '电动机的转速与反转');

    // 10. 模板跑起来
    A.expStart('phy', NB.catalog.phy.findIndex(e => e.name === '电动机的转速与反转'));
    R.exp_step0 = (() => {
      const b = document.getElementById('phy-steps');
      return b ? (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50) : null;
    })();
    R.exp_cur = NB.state.EXP && NB.state.EXP.step;
  } catch (err) {
    R.fatal = String(err && err.stack || err);
  }
  R.errs = window.__errs;
  const pre = document.createElement('pre');
  pre.id = 'T'; pre.textContent = JSON.stringify(R);
  document.body.appendChild(pre);
}, 2200);
</script>
`;
html = html.replace('</body>', script + '</body>');
fs.writeFileSync(out, html);
console.log('probe →', out);
