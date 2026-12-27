/* chem/heat.js — 酒精灯加热循环与气体传导节拍 */
import { C, gasDeliver, has, react } from './engine.js';
import { suAt } from '../domain/solub.js';
import { SP } from '../domain/chemdata.js';
import { VESSELS } from './geom.js';
import { logIt, renderChem, renderChemChart, renderInspector } from './view.js';
import { $, CLOCK, num } from '../core/util.js';

/* ===================== 化学：加热循环 ===================== */
function lampUnder(v) {
  const lamps = C.items.filter(x => x.kind === 'lamp');
  return lamps.some(l => {
    const G = VESSELS[v.kind];
    const fx = l.x + 33, fy = l.y + 22;
    const tol = v.kind === 'dish' ? 46 : 30;   /* 蒸发皿架在灯上方，容差放宽 */
    return fx > v.x + 4 && fx < v.x + G.w - 4 && fy > v.y + G.baseY - tol && fy < v.y + G.baseY + tol;
  });
}

/* 容器下面有没有垫石棉网（网心落在容器底部附近就算垫上了） */
function gauzeUnder(v) {
  const G = VESSELS[v.kind];
  return C.items.some(g => {
    if (g.kind !== 'gauze') return false;
    const gx = g.x + 52, gy = g.y + 7;
    return gx > v.x + 2 && gx < v.x + G.w - 2 && gy > v.y + G.baseY - 34 && gy < v.y + G.baseY + 44;
  });
}

let heatLoopOn = false;
let heatRaf = 0, heatPrev = 0;
const HEAT_STEP_MS = 900;   /* 一节拍 900ms：仿真步长按节拍算，不按墙钟时间 */

/* 用 requestAnimationFrame 驱动 + 900ms 节流：页面切到后台/息屏时浏览器自动停帧，
   加热与反应自然暂停，平板上不再空转耗电（原来 setInterval 在后台仍会跑） */
function startHeatLoop() {
if (heatLoopOn) return;   /* 幂等：重复调用不会叠出第二条加热循环 */
heatLoopOn = true;
const tick = (now) => {
  heatRaf = requestAnimationFrame(tick);
  if (!heatPrev) { heatPrev = now; return; }
  if (now - heatPrev < HEAT_STEP_MS) return;
  heatPrev = now;
  try { heatStep(); } catch (e) { /* 单帧异常不打断加热节拍 */ }
};
heatRaf = requestAnimationFrame(tick);
}

function heatStep() {
  if (CLOCK.paused) return;
  let need = false, hotV = null;
  C.items.forEach(v => {
    if (!VESSELS[v.kind]) return;   /* 酒精灯 / 铁架台 / 导管 / 橡皮塞不参与加热 */
    /* 带火星木条伸进去后的复燃光，几拍后自己灭 */
    if (v.glowT > 0) { v.glowT -= 1; need = true; }
    if (v.redT > 0) { v.redT -= 1; need = true; }   /* 燃烧匙里的铁丝/铜片只是红热 */

    /* 燃烧的火苗持续几个节拍后自己熄灭（撤掉酒精灯就先只剩余焰） */
    if (v.burning) {
      v.burnT = (v.burnT || 0) - 1;
      if (v.burnT <= 0) { v.burning = false; need = true; logIt('', `<b>${VESSELS[v.kind].name}</b>里的火焰熄灭了`); }
      else need = true;
    }
    const under = lampUnder(v);
    const wasHeat = !!v.heating;
    if (under !== v.heating) { v.heating = under; need = true; if (under) logIt('hot', `<b>${VESSELS[v.kind].name}</b>被酒精灯的外焰加热`); }

    /* 加热规范：试管必须用试管夹夹住中上部；灼热的蒸发皿 / 燃烧匙要用坩埚钳夹取 */
    if (under && !v._norm) {
      v._norm = true;
      const holder = C.items.find(x => (x.kind === 'clamp' || x.kind === 'tongs') && x.hold === v.id);
      if (v.kind === 'tube') {
        if (holder && holder.kind === 'clamp') logIt('hot', '试管夹夹在试管的<b>中上部</b>：先用酒精灯<b>外焰</b>在管底来回<b>预热</b>，再对准有药品的部位集中加热');
        else if (!holder) logIt('warn', '⚠ 加热试管要先用<b>试管夹</b>夹住试管<b>中上部</b>（距管口约 1/3 处），用手拿会被烫伤；管口也不要对着人');
      } else if ((v.kind === 'dish' || v.kind === 'spoon') && !holder) {
        logIt('warn', '⚠ 蒸发皿 / 燃烧匙灼热时不能用手拿，移动或取下要用<b>坩埚钳</b>夹取，取下后放在石棉网上冷却');
      }
      /* 圆底 / 平底玻璃容器不能直接架在火焰上烧：中间要垫石棉网把热量摊开 */
      if ((v.kind === 'distflask' || v.kind === 'flask' || v.kind === 'beaker') && !gauzeUnder(v)) {
        logIt('warn', `⚠ <b>${VESSELS[v.kind].name}</b>不能直接架在火焰上加热：要在火焰和容器中间垫一层<b>石棉网</b>，让受热均匀、防止容器受热不匀炸裂`);
      }
    }
    if (!under) v._norm = false;
    if (v.heating) {
      hotV = hotV || v;
      /* 含酒精的混合液沸点低（约 78 ℃），温度到不了 100 ℃ 就沸腾 */
      const bpT = (v.solutes && (v.solutes.etoh || 0) > 0.3) ? 78.5 : (v.vol > 0.5 ? 100 : 120);
      v.temp = Math.min(bpT, v.temp + 4);
      /* 蒸气温度：沸腾时蒸气就是沸点温度，没沸腾时液面上方比液体略低 */
      v.vaporT = v.boiling || v.temp >= bpT - 1.5 ? bpT : Math.max(22, v.temp - 4);
      if (v.temp >= bpT - 1.5 && v.vol > 0.5 && !v.boiling) {
        v.boiling = true;
        logIt('gas', `<b>${VESSELS[v.kind].name}</b>中的液体沸腾，产生大量气泡`);
      }
      if (v.temp > 60 && has(v, 'h2o2') && !has(v, 'mno2')) {
        v.gas = true; v.gasType = 'o2';
        if (!v.fired.heat) { v.fired.heat = true; logIt('gas', '受热后过氧化氢分解，产生气泡', '2H₂O₂ —Δ→ 2H₂O + O₂↑'); }
      }
      /* 蒸发皿受热：水分不断蒸发，溶液变浓，蒸干后析出晶体 */
      if (v.kind === 'dish' && v.vol > 0.2) {
        if (!v.evapOn) { v.evapOn = true; logIt('hot', '蒸发皿里的水分不断蒸发，溶液越来越浓'); }
        v.vol = Math.max(0, v.vol - 2.4);
        need = true;
        if (v.vol <= 0.2) {
          const out = [];
          Object.keys(v.solutes || {}).forEach(k => {
            const sp = SP[k];
            if (!sp || sp.gas || sp.ind || k === 'h2o' || k === 'chips') return;   /* 水是溶剂、沸石是助剂，都不参与结晶 */
            const m = (v.solutes[k] || 0);
            if (m <= 0.02) return;
            v.solids[k] = (v.solids[k] || 0) + Math.min(6, m * 0.24);
            delete v.solutes[k];
            out.push(sp.n);
          });
          if (out.length) logIt('precip', `水蒸干了，<b>${out.join('、')}</b>以固体形式析出（结晶）`, '蒸发结晶：溶质留在蒸发皿里');
          else logIt('hot', '水蒸干了，蒸发皿里没有留下可结晶的固体');
        }
      }
      /* 加热到位的条件反应（分解 / 燃烧）都在这里按节拍推进 */
      try { react(v); } catch (err) { }
      /* 没有搅拌、局部过热：液体会暴沸向外飞溅 */
      if (v.vol > 0.5 && v.temp > ((v.solutes && (v.solutes.etoh || 0) > 0.3) ? 70 : 88) && !v.bump && !v.antiBump && !(v.stirAt && Date.now() - v.stirAt < 9000)) {
        v.bump = true;
        if (gauzeUnder(v)) logIt('hot', `<b>${VESSELS[v.kind].name}</b>受热还算均匀，但液面下仍有大气泡突然冲出——加几粒<b>沸石</b>（碎瓷片）或滴加时用玻璃棒搅拌，就能让沸腾平稳下来`, '沸石提供气泡核，防止暴沸');
        else logIt('hot', `<b>${VESSELS[v.kind].name}</b>里的液体局部过热发生<b>暴沸</b>，液滴向外飞溅——加热时应当垫石棉网、加沸石，或用玻璃棒不断搅拌`, '受热不均、缺少气泡核就会暴沸');
      }
      need = true;
    } else {
      if (v.temp > 22) { v.temp = Math.max(22, v.temp - 2.2); need = true; }
      v.vaporT = Math.max(22, v.temp - 4);
      if (v.boiling && v.temp < 96) { v.boiling = false; need = true; }
      if (v.temp < 42) v.bump = false;
    }
    /* 搅拌增益：搅拌后的几个节拍里反应推进更快 */
    if (v.stirT > 0) {
      v.stirT -= 1;
      try { react(v); } catch (err) { }
      need = true;
    }
  });

  /* 玻璃棒搅拌摆动几个节拍后停下 */
  C.items.forEach(v => {
    if (v.kind === 'rod' && v.stirT > 0) { v.stirT -= 1; need = true; }
  });

  /* 导管导气：两端都接好、一端在产气，气体就流到另一端 */
  C.items.forEach(h => {
    if (h.kind !== 'hose' || !h.a || !h.b) return;
    const from = C.items.find(x => x.id === h.a);
    const to = C.items.find(x => x.id === h.b);
    if (!from || !to || !from.gas || !from.gasType) return;
    if (!VESSELS[to.kind]) return;
    if (to.inverted) { if (to.vol <= 2) return; }        /* 排水法：还没集满就继续排水 */
    else if (to.gasType === from.gasType) return;
    if ((h.flow || 0) >= 26) return;
    h.flow = (h.flow || 0) + 1;
    /* 石灰水里的碳酸钙会被过量二氧化碳继续消耗，这种持续导气也要走 gasDeliver */
    const overCo2 = from.gasType === 'co2' && (to.precip.caco3p || 0) > 0.05;
    if (h.flow <= 2 || to.kind === 'gasjar' || overCo2) gasDeliver(to, from.gasType);
    else react(to);
    /* 高温固固反应产生的气体是有限的：送几管气之后反应就结束，气流停下（否则石灰水会被过量 CO₂ 弄清） */
    if (from.gasOnce) {
      from.gasT = (from.gasT || 0) + 1;
      if (from.gasT >= 3) {
        from.gas = false; from.gasType = null; from.gasT = 0;
        if (!from.gasEndLogged) {
          from.gasEndLogged = true;
          logIt('', '<b>反应结束</b>，不再有气体产生，导管口停止冒泡——先撤导管，再熄灭酒精灯');
        }
      }
    }
    need = true;
  });

  /* 蒸馏：蒸馏烧瓶里的混合液加热到沸点，蒸气经支管进冷凝管，冷凝后滴入接收瓶 */
  C.items.forEach(v => {
    if (v.kind !== 'distflask' || !v.heating) return;
    const vol = v.vol || 0;
    if (vol <= 0.5) return;
    const bp = (v.solutes.etoh || 0) > 0.3 ? 78 : 100;
    if ((v.temp || 0) < bp - 1.5) return;
    const cd = C.items.find(x => x.kind === 'condenser' && x.a === v.id);
    const dst = cd && cd.b ? C.items.find(x => x.id === cd.b) : null;
    if (!cd || !dst || !VESSELS[dst.kind]) {
      if (!v.noCondT) {
        v.noCondT = 1;
        logIt('warn', '⚠ 蒸馏烧瓶没接<b>冷凝管</b>（或冷凝管另一端没接接收瓶）：蒸气直接从支管跑掉了，什么也收不到');
      }
      return;
    }
    v.noCondT = 0;
    const id = (v.solutes.etoh || 0) > 0.3 ? 'etoh' : ((v.solutes.h2o || 0) > 0.3 ? 'h2o' : null);
    if (!id) return;
    const cap2 = VESSELS[dst.kind].cap;
    if (dst.vol >= cap2 - 0.5) {
      if (!v.fullT) { v.fullT = 1; logIt('warn', `⚠ 接收的<b>${VESSELS[dst.kind].name}</b>已经装满了，换一个容器接馏出液`); }
      return;
    }
    v.fullT = 0;
    const m = Math.min(1.6, v.solutes[id], vol, cap2 - dst.vol);
    if (m <= 0.02) return;
    v.vol -= m; v.solutes[id] -= m;
    if (v.solutes[id] < 0.02) delete v.solutes[id];
    dst.vol += m; dst.solutes[id] = (dst.solutes[id] || 0) + m;
    cd.recv = (cd.recv || 0) + m;
    v.distT = (v.distT || 0) + 1;
    if (v.distT % 6 === 1) {
      logIt('hot', `${SP[id].n}蒸气经<b>冷凝管</b>（外管冷水下进上出）冷凝成液滴，沿内管流入<b>${VESSELS[dst.kind].name}</b>，已馏出 ${num(cd.recv, 1)} mL`,
        id === 'etoh' ? '乙醇沸点 78 ℃，比水低，先被蒸出' : '水沸点 100 ℃，后蒸出');
    }
    need = true;
  });

  /* 铁生锈：有水 + 接触空气（未塞紧）才会生锈；有食盐水更快 */
  C.items.forEach(v => {
    if (!VESSELS[v.kind]) return;
    const fe = (v.solids && v.solids.fe) || 0;
    if (fe <= 0.02) { v.rustT = 0; return; }
    const wet = (v.vol || 0) > 0.3 || !!v.wet;
    const airy = !v.stoppered && !v.sealed;
    const salty = ((v.solutes && (v.solutes.nacl || 0)) || 0) > 0.3;
    if (!wet || !airy) {
      /* 干燥或隔绝空气：不但不生锈，已有的进度也慢慢退掉 */
      if (v.rustT > 0) { v.rustT -= 1; need = true; }
      return;
    }
    v.rustT = (v.rustT || 0) + (salty ? 3 : 1);
    if (v.rustT >= 3) {
      v.rustT = 0;
      const take = Math.min(fe, 0.12);
      v.solids.fe = fe - take;
      if (v.solids.fe < 0.02) delete v.solids.fe;
      v.solids.fe2o3 = (v.solids.fe2o3 || 0) + take;
      v.rusted = (v.rusted || 0) + take;
      need = true;
      if (!v.rustLogged) {
        v.rustLogged = true;
        logIt('precip', `铁钉表面出现<b>红褐色铁锈</b>（Fe₂O₃·xH₂O）${salty ? '——<b>食盐水</b>明显加快了生锈速度' : '——水和空气中的氧气共同作用'}`,
          '4Fe + 3O₂ + xH₂O → 2Fe₂O₃·xH₂O');
      }
    }
  });
  /* 碳酸不稳定：溶液里的 CO₂（碳酸）受热就分解，红色石蕊试液又变回紫色 */
  C.items.forEach(v => {
    if (!VESSELS[v.kind]) return;
    const co2 = (v.solutes && (v.solutes.co2 || 0)) || 0;
    if (co2 <= 0.05) return;
    if ((v.temp || 0) < 55) return;
    delete v.solutes.co2;
    v.carbGone = true;
    need = true;
    if (!v.carbLogged) {
      v.carbLogged = true;
      logIt('color', '加热后<b>红色石蕊试液又变回紫色</b>——碳酸不稳定，受热分解成水和二氧化碳',
        'H₂CO₃ —Δ→ H₂O + CO₂↑');
    }
  });
  /* 降温结晶：KNO₃ 这类"陡升型"溶质，温度掉下来后超出溶解度的部分以晶体析出
     —— 这是"降温结晶提纯 KNO₃"的核心机制，NaCl（缓升型）降温几乎不析出 */
  C.items.forEach(v => {
    if (!VESSELS[v.kind]) return;
    const vol = v.vol || 0;
    if (vol < 1) return;
    ['kno3'].forEach(k => {
      const m = (v.solutes && v.solutes[k]) || 0;
      if (m <= 0.05) return;
      const lim = suAt(k, v.temp == null ? 22 : v.temp) * vol / 100;
      if (m <= lim + 0.05) return;
      const out = Math.min(m - lim, 2.4);            /* 每次析出一小部分：晶体慢慢长大 */
      v.solutes[k] = m - out;
      if (v.solutes[k] < 0.02) delete v.solutes[k];
      v.solids[k] = (v.solids[k] || 0) + out;
      v.cryst = (v.cryst || 0) + out;
      need = true;
      if (!v.crystLogged) {
        v.crystLogged = true;
        logIt('precip', `温度降到 <b>${Math.round(v.temp)} ℃</b>，硝酸钾的溶解度明显变小，多余的溶质以<b>针状晶体</b>析出——这就是<b>降温结晶</b>`,
          'KNO₃ 溶解度随温度变化很大：热的时候全溶，冷了就结晶');
      }
    });
  });
  if (need) { renderChem(); if (C.sel !== null) renderInspector(); }
  if (hotV) {
    C.series.push({ t: (Date.now() - C.t0) / 1000, temp: hotV.temp, vol: hotV.vol });
    if (C.series.length > 260) C.series.shift();
    if (!$('#chem-logwrap').classList.contains('collapsed')) renderChemChart();
  }
}

export { startHeatLoop };
