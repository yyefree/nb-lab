/* chem/inspbind.js — 化学属性卡的交互绑定（v5.120 从 chem/view.js 拆出）
   ph 试纸、带火星木条、焰色、加热、过滤、蒸发、滴定、电解、原电池等按钮动作都在这里，
   末尾把自己注册给 inspector.js。 */
import { C, addReagent, balanceReading, buretteDrop, buretteFill, doFilter, drawLower, drip, dropAll, flaskEye, flaskFill, flaskShake, has, igniteAir, phOf, phPaper, pipDeliver, pipFill, pourUpper, react, settleLayers, shakeExtract, stir, suck } from './engine.js';
import { RIG, VESSELS, nameOf } from './geom.js';
import { SP } from '../domain/chemdata.js';
import { $, clamp, num, toast } from '../core/util.js';
import { refreshPickUI } from './library.js';
import { cylRead } from './svgvessel.js';
import { nearestVessel, portOf } from './svgtools.js';
import { renderInspector, setInspBinder } from './inspector.js';
import { lampPlace, logIt, renderChem, setStatus } from './view.js';
import { electrolyze, electrolyzeStop, galvanicStop, galvanize, waterEly, waterElyStop, waterGasTest } from '../chem/electro.js';


function bindInsp(box, v) {
  box.querySelectorAll('button').forEach(b => {
    b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'close') { C.sel = null; renderChem(); renderInspector(); }
      if (act === 'ph') {
        const r = phPaper(v);
        if (!r) { toast('容器里还没有可以测的溶液'); return; }
        v.phTest = r;
        const judge = r.kind === 'acid' ? '酸性' : r.kind === 'base' ? '碱性' : '中性';
        logIt('color', `用 pH 试纸测<b>${VESSELS[v.kind].name}</b>里的溶液，试纸显<b>${r.name}</b>，pH ≈ <b>${r.ph}</b>，溶液显<b>${judge}</b>`, r.why);
        toast(`pH ≈ ${r.ph}（${r.name}），${judge}`);
        renderChem(); renderInspector();
      }
      if (act === 'smstick') {
        const g = v.gasType || 'o2';
        v.smTest = g;
        const gn = SP[g] ? SP[g].n : g.toUpperCase();
        if (g === 'o2') {
          v.glowT = 6;
          logIt('gas', `把带火星的木条伸入<b>${VESSELS[v.kind].name}</b>，木条<b>复燃</b>，说明收集到的气体是<b>氧气</b>`, 'O₂ 支持燃烧：带火星木条复燃');
          toast('木条复燃 —— 这是氧气');
        } else {
          v.glowT = 0;
          logIt('', `把带火星的木条伸入<b>${VESSELS[v.kind].name}</b>，木条<b>熄灭</b>，说明不是氧气（是${gn}）`, `${gn} 不支持燃烧`);
          toast('木条熄灭 —— 不是氧气');
        }
        renderChem(); renderInspector();
      }
      if (act === 'lamp') {
        if (v.heating) { logIt('hot', `<b>${VESSELS[v.kind].name}</b>还在酒精灯上加热`); toast('已经在加热了，把酒精灯拖走就会停止'); return; }
        lampPlace(v.id);
        renderChem(); renderInspector();
      }
      if (act === 'igniteAir') {
        igniteAir(v);
        renderChem(); renderInspector();
      }
      if (act === 'weigh') {
        const r = balanceReading(v);
        v.read = r;
        v.weighNo = (v.weighNo || 0) + 1;
        if (!v.reads) v.reads = [];
        v.reads.push(r);
        logIt('', `天平示数：<b>${num(r, 1)} g</b>（第 ${v.weighNo} 次称量，含所有器皿与药品）`, '');
        toast(`天平示数 ${num(r, 1)} g`);
        renderChem(); renderInspector();
      }
      if (act === 'topple') {
        /* 排水法：把集气瓶灌满水倒扣进水槽（瓶口朝下） */
        const GG = VESSELS[v.kind];
        const tr = C.items.filter(x => x.kind === 'trough').sort((a, b) =>
          Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0];
        if (!tr) { toast('先取一个水槽放到台面上'); return; }
        if (tr.vol < 30) { toast('水槽里水太少，先给水槽注满水'); return; }
        v.inverted = true;
        v.vol = GG.cap; v.solutes = {}; v.solids = {}; v.precip = {}; v.gas = false; v.gasType = null;
        v.fullLogged = false; v.gasLogged = false;
        v.x = clamp(tr.x + (168 - GG.w) / 2, tr.x + 6, tr.x + 150 - GG.w);
        v.y = tr.y - 10;
        logIt('', `把<b>集气瓶</b>灌满水后<b>倒扣</b>进水槽里，瓶口朝下准备收集气体`);
        renderChem(); renderInspector();
      }
      if (act === 'untopple') {
        v.inverted = false;
        v.vol = 0; v.solutes = {}; v.precip = {};
        const had = v.gasType;
        logIt('gas', `把<b>集气瓶</b>从水槽里取出正放，瓶内收集到的气体是<b>${had && SP[had] ? SP[had].n : '空气'}</b>`);
        renderChem(); renderInspector();
      }
      if (act === 'fillwater') {
        const GG = VESSELS[v.kind];
        v.vol = GG.cap;
        v.solutes = { h2o: GG.cap };
        logIt('', '向<b>水槽</b>中注满水');
        renderChem(); renderInspector();
      }
      if (act === 'cover') {
        v.covered = !v.covered;
        logIt(v.covered ? 'gas' : '', v.covered
          ? '用<b>玻璃片</b>盖住集气瓶口，防止收集到的气体逸散'
          : '把<b>玻璃片</b>从集气瓶口移开');
        renderChem(); renderInspector();
      }
      if (act === 'eye') {
        const e = b.dataset.eye || 'level';
        v.eye = e;
        const rd = cylRead(v);
        logIt('', e === 'level'
          ? `视线与量筒内<b>凹液面最低处</b>保持水平，读到 <b>${rd.read} mL</b>（这是正确读数）`
          : (e === 'up'
            ? `眼睛在液面<b>下方仰视</b>刻度线，读到的体积<b>偏小</b>（偏小约 ${Math.abs(rd.err)} mL），实际液体比读数多`
            : `眼睛在液面<b>上方俯视</b>刻度线，读到的体积<b>偏大</b>（偏大约 ${rd.err} mL），实际液体比读数少`));
        toast(e === 'level' ? '平视：读数 ' + rd.read + ' mL' : (e === 'up' ? '仰视：读数偏小' : '俯视：读数偏大'));
        renderChem(); renderInspector();
      }
      if (act === 'paper') {
        v.paper = !v.paper;
        if (!v.paper) { v.residue = {}; }
        logIt('', v.paper
          ? '把圆形滤纸对折两次成扇形，放入<b>漏斗</b>并用蒸馏水润湿，使它紧贴漏斗内壁（不留气泡）'
          : '把<b>滤纸</b>从漏斗上取下来');
        renderChem(); renderInspector();
      }
      if (act === 'filter') {
        const r = doFilter(v);
        if (r.err === 'no_paper') { toast('先在漏斗里垫一张滤纸'); return; }
        if (r.err === 'no_dst') { toast('漏斗下面要放一个承接滤液的容器（烧杯/锥形瓶）'); return; }
        if (r.err === 'no_src') { toast('没有找到可以过滤的浑浊液体（先做一个有沉淀的容器）'); return; }
        if (r.err === 'dst_full') { toast('下面的容器快满了，换个容器'); return; }
        const stirred = C.items.some(x => x.kind === 'rod' && x.host === v.id);
        logIt('', `把<b>${VESSELS[r.src.kind].name}</b>里的浑浊液${stirred ? '用<b>玻璃棒</b>引流，' : ''}沿漏斗内壁慢慢倒入<b>漏斗</b>，滤纸上留下<b>${r.residue.join('、')}</b>，${num(r.move, 0)} mL 清澈的滤液顺着漏斗颈流进<b>${VESSELS[r.dst.kind].name}</b>`,
          '过滤：分离不溶性固体和液体');
        if (!stirred) logIt('hot', '倒液体时没有用<b>玻璃棒引流</b>，液体容易溅出、冲破滤纸——过滤时应当用玻璃棒引流');
        toast('过滤完成，滤液已流进下方容器');
        C.sel = v.id;
        renderChem(); renderInspector();
      }
      if (act === 'pour') { C.pour = v.id; C.pick = null; refreshPickUI(); setStatus('请点击要倒入的目标容器（Esc 取消）'); }
      if (act === 'rotate') { v.rot = ((v.rot || 0) + 15) % 360; renderChem(); }
      if (act === 'conc') {
        const c = parseFloat(b.dataset.c) || 1;
        v.conc = c;
        logIt('', `调节<b>${VESSELS[v.kind].name}</b>中溶液浓度为 ${c.toFixed(1)} mol/L`);
        renderChem(); renderInspector();
        toast('溶液浓度已调节为 ' + c.toFixed(1) + ' mol/L');
      }
      if (act === 'dilute') {
        const G = VESSELS[v.kind];
        if (v.vol >= G.cap - 0.5) { toast('容器已满，无法加水'); return; }
        const old = Math.max(0.5, v.vol);
        v.vol = Math.min(G.cap, v.vol + 10);
        v.conc = Math.max(0.05, (v.conc || 1) * old / v.vol);   /* 加水稀释：浓度按体积比下降 */
        v.phTest = null;                                        /* 稀释后要重新测 pH */
        logIt('', `向<b>${G.name}</b>中加入蒸馏水稀释，浓度变为 ${v.conc.toFixed(2)} mol/L`);
        react(v); renderInspector();
      }
      if (act === 'empty') {
        v.vol = 0; v.solutes = {}; v.solids = {}; v.precip = {}; v.boiling = false; v.gas = false; v.fired = {};
        logIt('', `<b>${v.kind === 'lamp' ? '酒精灯' : VESSELS[v.kind].name}</b>被倒空、洗净`);
        renderChem(); renderInspector();
      }
      if (act === 'linkA' || act === 'linkB') {
        C.linkEnd = act === 'linkA' ? 'a' : 'b';
        C.linkHose = v.id;
        setStatus('请点击要连接这一端的<b>容器</b>（Esc 取消）');
        toast('点击一个容器，把导管这一端接上去');
      }
      if (act === 'unlink') {
        v.a = null; v.b = null; v.flow = 0;
        logIt('', '<b>导管</b>两端已断开');
        renderChem(); renderInspector();
      }
      if (act === 'unstop') { v.host = null; renderChem(); renderInspector(); }
      if (act === 'autostop') {
        let best = null, bd = 1e9;
        C.items.forEach(o => {
          if (!VESSELS[o.kind]) return;
          const p = portOf(o);
          const d = Math.hypot(p.x - (v.x + RIG.stopper.w / 2), p.y - (v.y + 6));
          if (d < bd) { bd = d; best = o; }
        });
        if (!best) { toast('台面上还没有可以塞的容器'); return; }
        v.host = best.id;
        logIt('', `把<b>橡皮塞</b>塞在<b>${nameOf(best.kind)}</b>口上`);
        renderChem(); renderInspector();
      }
      if (act === 'insert') {
        let best = null, bd = 1e9;
        C.items.forEach(o => {
          if (!VESSELS[o.kind]) return;
          const d = Math.hypot(o.x + VESSELS[o.kind].w / 2 - (v.x + RIG.rod.w / 2), o.y + VESSELS[o.kind].baseY / 2 - (v.y + RIG.rod.baseY / 2));
          if (d < bd) { bd = d; best = o; }
        });
        if (!best) { toast('台面上还没有可以搅拌的容器'); return; }
        v.host = best.id;
        logIt('', `把<b>玻璃棒</b>插进<b>${nameOf(best.kind)}</b>里`);
        renderChem(); renderInspector();
      }
      if (act === 'lift') {
        v.host = null; v.stirT = 0;
        logIt('', '把<b>玻璃棒</b>从容器里取出来');
        renderChem(); renderInspector();
      }
      if (act === 'stir') {
        const host = v.host ? C.items.find(x => x.id === v.host) : null;
        if (!host) { toast('先把玻璃棒插进容器里'); return; }
        const r = stir(host, v);
        const nm = VESSELS[host.kind].name;
        if (r && r.dissolved.length) {
          logIt('', `用<b>玻璃棒</b>不断搅拌<b>${nm}</b>里的液体，<b>${r.dissolved.join('、')}</b>很快溶解，固体消失`);
        } else if (host.vol > 0.5) {
          logIt('', `用<b>玻璃棒</b>搅拌<b>${nm}</b>里的液体，受热与浓度更均匀${host.heating ? '，能防止局部过热暴沸' : ''}`);
        } else {
          logIt('', `用<b>玻璃棒</b>在空容器里搅了搅，什么也没发生（先在容器里加液体和药品）`);
        }
        renderChem(); if (C.sel !== null) renderInspector();
      }
      if (act === 'suck') {
        const src = nearestVessel(v, o => (o.vol || 0) >= 0.1);
        if (!src) { toast('附近没有盛着液体的容器，把滴管拖到它旁边再吸取'); return; }
        const r = suck(v, src);
        if (r && r.err) { toast(r.err === 'no_liq' ? '容器里液体太少，吸不上来' : '吸不了，换个容器试试'); return; }
        renderChem(); renderInspector();
      }
      if (act === 'drip') {
        const dst = nearestVessel(v, o => (o.vol || 0) < VESSELS[o.kind].cap - 0.01);
        if (!dst) { toast('附近没有可以接液体的容器'); return; }
        const n = +(b.dataset.n || 1);
        const r = drip(v, dst, n);
        if (r && r.err) {
          toast(r.err === 'empty' ? '滴管里没有液体，先吸取' : r.err === 'dst_full' ? '目标容器已经装满了' : '滴不进去');
          return;
        }
        if (r) toast(`滴入 ${r.drops} 滴 · ${nameOf(dst.kind)}里现有 ${num(r.dstVol, 2)} mL`);
        renderChem(); renderInspector();
      }
      if (act === 'dripAll') {
        const dst = nearestVessel(v, o => (o.vol || 0) < VESSELS[o.kind].cap - 0.01);
        if (!dst) { toast('附近没有可以接液体的容器'); return; }
        const r = dropAll(v, dst);
        if (r && r.err) { toast('滴管里没有液体，先吸取'); return; }
        if (r) toast(`全部滴入 ${r.drops} 滴 · ${nameOf(dst.kind)}里现有 ${num(r.dstVol, 2)} mL`);
        renderChem(); renderInspector();
      }
      if (act === 'grip') {
        const isClamp = v.kind === 'clamp';
        const host = nearestVessel(v, o => isClamp ? o.kind === 'tube' : (o.kind === 'dish' || o.kind === 'spoon'));
        if (!host) { toast(isClamp ? '附近没有试管，把试管夹拖到试管旁' : '附近没有蒸发皿或燃烧匙'); return; }
        if (host.clampId) { toast('这件容器已经被夹住了'); return; }
        v.hold = host.id; host.clampId = v.id;
        if (isClamp) logIt('', `用<b>试管夹</b>夹住<b>试管</b>的<b>中上部</b>（距管口约 1/3 处），手握住木柄，手指不要接触金属夹口`);
        else logIt('hot', `用<b>坩埚钳</b>夹住灼热的<b>${nameOf(host.kind)}</b>，夹稳后再移动`);
        renderChem(); renderInspector();
      }
      if (act === 'ungrip') {
        const host = v.hold ? C.items.find(x => x.id === v.hold) : null;
        if (host) host.clampId = null;
        v.hold = null;
        logIt('', `松开<b>${v.kind === 'clamp' ? '试管夹' : '坩埚钳'}</b>`);
        renderChem(); renderInspector();
      }
      if (act === 'therm') {
        const pos = b.dataset.pos === 'vapor' ? 'vapor' : 'liquid';
        const host = nearestVessel(v, null, 320);
        if (!host) { toast('附近没有可以插温度计的容器'); return; }
        const HG = VESSELS[host.kind];
        const tgt = pos === 'vapor' ? (host.kind === 'distflask' ? 34 : 22) : HG.baseY * 0.45;
        v.host = host.id; v.pos = pos;
        v.x = clamp(host.x + HG.w / 2 - 8, 4, 640);
        v.y = clamp(host.y + tgt - 140, 4, 464 - RIG.thermo.h);
        if (pos === 'vapor') {
          logIt('', host.kind === 'distflask'
            ? '把<b>温度计</b>的水银球放到<b>支管口</b>位置：蒸馏时它测的是<b>蒸气</b>温度，读数稳定在酒精的沸点 78 ℃ 左右'
            : `把<b>温度计</b>的水银球悬在<b>${nameOf(host.kind)}</b>液面上方，测的是液面上方的蒸气（气体）温度`);
        } else {
          logIt('', `把<b>温度计</b>的水银球浸没在<b>${nameOf(host.kind)}</b>里的液体中，测的是<b>液体</b>温度`);
        }
        renderChem(); renderInspector();
      }
      if (act === 'thermOut') {
        v.host = null;
        logIt('', '把<b>温度计</b>从容器里取出来');
        renderChem(); renderInspector();
      }
      if (act === 'gauzeOn') {
        const host = nearestVessel(v, o => o.kind === 'distflask' || o.kind === 'flask' || o.kind === 'beaker' || o.kind === 'dish', 320);
        if (!host) { toast('附近没有需要垫石棉网的容器'); return; }
        const HG = VESSELS[host.kind];
        v.under = host.id;
        v.x = clamp(host.x + HG.w / 2 - 52, 4, 636);
        v.y = clamp(host.y + HG.baseY + 2, 4, 464 - RIG.gauze.h);
        logIt('', `把<b>石棉网</b>垫在<b>${nameOf(host.kind)}</b>和火焰之间：火焰集中在一点的热量被<b>摊开</b>，容器受热更均匀`);
        renderChem(); renderInspector();
      }
      if (act === 'gauzeOff') {
        v.under = null;
        logIt('', '把<b>石棉网</b>从容器下面抽走');
        renderChem(); renderInspector();
      }
      if (act === 'condA') {
        const src = C.items.filter(x => x.kind === 'distflask')
          .sort((p, q) => Math.hypot(p.x - v.x, p.y - v.y) - Math.hypot(q.x - v.x, q.y - v.y))[0];
        if (!src) { toast('台面上还没有蒸馏烧瓶'); return; }
        v.a = src.id;
        logIt('', '把<b>冷凝管</b>的左端接到<b>蒸馏烧瓶</b>的支管上，蒸气沿内管流进冷凝管');
        renderChem(); renderInspector();
      }
      if (act === 'condB') {
        const dst = C.items.filter(x => VESSELS[x.kind] && x.kind !== 'distflask' && x.id !== v.a)
          .sort((p, q) => Math.hypot(p.x - v.x, p.y - v.y) - Math.hypot(q.x - v.x, q.y - v.y))[0];
        if (!dst) { toast('台面上没有可以接馏出液的容器'); return; }
        v.b = dst.id; v.recv = 0;
        logIt('', `冷凝管的下端接到<b>${nameOf(dst.kind)}</b>，馏出液会滴进里面`);
        renderChem(); renderInspector();
      }
      if (act === 'condClear') {
        v.a = null; v.b = null; v.recv = 0;
        logIt('', '<b>冷凝管</b>两端已断开');
        renderChem(); renderInspector();
      }
      if (act === 'bfill') {
        const id = b.dataset.id || 'naoh';
        const r = buretteFill(v, id);
        if (r.err === 'cock_open') { toast('装液前先关闭旋塞，否则液体全漏下去'); logIt('warn', '⚠ 装标准液前要把<b>旋塞关闭</b>，否则溶液会直接从下端流走'); return; }
        if (r.err === 'bad_agent') { toast('这种药品不能装进滴定管'); return; }
        logIt('', `关闭旋塞，把<b>${SP[id].n}</b>灌进<b>滴定管</b>到 <b>0 刻度</b>；先放出少量液体润洗 2～3 次，再正式装液，尖嘴处不能留气泡`,
          '滴定管刻度 0 在上方，读数从上往下增大');
        toast('滴定管已装到 0 刻度，读数 0.00 mL');
        renderChem(); renderInspector();
      }
      if (act === 'cock') {
        v.cocked = !v.cocked;
        logIt('', v.cocked ? '打开<b>滴定管</b>的旋塞，开始放液' : '关闭<b>滴定管</b>旋塞，停止放液');
        renderChem(); renderInspector();
      }
      if (act === 'tit') {
        const ml = parseFloat(b.dataset.ml || '0');
        const n = parseFloat(b.dataset.n || '0');
        const isDrops = !ml;
        const dst = C.items.filter(x => VESSELS[x.kind] && x.id !== v.id && x.y > v.y + 20
          && Math.abs(x.x + VESSELS[x.kind].w / 2 - (v.x + 15)) < 90)
          .sort((a, b2) => a.y - b2.y)[0]
          || nearestVessel(v, o => o.kind !== 'burette', 320);
        const r = buretteDrop(v, dst, isDrops ? n : ml, isDrops);
        if (r.err === 'cock_closed') { toast('先打开旋塞'); return; }
        if (r.err === 'empty') { toast('滴定管里没有液体，先装标准液'); return; }
        if (r.err === 'no_dst') { toast('滴定管下面要放一个锥形瓶盛待测液'); return; }
        if (r.err === 'dst_full') { toast('下面的容器装不下了'); return; }
        const nm = VESSELS[dst.kind].name;
        const ph = phOf(dst);
        const pink = has(dst, 'phenol') && ph && ph.kind === 'base';
        if (isDrops && n <= 0.5) logIt('', `用滴定管滴入<b>半滴</b>（约 0.02 mL）：把管尖靠在瓶壁上，再用洗瓶冲下去`);
        else logIt('', `滴定管放出 ${num(r.added, 2)} mL，读数为 <b>${r.read.toFixed(2)} mL</b>，液滴落入<b>${nm}</b>`,
          ph && ph.kind === 'acid' ? '溶液仍显酸性，酚酞无色' : (pink ? '溶液显碱性，酚酞变红——到达滴定终点' : ''));
        if (pink && !v.endLogged) {
          v.endLogged = true;
          logIt('color', `<b>${nm}</b>里的无色酚酞<b>变成浅红色</b>，且半分钟内不褪色：到达<b>滴定终点</b>，立即关闭旋塞并读数 V = ${r.read.toFixed(2)} mL`,
            'c(待测) = c(标准) × V(标准) / V(待测)');
          toast('到达终点！记录读数 ' + r.read.toFixed(2) + ' mL');
        } else {
          toast(`已放出 ${num(r.added, 2)} mL，读数 ${r.read.toFixed(2)} mL`);
        }
        renderChem(); renderInspector();
      }
      if (act === 'cfApprox' || act === 'cfDrip' || act === 'cfExact') {
        const mode = act === 'cfApprox' ? 'approx' : act === 'cfDrip' ? 'drip' : 'exact';
        const r = flaskFill(v, mode);
        if (r.err === 'near') { toast('已经接近刻度线了，改用胶头滴管逐滴加'); return; }
        if (r.err === 'over') { toast('液面已经超过刻度线，只能重新配制'); return; }
        if (mode === 'drip') logIt('', `用<b>胶头滴管</b>向<b>容量瓶</b>中逐滴加蒸馏水，液面 ${num(r.vol, 2)} mL`);
        else if (mode === 'exact') logIt('', `加到<b>刻度线</b>：凹液面最低处与瓶颈上的刻度线相切（${num(r.vol, 2)} mL）`);
        else logIt('', `沿玻璃棒向<b>容量瓶</b>中加水到<b>接近刻度线</b>（${num(r.vol, 2)} mL），不要一次加满`);
        if (r.over) logIt('warn', '⚠ 液面已<b>高于刻度线</b>：水加多了，溶液体积偏大，浓度<b>偏低</b>，只能倒掉重配');
        renderChem(); renderInspector();
      }
      if (act === 'cfEye') {
        const eye = b.dataset.eye;
        const r = flaskEye(v, eye);
        logIt(eye === 'up' ? 'warn' : 'warn', eye === 'up'
          ? `定容时<b>仰视</b>刻度线：眼看液面"正好"，实际液面已<b>高于</b>刻度（${r.vol} mL），浓度偏低`
          : `定容时<b>俯视</b>刻度线：眼看液面"正好"，实际液面还<b>没到</b>刻度（${r.vol} mL），浓度偏高`);
        renderChem(); renderInspector();
      }
      if (act === 'cfShake') {
        const r = flaskShake(v);
        if (r.err === 'not_full') { toast('先定容到刻度线，再摇匀'); return; }
        logIt('', `盖好瓶塞，用食指顶住塞子、另一手托住瓶底，<b>倒转摇匀</b>：溶液浓度 ${num(r.c, 4)} mol/L`);
        renderChem(); renderInspector();
      }
      if (act === 'pipRinse') {
        v.rinsed = true;
        logIt('', `用<b>待测液</b>把<b>移液管</b>润洗 2～3 次（既不润洗会稀释、用蒸馏水润洗又会稀释，都不行）`);
        renderInspector();
      }
      if (act === 'pipFill') {
        const src = nearestVessel(v, o => o.kind !== 'cflask' && (o.vol || 0) >= 26, 360);
        const r = pipFill(v, src, 25);
        if (r.err === 'src_short') { toast('待测液不够 25 mL'); return; }
        if (r.err === 'no_src') { toast('旁边要先放一杯待测液'); return; }
        logIt('', `用洗耳球把待测液吸进<b>移液管</b>，液面升到刻度线以上，再缓缓放出到<b>凹液面最低处与刻度线相切</b>：准确移取 25.00 mL`);
        renderChem(); renderInspector();
      }
      if (act === 'pipOut') {
        const dst = nearestVessel(v, o => o.kind === 'cflask', 360);
        const r = pipDeliver(v, dst);
        if (r.err === 'empty') { toast('移液管里没有液体'); return; }
        if (r.err === 'dst_full') { toast('容量瓶装不下了'); return; }
        logIt('', `移液管<b>垂直悬空</b>伸入容量瓶口，让液体自然流下（管尖残留液<b>不能吹</b>）：${num(r.moved, 2)} mL 全部转入，容量瓶里现为 ${num(r.vol, 2)} mL`);
        renderChem(); renderInspector();
      }
      if (act === 'pipDrop') {
        v.pip = null;
        logIt('', '把<b>移液管</b>里剩下的液体排空');
        renderChem(); renderInspector();
      }
      if (act === 'ely') {
        const r = electrolyze(v, +b.dataset.sec || 10);
        if (r.err === 'need_electrode') { toast('要插入两支石墨电极（分别接电源正负极）'); return; }
        if (r.err === 'no_power') { toast('先从器材库取一个直流电源'); return; }
        if (r.err === 'no_liq') { toast('容器里要有氯化铜溶液'); return; }
        if (r.err === 'spent') { toast('CuCl₂ 已经电解完了，溶液几乎无色'); return; }
        if (r.done) logIt('hot', 'CuCl₂ 全部电解完：<b>蓝色完全褪去</b>，阴极上积了一层红色的铜', 'CuCl₂ —通电→ Cu + Cl₂↑');
        renderChem(); renderInspector();
      }
      if (act === 'elyStop') {
        electrolyzeStop(v);
        logIt('', '断开电源：两极不再冒气泡，析出的铜留在电极上');
        renderChem(); renderInspector();
      }
      if (act === 'wely') {
        const r = waterEly(v, +b.dataset.sec || 10);
        if (r.err === 'need_electrode') { toast('U 形管两腿各要插一支石墨电极'); return; }
        if (r.err === 'no_power') { toast('先从器材库取一个直流电源'); return; }
        if (r.err === 'no_liq') { toast('先往电解器里加水'); return; }
        if (r.err === 'no_water') { toast('电解器里要装蒸馏水'); return; }
        if (r.err === 'full') { toast('两腿气体已收满：先开旋塞放出或检验气体'); return; }
        if (r.full) logIt('hot', '两腿气体都收满了：<b>阴极 H₂ 40 份、阳极 O₂ 20 份</b>，气柱高度正好 2 : 1', 'V(H₂) : V(O₂) = 2 : 1');
        renderChem(); renderInspector();
      }
      if (act === 'welyStop') {
        waterElyStop(v);
        logIt('', '断开电源：两腿不再冒气泡，已收集的 H₂、O₂ 留在尖嘴下方');
        renderChem(); renderInspector();
      }
      if (act === 'wtest') {
        const r = waterGasTest(v, b.dataset.gas === 'o2' ? 'o2' : 'h2');
        if (r.err === 'no_gas') { toast('先通电一段时间收集气体'); return; }
        if (r.err === 'low') { toast(b.dataset.gas === 'o2' ? '氧气还太少，再通电一会儿' : '氢气还太少，再通电一会儿'); return; }
        renderChem(); renderInspector();
      }
      if (act === 'gv') {
        const r = galvanize(+b.dataset.sec || 10);
        if (r.err === 'no_zn') { toast('要有锌片插在硫酸锌溶液里（负极）'); return; }
        if (r.err === 'no_cu') { toast('要有铜片插在硫酸铜溶液里（正极）'); return; }
        if (r.err === 'no_zn_liq') { toast('锌片要插进硫酸锌溶液里'); return; }
        if (r.err === 'no_cu_liq') { toast('铜片要插进硫酸铜溶液里'); return; }
        if (r.err === 'need_two_cells') { toast('要搭两个半电池：Zn｜ZnSO₄ 和 Cu｜CuSO₄'); return; }
        if (r.err === 'no_bridge') { toast('两个烧杯之间要架一支盐桥（两头都插进溶液）'); return; }
        if (r.err === 'spent') { toast('CuSO₄ 已经消耗完，原电池不能再放电了'); return; }
        if (r.done) logIt('hot', 'CuSO₄ 全部消耗完：<b>蓝色褪去</b>，铜片表面覆满红色铜，原电池放电结束', 'Zn + Cu²⁺ → Zn²⁺ + Cu');
        renderChem(); renderInspector();
      }
      if (act === 'gvStop') {
        galvanicStop();
        logIt('', '断开外电路：电流表指针回到 0，盐桥里不再有离子迁移，两片金属留在溶液里');
        renderChem(); renderInspector();
      }
      if (act === 'qadd') { addReagent(v, b.dataset.id); renderChem(); renderInspector(); }
      if (act === 'fstop') {
        v.stoppered = !v.stoppered;
        logIt('', v.stoppered
          ? '把<b>上口塞</b>塞紧：振荡萃取前一定要检查上口塞是否严密，否则一倒转液体会漏出来'
          : '把<b>分液漏斗</b>的上口塞取下');
        renderChem(); renderInspector();
      }
      if (act === 'shake') {
        const r = shakeExtract(v);
        if (r.err === 'need_two') { toast('分液漏斗里要同时有碘水和不溶于水的萃取剂'); return; }
        if (r.err === 'no_stopper') { toast('振荡前先把上口塞塞紧'); logIt('warn', '⚠ 振荡萃取前要把<b>上口塞</b>塞紧，否则一倒转液体就会从口里漏出来'); return; }
        if (r.err === 'need_pair') { toast('要加四氯化碳（或苯）作萃取剂'); return; }
        if (r.err === 'no_iodine') { toast('水层里已经没有可萃取的碘了'); return; }
        v.shakenT = 6;
        logIt('color', `塞紧上口塞，把分液漏斗<b>倒转、用力振荡</b>再打开旋塞<b>放气</b>：碘在<b>${SP[r.agent].n}</b>里的溶解度远大于在水里，${r.moved} g 碘被"抢"到有机层——<b>水层褪色</b>，${r.upper ? '上层' : '下层'}的<b>${SP[r.agent].n}</b>层显<b>紫红色</b>`,
          '萃取：溶质在两种互不相溶的溶剂里溶解度不同，就从一种溶剂转到另一种溶剂里');
        toast('振荡完成：碘转移到四氯化碳层，水层褪色');
        const tick = setInterval(() => {
          v.shakenT -= 1; renderChem();
          if (v.shakenT <= 0) clearInterval(tick);
        }, 200);
        renderChem(); renderInspector();
      }
      if (act === 'settle') {
        const r = settleLayers(v);
        if (r.err) { toast('只有一层液体，不需要分层'); return; }
        logIt('', '把分液漏斗放在<b>铁架台</b>上<b>静置</b>片刻，两层液体慢慢分开：密度大的在<b>下层</b>、密度小的在<b>上层</b>，两层之间出现清晰的界面');
        toast('已静置分层');
        renderChem(); renderInspector();
      }
      if (act === 'lower') {
        const dst = nearestVessel(v, o => o.kind !== 'fsep' && (o.vol || 0) < VESSELS[o.kind].cap - 0.5, 340);
        const r = drawLower(v, dst);
        if (r.err === 'not_settled') { toast('先点「⏳ 静置分层」，两层分开后再放液'); return; }
        if (r.err === 'need_two') { toast('只有一层液体，没有下层可放'); return; }
        if (r.err === 'no_dst') { toast('下面要放一个承接液体的容器'); return; }
        if (r.err === 'dst_full') { toast('承接的容器太满了，换一个'); return; }
        v.cockOpen = true;
        logIt('', `打开下端<b>旋塞</b>，把<b>下层</b>的<b>${SP[r.id] ? SP[r.id].n : r.id}</b> ${num(r.moved, 1)} mL 放进<b>${nameOf(dst.kind)}</b>；放完立即关闭旋塞`,
          '分液：下层液体从下口放出，上层液体从上口倒出');
        setTimeout(() => { v.cockOpen = false; renderChem(); }, 900);
        toast(`放出 ${num(r.moved, 1)} mL 下层液体`);
        renderChem(); renderInspector();
      }
      if (act === 'upper') {
        const dst = nearestVessel(v, o => o.kind !== 'fsep' && (o.vol || 0) < VESSELS[o.kind].cap - 0.5, 340);
        const r = pourUpper(v, dst);
        if (r.err === 'not_settled') { toast('先点「⏳ 静置分层」'); return; }
        if (r.err === 'need_two') { toast('只有一层液体，没有上层可倒'); return; }
        if (r.err === 'no_dst') { toast('旁边要放一个承接液体的容器'); return; }
        if (r.err === 'dst_full') { toast('承接的容器太满了，换一个'); return; }
        logIt('', `把剩下的<b>上层</b>液体（${SP[r.id] ? SP[r.id].n : r.id} ${num(r.moved, 1)} mL）从<b>上口</b>倒进<b>${nameOf(dst.kind)}</b>——上层液体必须从上口倒出，否则会混上下层的液体`,
          '分液时先放下层，再从上口倒出上层');
        toast(`倒出 ${num(r.moved, 1)} mL 上层液体`);
        renderChem(); renderInspector();
      }
      if (act === 'remove') {
        C.items = C.items.filter(x => x.id !== v.id);
        C.items.forEach(o => { if (o.kind === 'hose') { if (o.a === v.id) o.a = null; if (o.b === v.id) o.b = null; } if (o.host === v.id) o.host = null; if (o.hold === v.id) o.hold = null; if (o.clampId === v.id) o.clampId = null; if (o.under === v.id) o.under = null; });
        C.sel = null; renderChem(); renderInspector();
      }
    });
  });
}

setInspBinder(bindInsp);

export { bindInsp };
