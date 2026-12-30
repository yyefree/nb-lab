/* chem/inspector.js — 化学属性卡的渲染（v5.120 从 chem/view.js 拆出）
   只负责把选中容器的状态画成卡片；点击事件由 inspbind.js 通过 setInspBinder 注册进来，
   这样两边互不 import，避免循环依赖。 */
import { C, benchMass, buretteRead, drip, flaskConc, igniteAir, layerSummary, liquidStyle, omegaOf, pipFill, satInfo, stir, suck } from './engine.js';
import { RIG, VESSELS, nameOf } from './geom.js';
import { PROD, SP } from '../domain/chemdata.js';
import { $, clamp, num } from '../core/util.js';
import { nearestVessel } from './svgtools.js';
import { electrodesOf, galvanicSetup, platesOf, powerOn } from '../chem/electro.js';
import { ionReport } from '../chem/iontest.js';

let INSP_BIND = () => { };
export function setInspBinder(fn) { INSP_BIND = typeof fn === 'function' ? fn : () => { }; }


function renderInspector() {
  const box = $('#chem-inspector');
  const v = C.sel === null ? null : C.items.find(x => x.id === C.sel);
  if (!v) { box.classList.remove('on'); box.innerHTML = ''; return; }
  if (v.kind === 'balance') {
    box.classList.add('on');
    const now = +benchMass().toFixed(1);
    box.innerHTML = `
      <div class="insp-title"><span class="k">托盘天平</span><span class="b">#${v.id}</span>
        <button class="x" data-act="close">✕</button></div>
      <div class="kv"><span class="k">当前示数</span><span class="v">${num(now, 1)} g</span></div>
      <div class="kv"><span class="k">已称量</span><span class="v">${v.weighNo || 0} 次${v.read !== undefined ? '，上次 ' + num(v.read, 1) + ' g' : ''}</span></div>
      <div class="kv"><span class="k">量程</span><span class="v">0 ~ 500 g，精确到 0.1 g</span></div>
      <div class="hint-box">示数是台面上<b>所有器皿 + 药品</b>的合计质量（含瓶塞、铁钉）。反应前后各称一次，读数不变就说明<b>质量守恒</b>；敞口产气时气体会跑掉，读数会变小。</div>
      <div class="insp-actions"><button class="btn sm" data-act="weigh">称量并记录</button>
        <button class="btn sm danger" data-act="remove">移出台面</button></div>`;
    INSP_BIND(box, v);
    return;
  }
  if (v.kind === 'lamp') {
    box.classList.add('on');
    box.innerHTML = `
      <div class="insp-title"><span class="k">酒精灯</span><span class="b">#${v.id}</span>
        <button class="x" data-act="close">✕</button></div>
      <div class="kv"><span class="k">外焰温度</span><span class="v">约 500 ℃</span></div>
      <div class="kv"><span class="k">用途</span><span class="v">加热</span></div>
      <div class="hint-box">把酒精灯拖到容器<b>正下方</b>，容器就会被加热；移开即停止加热。</div>
      <div class="insp-actions"><button class="btn sm danger" data-act="remove">移出台面</button></div>`;
    INSP_BIND(box, v);
    return;
  }
  if (RIG[v.kind]) {
    box.classList.add('on');
    const rk = v.kind;
    if (rk === 'stand') {
      box.innerHTML = `
        <div class="insp-title"><span class="k">铁架台</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">部件</span><span class="v">铁圈 · 铁夹 · 立杆</span></div>
        <div class="kv"><span class="k">用途</span><span class="v">固定加热容器</span></div>
        <div class="hint-box">把烧杯拖到铁圈高度，酒精灯放在它下方即可加热。</div>
        <div class="insp-actions">
          <button class="btn sm" data-act="rotate">旋转 15°</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'stopper') {
      const host = v.host ? C.items.find(x => x.id === v.host) : null;
      box.innerHTML = `
        <div class="insp-title"><span class="k">橡皮塞</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">当前</span><span class="v">${host ? '塞在' + nameOf(host.kind) + ' #' + host.id + ' 口上' : '未使用'}</span></div>
        <div class="hint-box">把橡皮塞<b>拖到容器口</b>松手会自动塞上，拖动拉开即取下。用于集气或防止气体逸散。</div>
        <div class="insp-actions">
          ${host ? `<button class="btn sm" data-act="unstop">取下</button>` : `<button class="btn sm primary" data-act="autostop">自动塞到最近的容器口</button>`}
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'rod') {
      const host = v.host ? C.items.find(x => x.id === v.host) : null;
      box.innerHTML = `
        <div class="insp-title"><span class="k">玻璃棒</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">当前</span><span class="v">${host ? '插在' + nameOf(host.kind) + ' #' + host.id + ' 里' : '放在台面上'}</span></div>
        <div class="kv"><span class="k">用途</span><span class="v">搅拌 · 引流 · 防暴沸</span></div>
        <div class="hint-box">玻璃棒插进容器后点「🥄 搅拌」：<b>加快溶解</b>、让受热均匀<b>防止暴沸飞溅</b>，反应也会更快一些。</div>
        <div class="insp-actions">
          ${host ? `<button class="btn sm primary" data-act="stir">🥄 搅拌</button>` : `<button class="btn sm primary" data-act="insert">插进最近的容器</button>`}
          ${host ? `<button class="btn sm" data-act="lift">拔出</button>` : ''}
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'hose') {
      const A = v.a ? C.items.find(x => x.id === v.a) : null;
      const B = v.b ? C.items.find(x => x.id === v.b) : null;
      box.innerHTML = `
        <div class="insp-title"><span class="k">导管</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">左端</span><span class="v">${A ? nameOf(A.kind) + ' #' + A.id : '未连接'}</span></div>
        <div class="kv"><span class="k">右端</span><span class="v">${B ? nameOf(B.kind) + ' #' + B.id : '未连接'}</span></div>
        <div class="kv"><span class="k">已导气</span><span class="v">${v.flow || 0} 次</span></div>
        <div class="hint-box">点下面的按钮选择一端，再点<b>容器</b>即可接通。两端都接好时，一端产生的气体会沿导管进入另一端。</div>
        <div class="insp-actions">
          <button class="btn sm ${v.a ? '' : 'primary'}" data-act="linkA">${v.a ? '改接左端' : '连接左端'}</button>
          <button class="btn sm ${v.b ? '' : 'primary'}" data-act="linkB">${v.b ? '改接右端' : '连接右端'}</button>
          <button class="btn sm" data-act="unlink">断开两端</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'dropper') {
      const src = v.held ? C.items.find(x => x.id === v.held.src) : null;
      const held = v.held ? v.held.vol : 0;
      const tgt = nearestVessel(v);
      box.innerHTML = `
        <div class="insp-title"><span class="k">胶头滴管</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">管内液体</span><span class="v">${held > 0.005 ? num(held, 2) + ' mL' : '空'}</span></div>
        <div class="kv"><span class="k">吸自</span><span class="v">${src ? nameOf(src.kind) + ' #' + src.id : '—'}</span></div>
        <div class="kv"><span class="k">已滴</span><span class="v">${v.drops || 0} 滴（1 mL ≈ 20 滴）</span></div>
        <div class="kv"><span class="k">目标</span><span class="v">${tgt ? nameOf(tgt.kind) + ' #' + tgt.id : '附近没有容器'}</span></div>
        <div class="hint-box">先把滴管拖到<b>盛液容器旁</b>点「💉 吸取」，再拖到<b>目标容器旁</b>点「💧 滴 1 滴 / 连滴」。滴加时滴管要<b>悬空垂直</b>，不能伸进容器、不能碰壁，更不能倒置平放。</div>
        <div class="insp-actions">
          <button class="btn sm ${held > 0.005 ? '' : 'primary'}" data-act="suck" ${tgt ? '' : 'disabled'}>💉 吸取（2 mL）</button>
          <button class="btn sm primary" data-act="drip" data-n="1" ${held > 0.005 && tgt ? '' : 'disabled'}>💧 滴 1 滴</button>
          <button class="btn sm" data-act="drip" data-n="5" ${held > 0.005 && tgt ? '' : 'disabled'}>💧 连滴 5 滴</button>
          <button class="btn sm" data-act="dripAll" ${held > 0.005 && tgt ? '' : 'disabled'}>🫗 全部滴入</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'clamp' || rk === 'tongs') {
      const isClamp = rk === 'clamp';
      const host = v.hold ? C.items.find(x => x.id === v.hold) : null;
      const cand = nearestVessel(v, o => isClamp ? o.kind === 'tube' : (o.kind === 'dish' || o.kind === 'spoon'));
      box.innerHTML = `
        <div class="insp-title"><span class="k">${isClamp ? '试管夹' : '坩埚钳'}</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">当前</span><span class="v">${host ? '夹住' + nameOf(host.kind) + ' #' + host.id : '未夹持'}</span></div>
        <div class="kv"><span class="k">用途</span><span class="v">${isClamp ? '夹持试管加热' : '夹取灼热的蒸发皿 / 燃烧匙'}</span></div>
        <div class="kv"><span class="k">附近可夹</span><span class="v">${cand ? nameOf(cand.kind) + ' #' + cand.id : '—'}</span></div>
        <div class="hint-box">${isClamp
          ? '加热试管必须用<b>试管夹</b>夹住试管<b>中上部</b>（距管口约 1/3 处）；手要握在木柄上，不能接触金属夹口，管口不要对着人。'
          : '蒸发皿、燃烧匙灼热时不能直接用手拿，要用<b>坩埚钳</b>夹取；取下的热器材放在石棉网上冷却，不能直接放桌面。'}</div>
        <div class="insp-actions">
          ${host ? `<button class="btn sm" data-act="ungrip">松开</button>`
                 : `<button class="btn sm primary" data-act="grip" ${cand ? '' : 'disabled'}>${isClamp ? '夹住最近的试管' : '夹住最近的蒸发皿'}</button>`}
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'thermo') {
      const host = v.host ? C.items.find(x => x.id === v.host) : null;
      const cand = nearestVessel(v, null, 320);
      box.innerHTML = `
        <div class="insp-title"><span class="k">温度计</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">读数</span><span class="v">${host ? num(host ? (v.pos === 'vapor' ? (host.vaporT != null ? host.vaporT : (host.temp || 22)) : (host.temp || 22)) : 22, 0) + ' ℃' : '—'}</span></div>
        <div class="kv"><span class="k">插入</span><span class="v">${host ? nameOf(host.kind) + ' #' + host.id + (v.pos === 'vapor' ? '（支管口 · 测蒸气）' : '（液体中 · 测液体）') : '未插入'}</span></div>
        <div class="kv"><span class="k">量程</span><span class="v">0 – 120 ℃</span></div>
        <div class="kv"><span class="k">附近容器</span><span class="v">${cand ? nameOf(cand.kind) + ' #' + cand.id : '—'}</span></div>
        <div class="hint-box">温度计的<b>水银球</b>要插到液体里才准；<b>蒸馏</b>时水银球应与<b>支管口齐平</b>，测的是<b>蒸气</b>温度而不是液体温度。读数时视线与液柱上表面相平，温度计不能当搅拌棒用。</div>
        <div class="insp-actions">
          <button class="btn sm ${host && v.pos === 'vapor' ? '' : 'primary'}" data-act="therm" data-pos="vapor" ${cand ? '' : 'disabled'}>插入支管口（测蒸气）</button>
          <button class="btn sm ${host && v.pos !== 'vapor' ? '' : (host ? '' : 'primary')}" data-act="therm" data-pos="liquid" ${cand ? '' : 'disabled'}>插入液体中（测液体）</button>
          ${host ? `<button class="btn sm" data-act="thermOut">拔出</button>` : ''}
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'pipette') {
      const pip = v.pip || null;
      const src = pip ? C.items.find(x => x.id === pip.src) : null;
      const cand = nearestVessel(v, o => o.kind !== 'cflask' && (o.vol || 0) >= 26, 360);
      const flask = nearestVessel(v, o => o.kind === 'cflask', 360);
      box.innerHTML = `
        <div class="insp-title"><span class="k">移液管</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">规格</span><span class="v">25.00 mL 单刻度</span></div>
        <div class="kv"><span class="k">管内</span><span class="v">${pip ? num(pip.vol, 2) + ' mL（来自' + nameOf(src ? src.kind : 'beaker') + '）' : '空'}</span></div>
        <div class="kv"><span class="k">已移出</span><span class="v">${num(v.delivered || 0, 2)} mL</span></div>
        <div class="kv"><span class="k">润洗</span><span class="v">${v.rinsed ? '已用待测液润洗 2～3 次' : '未润洗'}</span></div>
        <div class="hint-box">移液管只有<b>一条刻度线</b>，只能准确量取它标定的体积（这里是 25.00 mL）。用前先用待测液<b>润洗 2～3 次</b>，吸液时<b>用洗耳球</b>、管尖插入液面下 1～2 cm，液面升到刻度线以上后提起、垂直放液到<b>凹液面最低处与刻度线相切</b>；残留在管尖的液体<b>不能吹出</b>。</div>
        <div class="insp-actions">
          <button class="btn sm ${v.rinsed ? '' : 'primary'}" data-act="pipRinse">用待测液润洗</button>
          <button class="btn sm primary" data-act="pipFill" ${cand ? '' : 'disabled'}>吸取 25.00 mL</button>
          <button class="btn sm" data-act="pipOut" ${flask ? '' : 'disabled'}>放入容量瓶</button>
          <button class="btn sm" data-act="pipDrop" ${pip ? '' : 'disabled'}>管内排空</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'gauze') {
      const under = v.under ? C.items.find(x => x.id === v.under) : null;
      const cand = nearestVessel(v, o => o.kind === 'distflask' || o.kind === 'flask' || o.kind === 'beaker' || o.kind === 'dish', 320);
      box.innerHTML = `
        <div class="insp-title"><span class="k">石棉网</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">位置</span><span class="v">${under ? '垫在' + nameOf(under.kind) + ' #' + under.id + ' 下面' : '放在台面上'}</span></div>
        <div class="kv"><span class="k">作用</span><span class="v">分散火焰热量 · 受热均匀</span></div>
        <div class="kv"><span class="k">附近容器</span><span class="v">${cand ? nameOf(cand.kind) + ' #' + cand.id : '—'}</span></div>
        <div class="hint-box">烧杯、锥形瓶、蒸馏烧瓶这类玻璃容器<b>不能直接架在火焰上</b>加热，中间要垫一层<b>石棉网</b>：它把火焰集中在一点的热量摊开，容器不会因受热不匀而炸裂。</div>
        <div class="insp-actions">
          ${under ? `<button class="btn sm" data-act="gauzeOff">取走</button>`
                  : `<button class="btn sm primary" data-act="gauzeOn" ${cand ? '' : 'disabled'}>垫到最近容器下面</button>`}
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'condenser') {
      const a = v.a ? C.items.find(x => x.id === v.a) : null;
      const b = v.b ? C.items.find(x => x.id === v.b) : null;
      box.innerHTML = `
        <div class="insp-title"><span class="k">冷凝管</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">左端（蒸气）</span><span class="v">${a ? nameOf(a.kind) + ' #' + a.id : '未连接'}</span></div>
        <div class="kv"><span class="k">右端（馏出）</span><span class="v">${b ? nameOf(b.kind) + ' #' + b.id : '未连接'}</span></div>
        <div class="kv"><span class="k">已馏出</span><span class="v">${num(v.recv || 0, 1)} mL</span></div>
        <div class="kv"><span class="k">冷凝水</span><span class="v">下口进 · 上口出（与蒸气逆流）</span></div>
        <div class="hint-box">蒸馏时<b>内管</b>走蒸气、<b>外管</b>夹层通冷水：水从<b>下口进、上口出</b>，与蒸气方向相反（逆流）冷却效果最好。蒸气在内管里冷凝成液滴，沿管的下端滴进接收瓶。左端接蒸馏烧瓶的<b>支管</b>，右端接接收容器。</div>
        <div class="insp-actions">
          <button class="btn sm ${v.a ? '' : 'primary'}" data-act="condA">${v.a ? '改接' : '连接'}蒸馏烧瓶</button>
          <button class="btn sm ${v.b ? '' : 'primary'}" data-act="condB">${v.b ? '改接' : '连接'}接收容器</button>
          <button class="btn sm" data-act="condClear">断开</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'znplate' || rk === 'cuplate') {
      const isZn = rk === 'znplate';
      const host = C.items.find(o => VESSELS[o.kind] && platesOf(o).some(p => p.id === v.id));
      const g = galvanicSetup();
      const inCell = g.ok && (isZn ? g.znPlate === v : g.cuPlate === v);
      box.innerHTML = `
        <div class="insp-title"><span class="k">${isZn ? '锌片' : '铜片'}</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">位置</span><span class="v">${host ? '插在' + nameOf(host.kind) + ' #' + host.id + ' 的溶液里' : '放在台面上'}</span></div>
        <div class="kv"><span class="k">角色</span><span class="v">${isZn ? '负极（较活泼，失电子被氧化）' : '正极（较不活泼，Cu²⁺ 在此得电子）'}</span></div>
        ${isZn ? `<div class="kv"><span class="k">已溶解</span><span class="v">${num(v.dissolved || 0, 1)} 份（片子变薄）</span></div>`
               : `<div class="kv"><span class="k">已析出铜</span><span class="v">${num(v.grown || 0, 1)} 份（表面变厚）</span></div>`}
        <div class="kv"><span class="k">构成原电池</span><span class="v">${inCell ? '是（两杯 + 盐桥已连通）' : '否'}</span></div>
        <div class="hint-box"><b>${isZn ? '锌' : '铜'}片要插进对应的电解质溶液里</b>：锌片插进 ZnSO₄ 溶液（负极）、铜片插进 CuSO₄ 溶液（正极），两个烧杯之间架一支<b>盐桥</b>，再用导线把两片金属连起来（本实验用电流表代表外电路）。</div>
        <div class="insp-actions">
          <button class="btn sm" data-act="rotate">旋转 15°</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'saltbridge') {
      const g = galvanicSetup();
      const linked = g.ok;
      box.innerHTML = `
        <div class="insp-title"><span class="k">盐桥</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">管内</span><span class="v">饱和 KCl 溶液（琼脂凝固）</span></div>
        <div class="kv"><span class="k">连接状态</span><span class="v">${linked ? '两端已分别插进两个半电池' : '未连通'}</span></div>
        <div class="kv"><span class="k">离子迁移</span><span class="v">${linked ? 'K⁺ → 铜半电池，Cl⁻ → 锌半电池' : '—'}</span></div>
        <div class="hint-box">盐桥把两个半电池<b>连通</b>而不让两种溶液直接混合：负极区积累的 Zn²⁺ 正电荷由 Cl⁻ 中和，正极区消耗 Cu²⁺ 留下的负电荷由 K⁺ 中和。<b>没有盐桥，电流会立刻停止</b>。拖到两个烧杯之间，让两头都插进液面以下。</div>
        <div class="insp-actions">
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    } else if (rk === 'galv') {
      const g = galvanicSetup();
      const c = g.ok ? g.cuV.cell : null;
      box.innerHTML = `
        <div class="insp-title"><span class="k">电流表</span><span class="b">#${v.id}</span>
          <button class="x" data-act="close">✕</button></div>
        <div class="kv"><span class="k">装置</span><span class="v">${g.ok ? '已接入原电池外电路' : '未构成回路'}</span></div>
        <div class="kv"><span class="k">读数</span><span class="v">${c && g.cuV.cellOn ? num(c.i, 0) + ' mA' : '0 mA（指针居中）'}</span></div>
        <div class="kv"><span class="k">指针偏转</span><span class="v">${c && g.cuV.cellOn ? '偏向正极一侧，说明电子由 Zn 流向 Cu' : '未偏转'}</span></div>
        <div class="hint-box">电流表<b>串联</b>在外电路里，指针偏转方向表示电流方向。<b>电子</b>从锌片（负极）经导线流向铜片（正极），而规定的<b>电流方向</b>与电子流向相反，所以电流表读的是"正极 → 负极"的方向。</div>
        <div class="insp-actions">
          <button class="btn sm" data-act="rotate">旋转 15°</button>
          <button class="btn sm danger" data-act="remove">移出台面</button>
        </div>`;
    }
    INSP_BIND(box, v);
    return;
  }
  const G = VESSELS[v.kind];
  const st = liquidStyle(v);
  const isGas = k => SP[k] && SP[k].gas;
  const sol = Object.keys(v.solutes).filter(k => v.solutes[k] > 0.05 && !isGas(k));
  const gases = Object.keys(v.solutes).filter(k => v.solutes[k] > 0.05 && isGas(k));
  const soli = Object.keys(v.solids).filter(k => v.solids[k] > 0.05);
  const pre = Object.keys(v.precip).filter(k => v.precip[k] > 0.02);
  const stateTxt = v.burning ? '🔥 燃烧中' : (v.boiling ? '沸腾' : (v.heating ? '加热中' : (v.temp > 40 ? '温热' : '常温')));
  /* 该容器是否是原电池的一个半电池：是的话属性卡只保留电化学相关按钮 */
  const gCell = galvanicSetup();
  const inCell = gCell.ok && (gCell.znV === v || gCell.cuV === v);

  box.classList.add('on');
  box.innerHTML = `
    <div class="insp-title"><span class="k">${G.name}</span><span class="b">#${v.id}</span>
      <button class="x" data-act="close">✕</button></div>
    <div class="kv"><span class="k">液体体积</span><span class="v">${num(v.vol)} / ${G.cap} mL</span></div>
    <div class="kv"><span class="k">温度</span><span class="v">${num(v.temp, 0)} ℃</span></div>
    <div class="kv"><span class="k">状态</span><span class="v">${stateTxt}</span></div>
    ${v.kmeta && v.kmeta.K ? `<div class="kv"><span class="k">平衡常数 K</span><span class="v">${v.kmeta.K}（${v.temp >= 40 ? '放热：升温 K 减小' : (v.temp < 15 ? '低温 K 增大' : '随温度变化')}）</span></div>` : ''}
    ${v.kmeta && v.kmeta.eqCp != null ? `<div class="kv"><span class="k">初次平衡 Fe(SCN)₃</span><span class="v">${v.kmeta.eqCp.toFixed(2)}</span></div>` : ''}
    ${v.kind === 'cylinder' ? (() => {
      const rd = cylRead(v);
      return `<div class="kv"><span class="k">读数（${rd.eyeName}）</span><span class="v">${rd.read} mL</span></div>
      <div class="kv"><span class="k">视线</span><span class="v">${rd.eye === 'level' ? '凹液面最低处与视线相平（正确）'
        : (rd.eye === 'up' ? '仰视：读数偏小 ' + Math.abs(rd.err) + ' mL' : '俯视：读数偏大 ' + rd.err + ' mL')}</span></div>`;
    })() : ''}
    ${v.vol > 0.5 && v.kind !== 'fsep' && v.kind !== 'uwater' ? `<div class="kv"><span class="k">溶液浓度</span><span class="v">${(v.conc || 1).toFixed(1)} mol/L</span></div>` : ''}
    ${v.vol > 0.5 && v.kind !== 'fsep' && v.kind !== 'uwater' && omegaOf(v) > 0 ? `<div class="kv"><span class="k">ω</span><span class="v">${omegaOf(v)}%（溶质/溶液）</span></div>` : ''}
    ${v.kind === 'cflask' ? (() => {
      const c = flaskConc(v);
      return `<div class="kv"><span class="k">刻度线</span><span class="v">100 mL（瓶颈上唯一一条）</span></div>
      <div class="kv"><span class="k">溶质</span><span class="v">${num(c.n, 2)} mmol</span></div>
      <div class="kv"><span class="k">浓度 c = n/V</span><span class="v">${c.c.toFixed(4)} mol/L</span></div>
      <div class="kv"><span class="k">定容</span><span class="v">${v.over ? '⚠ 液面高于刻度线（水加多了，浓度偏低）' : (Math.abs(v.vol - G.cap) < 0.2 ? '已到刻度线（正确）' : (v.vol > G.cap - 12 ? '接近刻度线，改用胶头滴管' : '未到刻度线'))}</span></div>
      <div class="kv"><span class="k">摇匀</span><span class="v">${v.mixed ? '已摇匀' : '未摇匀'}</span></div>
      ${v.eye && v.eye !== 'level' ? `<div class="kv"><span class="k">视线</span><span class="v">${v.eye === 'up' ? '仰视刻度线：实际液面偏高，浓度偏低' : '俯视刻度线：实际液面偏低，浓度偏高'}</span></div>` : ''}`;
    })() : ''}
    ${v.kind === 'burette' ? `<div class="kv"><span class="k">读数</span><span class="v">${buretteRead(v).toFixed(2)} mL（0 在上）</span></div>
    <div class="kv"><span class="k">已放出</span><span class="v">${num(v.used || 0, 2)} mL</span></div>
    <div class="kv"><span class="k">旋塞</span><span class="v">${v.cocked ? '打开（正在放液）' : '关闭'}</span></div>` : ''}
    ${v.kind === 'fsep' ? (() => {
      const ls = layerSummary(v);
      return `<div class="kv"><span class="k">分层</span><span class="v">${ls.length > 1 ? (v.settled ? '已静置分层（' + ls.length + ' 层）' : '两层混在一起，需要振荡后静置') : '只有一层液体'}</span></div>
      <div class="kv"><span class="k">上口塞</span><span class="v">${v.stoppered ? '已塞紧' : '未塞（振荡前必须检查）'}</span></div>
      ${ls.length ? `<div class="chips">${ls.map((l, i) => `<span class="chip">${i === 0 ? '下层' : i === ls.length - 1 ? '上层' : '中层'}：${l.name} ${num(l.vol, 1)} mL${(l.tint === '#8e4bb5' || l.tint === '#7c3fa8') ? '（紫红）' : ''}</span>`).join('')}</div>` : ''}`;
    })() : ''}
    ${v.satFor && (v.solids[v.satFor] || 0) > 0.02 && !satInfo(v) ? `<div class="kv"><span class="k">溶解状态</span><span class="v">底部有未溶解的固体</span></div>` : ''}
    ${(() => {
      const si = satInfo(v);
      if (!si) return '';
      const nm = (SP[si.k] && SP[si.k].n) || si.k;
      const sd = +(v.solids && v.solids[si.k] || 0).toFixed(1);
      const txt = si.left > 0.05
        ? `未饱和 · 还能再溶 <b>${si.left}</b> g（上限 ${si.max} g）`
        : `已饱和 · 上限 ${si.max} g${sd > 0.02 ? `（剩 ${sd} g）` : ''}`;
      return `<div class="kv"><span class="k">饱和度</span><span class="v" title="${nm}：${si.cur} g / 最多 ${si.max} g">${txt}</span></div>`;
    })()}
    ${v.kind === 'funnel' ? `<div class="kv"><span class="k">滤纸</span><span class="v">${v.paper ? '已垫好（用水润湿贴壁）' : '未垫'}</span></div>` : ''}
    ${v.kind === 'funnel' && Object.keys(v.residue || {}).length ? `<div class="kv"><span class="k">滤渣</span><span class="v">${Object.keys(v.residue).map(k => (SP[k] && SP[k].n) || (PROD[k] && PROD[k].n) || k).join('、')}</span></div>` : ''}
    ${v.phTest ? `<div class="kv"><span class="k">pH 试纸</span><span class="v"><i style="display:inline-block;width:14px;height:9px;border-radius:2px;vertical-align:-1px;margin-right:5px;background:${v.phTest.fill}"></i>≈ ${v.phTest.ph}（${v.phTest.name}）</span></div>` : ''}
    ${(() => {
      const els = electrodesOf(v);
      if (!els.length || v.kind === 'uwater') return '';
      const e = v.ely || { t: 0, cl2: 0, cu: 0 };
      return `<div class="kv"><span class="k">插入电极</span><span class="v">${els.length} 支（左 − 阴极 / 右 ＋ 阳极）</span></div>
      <div class="kv"><span class="k">直流电源</span><span class="v">${powerOn() ? '已就位' : '未放置'}</span></div>
      <div class="kv"><span class="k">电源状态</span><span class="v">${v.elyOn ? '⚡ 正在电解' : '未通电'}</span></div>
      ${v.ely ? `<div class="kv"><span class="k">电解时间</span><span class="v">${num(e.t, 0)} s</span></div>
      <div class="kv"><span class="k">阳极 Cl₂</span><span class="v">${num(e.cl2, 1)}（黄绿色气泡）</span></div>
      <div class="kv"><span class="k">阴极 Cu</span><span class="v">${num(e.cu, 1)}（红色固体）</span></div>` : ''}`;
    })()}
    ${v.kind === 'uwater' ? (() => {
      const w = v.wely || { t: 0, h2: 0, o2: 0 };
      const els = electrodesOf(v);
      return `<div class="kv"><span class="k">插入电极</span><span class="v">${els.length} 支（左 − / 右 ＋）</span></div>
      <div class="kv"><span class="k">直流电源</span><span class="v">${powerOn() ? '已就位' : '未放置'}</span></div>
      <div class="kv"><span class="k">电源状态</span><span class="v">${v.wElyOn ? '⚡ 正在通电电解' : '未通电'}</span></div>
      <div class="kv"><span class="k">通电时间</span><span class="v">${num(w.t, 0)} s</span></div>
      <div class="kv"><span class="k">阴极 H₂</span><span class="v">${num(w.h2, 1)} 份${v.gasTested && v.gasTested.h2 ? '（已检验：氢气）' : ''}</span></div>
      <div class="kv"><span class="k">阳极 O₂</span><span class="v">${num(w.o2, 1)} 份${v.gasTested && v.gasTested.o2 ? '（已检验：氧气）' : ''}</span></div>
      <div class="kv"><span class="k">体积比</span><span class="v">${w.o2 > 0.2 ? (w.h2 / w.o2).toFixed(2) + ' : 1' + (Math.abs(w.h2 / w.o2 - 2) < 0.15 ? '（≈ 2 : 1）' : '') : '尚无氧气'}</span></div>
      ${v.welyFull ? '<div class="kv warn"><span class="k">⚠ 提示</span><span class="v">两腿气体已收满，先开旋塞放出气体或检验后再继续</span></div>' : ''}`;
    })() : ''}
    ${(() => {
      const g = galvanicSetup();
      if (!g.ok || (g.znV !== v && g.cuV !== v)) return '';
      const isZn = g.znV === v;
      const c = g.cuV.cell;
      const on = !!g.cuV.cellOn;
      return `<div class="kv"><span class="k">装置</span><span class="v">原电池 · ${isZn ? '<b>锌半电池（负极）</b>' : '<b>铜半电池（正极）</b>'}</span></div>
      <div class="kv"><span class="k">盐桥</span><span class="v">已连通（KCl 饱和溶液）</span></div>
      <div class="kv"><span class="k">电动势</span><span class="v">${g.emf} V</span></div>
      <div class="kv"><span class="k">工作状态</span><span class="v">${on ? '🔵 正在放电（有电流）' : '开路，无电流'}</span></div>
      ${c ? `<div class="kv"><span class="k">放电时间</span><span class="v">${num(c.t, 0)} s</span></div>
      <div class="kv"><span class="k">电流</span><span class="v">${num(c.i, 0)} mA</span></div>
      <div class="kv"><span class="k">负极 Zn</span><span class="v">溶解 ${num(c.zn, 1)} 份（锌片变薄）</span></div>
      <div class="kv"><span class="k">正极 Cu</span><span class="v">析出 ${num(c.cu, 1)} 份（铜片变厚）</span></div>` : ''}`;
    })()}
    <div class="kv"><span class="k">外观</span><span class="v">${v.kind === 'fsep'
      ? ((v.layers || []).length > 1 ? '两层液体：' + (() => { const ls = layerSummary(v); const hasOrg = ls.some(l => l.tint === '#8e4bb5' || l.tint === '#7c3fa8'); return hasOrg ? '下层紫红色（含碘）、上层褪色' : (v.settled ? '已分层' : '混浊，两层未分开'); })() : '一层液体')
      : (v.vol > 0.5 ? st.note : (gases.length ? '瓶中气体：' + gases.map(k => SP[k].n).join('、') : (soli.length ? '固体' : '空')))}</span></div>
    ${sol.length ? `<div class="chips">${sol.map(k => `<span class="chip">${SP[k] ? SP[k].n : (PROD[k] ? PROD[k].n : k)}</span>`).join('')}</div>` : ''}
    ${gases.length ? `<div class="chips">${gases.map(k => `<span class="chip">通入 ${SP[k].n}</span>`).join('')}</div>` : ''}
    ${soli.length ? `<div class="chips">${soli.map(k => `<span class="chip solid">${SP[k].n} ${num(v.solids[k], 1)} g</span>`).join('')}</div>` : ''}
    ${pre.length ? `<div class="chips">${pre.map(k => `<span class="chip preci">${PROD[k].n} 沉淀</span>`).join('')}</div>` : ''}
    ${(() => {
      const rp = ionReport(v);
      if (!rp.any && !rp.fake.length) return '';
      return `<div class="kv"><span class="k">离子检验</span><span class="v">${rp.any
        ? '已检出 ' + rp.ions.map(x => '<b>' + x.ion + '</b>').join('、')
        : '有白色沉淀，但还不能定性'}</span></div>
      ${rp.ions.map(x => `<div class="kv"><span class="k">${x.ion}</span><span class="v">${x.ev}</span></div>`).join('')}
      ${rp.fake.length ? `<div class="kv warn"><span class="k">⚠ 假象</span><span class="v">${rp.fake.join('；')}</span></div>` : ''}`;
    })()}
    <div class="insp-actions">
      ${inCell || v.kind === 'uwater' ? '' : (v.kind === 'funnel' || v.kind === 'cylinder' || v.kind === 'fsep' || v.kind === 'burette' ? '' : `<button class="btn sm ${v.heating ? '' : 'primary'}" data-act="lamp">${v.heating ? '🔥 正在加热' : '🔥 放酒精灯加热'}</button>`)}
      ${v.kind === 'spoon' ? `<button class="btn sm primary" data-act="igniteAir">🔥 在空气中点燃</button>` : ''}
      ${v.kind === 'gasjar' && !v.inverted ? `<button class="btn sm primary" data-act="topple">🔄 倒扣进水里（排水法）</button>` : ''}
      ${v.kind === 'gasjar' && !v.inverted ? `<button class="btn sm" data-act="cover">${v.covered ? '🪟 移开玻璃片' : '🪟 盖玻璃片'}</button>` : ''}
      ${v.kind === 'gasjar' && v.inverted ? `<button class="btn sm" data-act="untopple">⬆ 取出正放</button>` : ''}
      ${v.kind === 'trough' ? `<button class="btn sm primary" data-act="fillwater">💧 注满水</button>` : ''}
      ${v.kind === 'funnel' ? `<button class="btn sm ${v.paper ? '' : 'primary'}" data-act="paper">${v.paper ? '🧻 取下滤纸' : '🧻 垫滤纸'}</button>` : ''}
      ${v.kind === 'funnel' && v.paper ? `<button class="btn sm primary" data-act="filter">🚰 过滤</button>` : ''}
      ${v.gas || v.gasType ? `<button class="btn sm" data-act="smstick">🕯 插入带火星木条</button>` : ''}
      ${v.vol > 0.5 ? `<button class="btn sm" data-act="ph">🧪 pH 试纸</button>` : ''}
      ${inCell || v.kind === 'uwater' ? '' : (v.kind !== 'funnel' && v.kind !== 'burette' && v.kind !== 'cflask' && v.kind !== 'cylinder' && v.kind !== 'fsep' ? `<button class="btn sm" data-act="qadd" data-id="hno3">＋稀硝酸</button>
      <button class="btn sm" data-act="qadd" data-id="agno3">＋AgNO₃</button>
      <button class="btn sm" data-act="qadd" data-id="bacl2">＋BaCl₂</button>` : '')}
      ${v.kind === 'burette' ? `<button class="btn sm primary" data-act="bfill" data-id="naoh">装 NaOH 标准液</button>
      <button class="btn sm" data-act="bfill" data-id="hcl">装盐酸标准液</button>
      <button class="btn sm" data-act="cock">${v.cocked ? '🔒 关闭旋塞' : '🔓 打开旋塞'}</button>
      <button class="btn sm" data-act="tit" data-ml="5">快放 5 mL</button>
      <button class="btn sm" data-act="tit" data-ml="1">慢放 1 mL</button>
      <button class="btn sm" data-act="tit" data-n="5">滴 5 滴</button>
      <button class="btn sm" data-act="tit" data-n="1">滴 1 滴</button>
      <button class="btn sm" data-act="tit" data-n="0.5">加半滴</button>` : ''}
      ${v.kind !== 'uwater' && electrodesOf(v).length >= 2 ? `<button class="btn sm primary" data-act="ely" data-sec="10">⚡ 电解 10 s</button>
      <button class="btn sm" data-act="ely" data-sec="30">⚡ 电解 30 s</button>
      <button class="btn sm" data-act="elyStop">⏹ 断开电源</button>` : ''}
      ${v.kind === 'uwater' ? `<button class="btn sm primary" data-act="wely" data-sec="10">⚡ 通电 10 s</button>
      <button class="btn sm" data-act="wely" data-sec="30">⚡ 通电 30 s</button>
      <button class="btn sm" data-act="welyStop">⏹ 断开电源</button>
      <button class="btn sm" data-act="wtest" data-gas="h2">🕯 点燃检验 H₂</button>
      <button class="btn sm" data-act="wtest" data-gas="o2">🪵 带火星木条检验 O₂</button>` : ''}
      ${(() => {
        const g = galvanicSetup();
        if (!g.ok || g.znV !== v) return '';
        return `<button class="btn sm primary" data-act="gv" data-sec="10">🔵 放电 10 s</button>
      <button class="btn sm" data-act="gv" data-sec="30">🔵 放电 30 s</button>
      <button class="btn sm" data-act="gvStop">⏹ 断开电路</button>`;
      })()}
      ${v.kind === 'fsep' ? `<button class="btn sm primary" data-act="shake">🌀 振荡萃取</button>
      <button class="btn sm" data-act="settle">⏳ 静置分层</button>
      <button class="btn sm" data-act="lower">⬇ 放出下层液体</button>
      <button class="btn sm" data-act="upper">⬆ 倒出上层液体</button>
      <button class="btn sm" data-act="fstop">${v.stoppered ? '取下上口塞' : '塞上上口塞'}</button>` : ''}
      <button class="btn sm primary" data-act="pour" ${v.vol > 0.5 ? '' : 'disabled'}>倒入其他容器</button>
      ${v.kind === 'cylinder' ? `<button class="btn sm ${(v.eye || 'level') === 'level' ? 'primary' : ''}" data-act="eye" data-eye="level">👁 平视读数</button>
      <button class="btn sm ${v.eye === 'up' ? 'primary' : ''}" data-act="eye" data-eye="up">👁 仰视读数</button>
      <button class="btn sm ${v.eye === 'down' ? 'primary' : ''}" data-act="eye" data-eye="down">👁 俯视读数</button>` : ''}
      ${v.kind === 'cflask' ? `<button class="btn sm primary" data-act="cfApprox">加蒸馏水到接近刻度</button>
      <button class="btn sm" data-act="cfDrip">胶头滴管定容（1 滴）</button>
      <button class="btn sm" data-act="cfExact">正好到刻度线</button>
      <button class="btn sm" data-act="cfEye" data-eye="up">👁 仰视定容</button>
      <button class="btn sm" data-act="cfEye" data-eye="down">👁 俯视定容</button>
      <button class="btn sm primary" data-act="cfShake">🔄 摇匀</button>` : ''}
      <button class="btn sm" data-act="rotate">旋转 15°</button>
      ${v.kind === 'funnel' || v.kind === 'cylinder' || v.kind === 'burette' || v.kind === 'cflask' ? '' : `<button class="btn sm" data-act="dilute">加水稀释</button>
      <button class="btn sm" data-act="conc" data-c="0.5">0.5 mol/L</button>
      <button class="btn sm" data-act="conc" data-c="1">1 mol/L</button>
      <button class="btn sm" data-act="conc" data-c="2">2 mol/L</button>`}
      <button class="btn sm" data-act="empty">倒空洗净</button>
      <button class="btn sm danger" data-act="remove">移出台面</button>
    </div>
    <div class="hint-box">${inCell
      ? '这是<b>原电池</b>的一个半电池：' + (gCell.znV === v
        ? '<b>负极</b>（锌片插在 ZnSO₄ 里）。锌比铜活泼，<b>Zn − 2e⁻ → Zn²⁺</b>，锌片不断溶解变薄，把电子交给外电路。'
        : '<b>正极</b>（铜片插在 CuSO₄ 里）。溶液中的 <b>Cu²⁺ + 2e⁻ → Cu</b>，在铜片表面析出红色铜，蓝色逐渐变浅。')
        + '两杯之间必须有<b>盐桥</b>（两头都插进液面以下）才能持续放电：K⁺ 移向铜半电池、Cl⁻ 移向锌半电池，中和两侧积累的电荷。'
      : v.kind === 'uwater'
      ? '电解器（U 形管）用来<b>电解水</b>：两腿各插一支石墨电极、接上直流电源后通电。阴极（接 −）收 <b>H₂</b>、阳极（接 ＋）收 <b>O₂</b>，气体把两腿液面往下压，读数看腿上的刻度。收满后开尖嘴旋塞检验：<b>点燃有淡蓝色火焰（或爆鸣声）</b>的是氢气；<b>带火星木条复燃</b>的是氧气。两条腿气柱高度比应当稳定在 <b>2 : 1</b>。'
      : v.kind === 'cflask'
      ? '容量瓶<b>只用来配制确定浓度的溶液</b>，不能加热、不能长期存放、更不能直接溶解固体。加水到<b>接近</b>刻度线后改用<b>胶头滴管</b>逐滴加到<b>凹液面最低处与刻度线相切</b>，然后盖塞<b>倒转摇匀</b>。定容时<b>仰视</b>刻度线会加水偏多，浓度<b>偏低</b>；<b>俯视</b>则加少，浓度<b>偏高</b>。'
      : v.kind === 'spoon'
      ? '燃烧匙只能放<b>少量固体</b>。先先在药品库点药品加到勺里，再点「🔥 在空气中点燃」，观察火焰颜色与生成物。'
      : v.kind === 'trough'
      ? '水槽用于<b>排水法集气</b>：先点「💧 注满水」，再用集气瓶的「🔄 倒扣进水里」，最后把导管口对准瓶口。'
      : v.kind === 'gasjar'
      ? '集气瓶可以<b>倒扣进水槽</b>用排水法收集气体，也可以正放用向上排空气法；插入带火星的木条可检验氧气。'
      : v.kind === 'burette'
      ? '滴定管的刻度 <b>0 在最上面</b>，往下数字变大：读数越大，说明放出的液体越多。装液前先关旋塞，把标准液灌到 0 刻度；滴定时先快放，接近终点再改成<b>逐滴 / 半滴</b>，锥形瓶里的酚酞出现<b>浅红色且半分钟不褪色</b>就是终点，立即关闭旋塞读数。'
      : v.kind === 'fsep'
      ? '分液漏斗用来<b>萃取和分液</b>：先倒入碘水，再加<b>四氯化碳</b>（密度比水大，在下层）；塞紧上口塞后「🌀 振荡萃取」，碘被四氯化碳"抢"过去，水层褪色、下层变紫红；「⏳ 静置分层」后旋开旋塞从<b>下口</b>放出下层，上层从<b>上口</b>倒出。'
      : '把<b>酒精灯</b>拖到容器正下方即可加热，沸腾时会持续产生气泡。'}</div>`;
  INSP_BIND(box, v);
}

export { renderInspector };
