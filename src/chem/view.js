/* chem/view.js — 化学画布总装（v5.120 拆分：玻璃器具 svgvessel / 器材 svgtools / 属性卡 inspector / 交互 inspbind）
   本文件保留：画布主渲染 renderChem、提示气泡、酒精灯一键就位、日志与状态栏、加热曲线、缩放平移，
   并把对外 API 原样再导出，调用方无需改动。 */
/* chem/view.js — 化学画布渲染、属性卡、记录与温度曲线 */
import { PROD, SP } from '../domain/chemdata.js';
import { C, addItem, addReagent, balanceReading, benchMass, buretteDrop, buretteFill, buretteRead, doFilter, drawLower, drip, dropAll, flaskConc, flaskEye, flaskFill, flaskShake, has, igniteAir, layerSummary, liquidStyle, omegaOf, phOf, phPaper, pipDeliver, pipFill, pourUpper, react, satInfo, settleLayers, shakeExtract, stir, suck } from './engine.js';
import { LAMP, RIG, VESSELS, geomOf, liquidGeom, nameOf } from './geom.js';
import { refreshPickUI } from './library.js';
import { bindPorts } from '../core/ports.js';
import { $, $$, clamp, num, toast } from '../core/util.js';

import { cylRead, GLASS_DEFS, batterySVG, cuplateSVG, electrodeSVG, galvSVG, lampSVG, saltbridgeSVG, standSVG, vesselSVG, znplateSVG } from './svgvessel.js';
import { BENCH, balanceSVG, clampSVG, condenserSVG, dropperSVG, gauzeSVG, hoseSVG, nearestVessel, pipetteSVG, portOf, rodSVG, spoonSVG, stopperSVG, thermoSVG, tongsSVG } from './svgtools.js';
import { renderInspector } from './inspector.js';
import { electrodesOf, electrolyze, electrolyzeStop, galvanicSetup, galvanicStop, galvanize, platesOf, powerOn, waterEly, waterElyStop, waterGasTest } from '../chem/electro.js';
import { ionReport } from '../chem/iontest.js';

function renderChem() {
  const svg = $('#chem-svg');
  /* 原电池是否处于放电状态：盐桥与电流表据此点亮 */
  const gv = galvanicSetup();
  C.items.forEach(o => {
    if (o.kind === 'saltbridge') o.live = !!gv.ok;
    if (o.kind === 'galv') o.live = !!gv.ok && !!(gv.cuV && gv.cuV.cellOn);
  });
  const zOrder = v => (v.kind === 'lamp' ? 3 : v.kind === 'stand' || v.kind === 'trough' || v.kind === 'gauze' || v.kind === 'battery' || v.kind === 'galv' || v.kind === 'balance' ? 0 : v.kind === 'hose' || v.kind === 'rod' || v.kind === 'dropper' || v.kind === 'pipette' || v.kind === 'clamp' || v.kind === 'tongs' || v.kind === 'condenser' || v.kind === 'thermo' || v.kind === 'electrode' || v.kind === 'znplate' || v.kind === 'cuplate' || v.kind === 'saltbridge' ? 2 : v.kind === 'stopper' ? 2 : 1);
  const ordered = C.items.slice().sort((a, b) => zOrder(a) - zOrder(b));
  const body = C.items.length
    ? ordered.map(v => {
        if (v.kind === 'lamp') return lampSVG(v);
        if (v.kind === 'stand') return standSVG(v);
        if (v.kind === 'hose') return hoseSVG(v);
        if (v.kind === 'stopper') return stopperSVG(v);
        if (v.kind === 'rod') return rodSVG(v);
        if (v.kind === 'dropper') return dropperSVG(v);
        if (v.kind === 'clamp') return clampSVG(v);
        if (v.kind === 'tongs') return tongsSVG(v);
        if (v.kind === 'condenser') return condenserSVG(v);
        if (v.kind === 'thermo') return thermoSVG(v);
        if (v.kind === 'gauze') return gauzeSVG(v);
        if (v.kind === 'pipette') return pipetteSVG(v);
        if (v.kind === 'electrode') return electrodeSVG(v);
        if (v.kind === 'battery') return batterySVG(v);
        if (v.kind === 'znplate') return znplateSVG(v);
        if (v.kind === 'cuplate') return cuplateSVG(v);
        if (v.kind === 'saltbridge') return saltbridgeSVG(v);
        if (v.kind === 'galv') return galvSVG(v);
        if (v.kind === 'balance') return balanceSVG(v);
        if (v.kind === 'spoon') return spoonSVG(v);
        return vesselSVG(v);
      }).join('')
    : `<g>
        <text x="310" y="188" text-anchor="middle" font-size="17" fill="#818d9b" font-weight="600">从器材库里取用器材，开始搭建实验</text>
        <text x="310" y="216" text-anchor="middle" font-size="12" fill="#6c7683">试管 / 烧杯 / 锥形瓶 / 集气瓶 / 蒸发皿 · 酒精灯 / 铁架台 / 导管 / 橡皮塞</text>
        <path d="M250,300 l120,0" stroke="#454e59" stroke-width="2.5" stroke-dasharray="5 7" stroke-linecap="round"/>
        <text x="310" y="326" text-anchor="middle" font-size="12" fill="#6c7683" letter-spacing="2">实 验 台</text>
      </g>`;
  svg.innerHTML = GLASS_DEFS + BENCH + body;
  applyChemView();
  $$('#chem-svg .item-g').forEach(g => {
    g.addEventListener('pointerenter', () => { const v = C.items.find(x => x.id === +g.dataset.id); if (v) showTip(v); });
    g.addEventListener('pointerleave', hideTip);
  });
}

function showTip(v) {
  const el = $('#chem-tip');
  const name = nameOf(v.kind);
  el.textContent = name + ' #' + v.id;
  el.style.left = '50%';
  el.style.top = '8px';
  el.classList.add('on');
}
function hideTip() { $('#chem-tip').classList.remove('on'); }

/* 一键把酒精灯摆到某个容器正下方（和手拖酒精灯等价，lampUnder 会照常判定） */
function lampPlace(vid) {
  const v = C.items.find(x => x.id === vid);
  if (!v || !VESSELS[v.kind]) return null;
  let lamp = C.items.find(x => x.kind === 'lamp');
  if (!lamp) lamp = addItem('lamp');
  const G = VESSELS[v.kind];
  if (v.kind === 'dish') {
    /* 蒸发皿太矮，直接压在灯上会整只被火焰吃掉：先把皿架到灯上方，灯落在台面 */
    v.y = Math.max(20, 468 - LAMP.h - G.h - 8);
    v.x = clamp(v.x, 8, 640 - G.w);
    lamp.x = clamp(v.x + G.w / 2 - 33, 8, 630);
    lamp.y = 468 - LAMP.h;
  } else if (v.kind === 'tube' || v.kind === 'distflask' || v.kind === 'flask' || v.kind === 'beaker') {
    /* 试管 / 烧瓶 / 烧杯都不能立在台面上直接烧：架高后让底部悬在火焰上方（底下垫石棉网的位置同步跟随） */
    v.y = Math.max(20, 468 - LAMP.h - G.h + 40);
    v.x = clamp(v.x, 8, 640 - G.w);
    C.items.forEach(g => {
      if (g.kind !== 'gauze') return;
      if (g.under !== v.id) return;
      g.x = clamp(v.x + G.w / 2 - 52, 4, 636);
      g.y = v.y + G.baseY + 2;
    });
    lamp.x = clamp(v.x + G.w / 2 - 33, 8, 630);
    lamp.y = 468 - LAMP.h;
  } else {
    lamp.x = clamp(v.x + G.w / 2 - 33, 8, 630);
    lamp.y = clamp(v.y + G.baseY - 22, 6, 468 - LAMP.h);
  }
  v.heating = true;
  logIt('hot', '把<b>酒精灯</b>移到<b>' + G.name + '</b>正下方开始加热');
  toast('酒精灯已就位，正在加热…');
  return { x: lamp.x, y: lamp.y };
}


function logIt(cls, txt, eq) {
  C.log.push({ cls, txt, eq, t: Date.now() });
  if (C.log.length > 40) C.log.shift();
  renderLog();
}
function renderLog() {
  const box = $('#chem-log');
  renderChemChart();
  if (!C.log.length) {
    box.innerHTML = '<div class="log-empty">实验开始后，这里会实时记录观察到的现象与反应方程式。</div>';
    return;
  }
  box.innerHTML = `<div class="log">${C.log.slice().reverse().map(x => {
    const s = Math.max(0, Math.round((x.t - C.t0) / 1000));
    return `<div class="log-item ${x.cls}"><span class="t">${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}</span>${x.txt}${x.eq ? `<span class="eq">${x.eq}</span>` : ''}</div>`;
  }).join('')}</div>`;
}

function setStatus(t) { $('#chem-status').innerHTML = t; }

/* 加热过程实时温度曲线（对标 NB 的实时数据） */
function renderChemChart() {
  const box = $('#chem-chart');
  if (!box) return;
  const s = C.series || [];
  if (s.length < 2) { box.classList.remove('on'); box.innerHTML = ''; return; }
  const W = 236, H = 62;
  const tMin = s[0].t, tMax = Math.max(s[s.length - 1].t, tMin + 1);
  const span = Math.max(1, tMax - tMin);
  const yMin = 18, yMax = 108;
  const px = t => 10 + (t - tMin) / span * (W - 20);
  const py = T => H - 9 - (T - yMin) / (yMax - yMin) * (H - 20);
  const d = s.map((p, i) => (i ? 'L' : 'M') + px(p.t).toFixed(1) + ' ' + py(p.temp).toFixed(1)).join(' ');
  const last = s[s.length - 1];
  box.classList.add('on');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none">
    <line x1="8" y1="${py(100).toFixed(1)}" x2="${W - 6}" y2="${py(100).toFixed(1)}"
      stroke="rgba(255,120,120,.35)" stroke-width=".8" stroke-dasharray="3 3"/>
    <line x1="8" y1="${py(22).toFixed(1)}" x2="${W - 6}" y2="${py(22).toFixed(1)}"
      stroke="rgba(255,255,255,.12)" stroke-width=".8"/>
    <path d="${d}" fill="none" stroke="#ff9f43" stroke-width="1.7" stroke-linejoin="round"/>
    <circle cx="${px(last.t).toFixed(1)}" cy="${py(last.temp).toFixed(1)}" r="2.2" fill="#ffcf8a"/>
    <text x="9" y="11" fill="#8d99a7" font-size="8">温度/℃ · ${last.temp.toFixed(0)}℃</text>
    <text x="${W - 8}" y="${H - 3}" fill="#6f7a87" font-size="8" text-anchor="end">${span.toFixed(0)} s</text>
  </svg>`;
}
let chemZoom = 1;
function chemFitBox() {
  if (!C.items.length) return { x: 0, y: 0, w: 620, h: 520 };
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
  C.items.forEach(v => {
    const G = geomOf(v);
    x1 = Math.min(x1, v.x); y1 = Math.min(y1, v.y);
    x2 = Math.max(x2, v.x + G.w); y2 = Math.max(y2, v.y + G.h);
  });
  x1 -= 34; y1 -= 24; x2 += 34; y2 += 36;
  let w = x2 - x1, h = y2 - y1;
  if (w < 430) { const cx = (x1 + x2) / 2; x1 = cx - 215; w = 430; }
  if (h < 390) { y1 = y2 - 390; h = 390; }
  return { x: x1, y: y1, w: w, h: h };
}
function applyChemView() {
  const stage = document.getElementById('chem-stage');
  const wide = stage && stage.clientWidth >= 720;
  const f = chemFitBox();
  let b;
  if (wide) {
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    const n = C.items.length;
    const k = !n ? 1 : (n <= 2 ? 0.6 : (n <= 4 ? 0.78 : 1));
    /* 器材摆得散时按内容框放大取景，避免固定视窗把器材顶出屏幕 */
    const w = Math.max(620 * k, f.w * 1.16);
    const h = Math.max(520 * k, f.h * 1.16);
    b = { x: cx - w / 2, y: cy - h / 2, w, h };
  } else b = f;
  const z = chemZoom;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  $('#chem-svg').setAttribute('viewBox',
    `${(cx - b.w / 2 / z).toFixed(1)} ${(cy - b.h / 2 / z).toFixed(1)} ${(b.w / z).toFixed(1)} ${(b.h / z).toFixed(1)}`);
}
function setChemZoom(z) {
  chemZoom = z;
  applyChemView();
  $('#chem-zoom').textContent = Math.round(z * 100) + '%';
}


/* 把界面实现注册进端口表（core/ports.js）：engine 与 library 通过端口回调到这里，
   于是它们都不用反过来 import view。打字顺序无关紧要——端口只在运行期被调用。 */
bindPorts({ logIt, renderChem, renderInspector, setStatus, refreshPickUI });

export { cylRead, lampPlace, logIt, portOf, renderChem, renderChemChart, renderInspector, renderLog, setChemZoom, setStatus };
