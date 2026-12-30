/* chem/svgtools.js — 化学画布的器材渲染（v5.120 从 chem/view.js 拆出）
   导管、塞子、药匙、玻璃棒、滴管、铁架台、冷凝管、温度计、石棉网、天平，以及实验台面。 */
import { solidIcon } from './svgvessel.js';
import { C, benchMass, stir } from './engine.js';
import { RIG, VESSELS } from './geom.js';
import { $, clamp, num } from '../core/util.js';
import { SP } from '../domain/chemdata.js';


function portOf(v) {
  if (!v || !VESSELS[v.kind]) return null;
  const G = VESSELS[v.kind];
  /* 倒扣在水里的集气瓶，瓶口朝下，导管要接到瓶口 */
  if (v.inverted) return { x: v.x + G.w / 2, y: v.y + G.h - 6 };
  return { x: v.x + G.w / 2, y: v.y + (v.kind === 'gasjar' ? 4 : 2) };
}

function hoseSVG(v) {
  const A = v.a ? C.items.find(x => x.id === v.a) : null;
  const B = v.b ? C.items.find(x => x.id === v.b) : null;
  const pa = portOf(A), pb = portOf(B);
  const sel = C.sel === v.id;
  if (!pa && !pb) {
    return `
<g class="item-g ${sel ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-5" y="-5" width="${RIG.hose.w + 10}" height="${RIG.hose.h + 10}" rx="8" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <path d="M6,32 C6,14 20,6 40,8 C60,10 68,22 70,32" fill="none"
    stroke="${sel ? '#6aa6ff' : '#cfe0ef'}" stroke-width="5" stroke-linecap="round" opacity=".92"/>
  <path d="M6,32 C6,14 20,6 40,8 C60,10 68,22 70,32" fill="none" stroke="#ffffff" stroke-width="1.3" opacity=".45"/>
  <rect x="2" y="28" width="8" height="7" rx="2" fill="#c9b08a" stroke="#a8875c" stroke-width=".8"/>
  <rect x="66" y="28" width="8" height="7" rx="2" fill="#c9b08a" stroke="#a8875c" stroke-width=".8"/>
  <text x="38" y="44" font-size="7" fill="#8d99a7" text-anchor="middle">未连接</text>
</g>`;
  }
  const sx = pa || { x: v.x + 6, y: v.y + 32 };
  const sy = pb || { x: v.x + 70, y: v.y + 32 };
  const sy0 = pa && pb ? Math.min(pa.y, pb.y) - 52 : sy.y - 46;
  const d = `M${sx.x.toFixed(1)},${sx.y.toFixed(1)} Q${((sx.x + sy.x) / 2).toFixed(1)},${sy0.toFixed(1)} ${sy.x.toFixed(1)},${sy.y.toFixed(1)}`;
  return `
<g class="item-g ${sel ? 'sel' : ''}" data-id="${v.id}">
  <path d="${d}" fill="none" stroke="transparent" stroke-width="16" pointer-events="stroke"/>
  <path d="${d}" fill="none" stroke="${sel ? '#6aa6ff' : '#cfe0ef'}" stroke-width="5.2" stroke-linecap="round" opacity=".94"/>
  <path d="${d}" fill="none" stroke="#ffffff" stroke-width="1.4" opacity=".5"/>
  <circle cx="${sx.x.toFixed(1)}" cy="${sx.y.toFixed(1)}" r="4.6" fill="#c9b08a" stroke="#a8875c" stroke-width=".9"/>
  <circle cx="${sy.x.toFixed(1)}" cy="${sy.y.toFixed(1)}" r="4.6" fill="#c9b08a" stroke="#a8875c" stroke-width=".9"/>
  ${v.flow > 0 ? `<circle cx="${((sx.x + sy.x) / 2).toFixed(1)}" cy="${(sy0 + 26).toFixed(1)}" r="2.4" fill="#9fe6c0" opacity=".8"/>` : ''}
</g>`;
}

function stopperSVG(v) {
  const host = v.host ? C.items.find(x => x.id === v.host) : null;
  let x = v.x, y = v.y;
  if (host && VESSELS[host.kind]) {
    const G = VESSELS[host.kind];
    x = host.x + G.w / 2 - RIG.stopper.w / 2;
    y = host.y - 11;
  }
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${x},${y})">
  <rect class="sel-ring" x="-5" y="-5" width="${RIG.stopper.w + 10}" height="${RIG.stopper.h + 10}" rx="7" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <path d="M5,4 h20 l-3.4,11 h-13.2 z" fill="#c9a97e" stroke="#a8875c" stroke-width="1.1"/>
  <rect x="3" y="0" width="24" height="5" rx="2.2" fill="#d8bb92" stroke="#a8875c" stroke-width="1"/>
</g>`;
}

/* ---- 燃烧匙：细柄 + 小勺，勺口朝上，可放少量固体直接在空气中燃烧 ---- */
function spoonSVG(v) {
  const G = VESSELS.spoon;
  const solidKeys = Object.keys(v.solids || {}).filter(k => v.solids[k] > 0.02);
  const fake = { w: 40, baseY: 58 };            /* 让 solidIcon 落在勺口正中 */
  const tint = v.burnTint === 'violet' ? 'gBurnViolet'
    : v.burnTint === 'blue' ? 'gBurnBlue'
    : v.burnTint === 'spark' ? 'gBurnSpark' : 'gBurn';
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-6" y="-6" width="${G.w + 12}" height="${G.h + 12}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <path d="M30,56 L70,8" stroke="#b8c7d6" stroke-width="4.6" stroke-linecap="round"/>
  <path d="M30,56 L70,8" stroke="#eef4fa" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
  <rect x="64" y="3" width="12" height="9" rx="4" fill="#8b96a3" stroke="#6d7885" stroke-width="1"/>
  <ellipse cx="20" cy="52" rx="14" ry="4.6" fill="url(#gGlass)"/>
  <path d="M6,52 A14,11 0 0 0 34,52 Z" fill="url(#gGlass)"/>
  ${v.redT > 0 ? `<g class="redhot">
    <ellipse cx="20" cy="53" rx="20" ry="15" fill="url(#gBurnSpark)"/>
    <path d="M6,52 A14,11 0 0 0 34,52 Z" fill="#ff6a1a" opacity=".55"/>
  </g>` : ''}
  <path d="M6,52 A14,11 0 0 0 34,52" fill="none" stroke="#9fb5cb" stroke-width="1.7"
    stroke-linejoin="round" stroke-linecap="round"/>
  ${solidKeys.length ? solidKeys.map((k, i) => solidIcon(k, fake, i)).join('') : ''}
  ${v.burning ? `<g class="burn">
    <ellipse cx="20" cy="50" rx="30" ry="24" fill="url(#${tint})"/>
    <path class="bf bf1" d="M20,18 c6,11 9,18 0,27 c-9,-9 -6,-16 0,-27 z" fill="url(#${tint})"/>
    <path class="bf bf2" d="M8,30 c4,8 6,13 0,20 c-6,-6 -4,-12 0,-20 z" fill="url(#${tint})"/>
    <path class="bf bf3" d="M32,30 c4,8 6,13 0,20 c-6,-6 -4,-12 0,-20 z" fill="url(#${tint})"/>
  </g>` : ''}
</g>`;
}

/* ---- 玻璃棒：搅拌 / 引流，插进容器时棒尖落在液体里，搅拌时轻轻摆动 ---- */
function rodSVG(v) {
  const host = v.host ? C.items.find(x => x.id === v.host) : null;
  const G = RIG.rod;
  let x = v.x, y = v.y, W = G.w, H = G.h;
  if (host && VESSELS[host.kind]) {
    const HG = VESSELS[host.kind];
    x = host.x + HG.w / 2 - 12;
    y = host.y - 28;
    W = 24;
    H = HG.baseY + 28;
  }
  const stirring = (v.stirT || 0) > 0;
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''} ${stirring ? 'stir-on' : ''}" data-id="${v.id}" transform="translate(${x},${y})">
  <rect class="sel-ring" x="-9" y="-9" width="${W + 18}" height="${H + 18}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <g class="stir-rod">
    <path d="M${W - 3},5 L4,${H - 5}" stroke="#cfe0ef" stroke-width="5" stroke-linecap="round" opacity=".95"/>
    <path d="M${W - 3},5 L4,${H - 5}" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity=".6"/>
    <circle cx="${W - 3}" cy="5" r="3.4" fill="#eaf4fd" stroke="#b9cfe2" stroke-width=".9"/>
    <circle cx="4" cy="${H - 5}" r="2.8" fill="#e3f1fb" opacity=".92"/>
  </g>
</g>`;
}

/* ---- 胶头滴管：胶头 + 玻璃细管，管内液柱随吸取量升降 ---- */
function pipetteSVG(v) {
  const G = RIG.pipette;
  const pip = v.pip || null;
  const liq = pip
    ? `<path d="M7.5,40 H12.5 V66 Q17,74 17,84 Q17,96 10,100 Q3,96 3,84 Q3,74 7.5,66 Z M7.5,100 H12.5 V140 H7.5 Z"
        fill="#cbe6f7" opacity=".85"/>`
    : '';
  const inDrop = pip ? `<text x="10" y="24" font-size="6.2" fill="#8fe0ff" text-anchor="middle">${num(pip.vol, 2)}</text>` : '';
  return `<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y}) rotate(${v.rot || 0},10,${G.baseY})">
  <rect class="sel-ring" x="-5" y="-5" width="${G.w + 10}" height="${G.h + 10}" rx="8" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <path d="M6,8 H14 V64 Q18,74 18,84 Q18,97 10,101 Q2,97 2,84 Q2,74 6,64 Z M6,101 H14 V146 L10,150 L6,146 Z"
    fill="url(#gGlass)" stroke="#cfe0ef" stroke-width="1.1" opacity=".95"/>
  ${liq}
  <line x1="14" y1="40" x2="19" y2="40" stroke="#ff8a8a" stroke-width="1.2"/>
  <text x="19.6" y="42" font-size="5.6" fill="#e58c8c">25</text>
  ${inDrop}
  ${v.delivered ? `<text x="10" y="-8" font-size="6" fill="#7fd4ff" text-anchor="middle">已放出 ${num(v.delivered, 2)} mL</text>` : ''}
</g>`;
}

function dropperSVG(v) {
  const G = RIG.dropper;
  const held = v.held ? v.held.vol : 0;
  const mk = v.held ? Object.keys(v.held.mix || {})[0] : null;
  const col = (mk && SP[mk] && SP[mk].c) || '#8fd8ff';
  const h = Math.min(1, held / 2) * 60;
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-8" y="-8" width="${G.w + 16}" height="${G.h + 16}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <ellipse cx="13" cy="14" rx="8.5" ry="11" fill="#5c6b7d" stroke="#48566a" stroke-width="1"/>
  <ellipse cx="10" cy="10" rx="3" ry="4" fill="#94a2b4" opacity=".5"/>
  <rect x="11.2" y="24" width="3.6" height="62" rx="1.4" fill="url(#gGlass)" stroke="#9fb5cb" stroke-width=".8"/>
  ${held > 0.005 ? `<rect x="11.7" y="${(86 - h).toFixed(1)}" width="2.6" height="${h.toFixed(1)}" rx="1" fill="${col}" opacity=".95"/>` : ''}
  <path d="M11.2,86 L14.8,86 L14,96 L12,96 Z" fill="#cfe0ef" stroke="#9fb5cb" stroke-width=".7"/>
</g>`;
}

/* ---- 试管夹：夹住试管中上部（距管口约 1/3），加热试管时必须用它 ---- */
function clampSVG(v) {
  const G = RIG.clamp;
  const host = v.hold ? C.items.find(x => x.id === v.hold) : null;
  if (host && VESSELS[host.kind]) {
    const HG = VESSELS[host.kind];
    const cx = host.x + HG.w / 2, cy = host.y + Math.min(40, HG.baseY * 0.3);
    return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${cx},${cy})">
  <rect class="sel-ring" x="-24" y="-16" width="76" height="34" rx="8" fill="none"
    stroke="#3f8cff" stroke-width="1.2" stroke-dasharray="5 4" opacity=".8"/>
  <path d="M-19,-7 H-1" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M-19,7 H-1" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <rect x="-4" y="-5" width="9" height="10" rx="2.6" fill="#8d939c" stroke="#6f7883" stroke-width=".8"/>
  <g transform="rotate(-26)">
    <rect x="3" y="-3.6" width="48" height="7.2" rx="3.6" fill="#a97b4e" stroke="#7d5a36" stroke-width=".9"/>
    <rect x="3" y="-3.6" width="24" height="7.2" rx="3.6" fill="#b98a5c" opacity=".65"/>
  </g>
</g>`;
  }
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-4" y="-4" width="${G.w + 8}" height="${G.h + 8}" rx="7" fill="none"
    stroke="#3f8cff" stroke-width="1.2" stroke-dasharray="5 4" opacity=".8"/>
  <path d="M5,13 H60" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M5,20 H60" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <rect x="50" y="11" width="13" height="11" rx="3" fill="#8d939c" stroke="#6f7883" stroke-width=".8"/>
  <rect x="8" y="12.4" width="40" height="8.2" rx="4" fill="#a97b4e" stroke="#7d5a36" stroke-width=".9"/>
</g>`;
}

/* ---- 坩埚钳：夹取灼热的蒸发皿 / 燃烧匙 ---- */
function tongsSVG(v) {
  const G = RIG.tongs;
  const host = v.hold ? C.items.find(x => x.id === v.hold) : null;
  if (host && VESSELS[host.kind]) {
    const HG = VESSELS[host.kind];
    const cx = host.x + HG.w / 2, cy = host.y + HG.baseY * 0.45;
    return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${cx},${cy})">
  <rect class="sel-ring" x="-22" y="-18" width="86" height="38" rx="8" fill="none"
    stroke="#3f8cff" stroke-width="1.2" stroke-dasharray="5 4" opacity=".8"/>
  <path d="M-18,-11 Q-8,-11 -3,-4" stroke="#9aa3ad" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M-18,11 Q-8,11 -3,4" stroke="#9aa3ad" stroke-width="3" fill="none" stroke-linecap="round"/>
  <circle cx="-1" cy="0" r="4.6" fill="#7d858f" stroke="#5f6a77" stroke-width=".8"/>
  <g transform="rotate(-30)">
    <path d="M2,0 H60" stroke="#aab2bc" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M2,0 H22" stroke="#c8ced6" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>
  </g>
</g>`;
  }
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-4" y="-4" width="${G.w + 8}" height="${G.h + 8}" rx="7" fill="none"
    stroke="#3f8cff" stroke-width="1.2" stroke-dasharray="5 4" opacity=".8"/>
  <path d="M8,6 L60,12" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M8,18 L60,12" stroke="#9aa3ad" stroke-width="3.2" stroke-linecap="round"/>
  <circle cx="62" cy="12" r="4.6" fill="#7d858f" stroke="#5f6a77" stroke-width=".8"/>
</g>`;
}

/* ---- 冷凝管：内管走蒸气、外管通冷水，馏出液从下端滴进接收瓶 ---- */
function condenserSVG(v) {
  const G = RIG.condenser;
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-6" y="-8" width="${G.w + 12}" height="${G.h + 16}" rx="9" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <rect x="10" y="8" width="136" height="18" rx="9" fill="#cfe6f7" opacity=".45" stroke="#9fb5cb" stroke-width="1.2"/>
  <rect x="2" y="14" width="152" height="6" rx="3" fill="url(#gGlass)" stroke="#9fb5cb" stroke-width="1"/>
  <path d="M26,8 V1" stroke="#9fb5cb" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M130,26 V33" stroke="#9fb5cb" stroke-width="2.2" stroke-linecap="round"/>
  <text x="26" y="-1" font-size="6" fill="#8fb4d2" text-anchor="middle">出</text>
  <text x="130" y="40" font-size="6" fill="#8fb4d2" text-anchor="middle">进</text>
  ${(v.recv || 0) > 0.1 ? `<circle class="drop" cx="150" cy="27" r="2.3" fill="#bfe6ff"
    style="animation:dropFall 1.1s linear infinite"/>` : ''}
</g>`;
}

/* 温度计：细玻璃管 + 红色水银柱，插入容器后按容器当前温度显示液柱高度（0–120 ℃） */
function thermoSVG(v) {
  const G = RIG.thermo;
  const host = v.host ? C.items.find(x => x.id === v.host) : null;
  const isVapor = v.pos === 'vapor';
  const t = !host ? 22 : (isVapor ? (host.vaporT != null ? host.vaporT : (host.temp || 22)) : (host.temp || 22));
  const mh = Math.max(2, clamp((t - 0) / 120, 0, 1) * 104);
  const ticks = [20, 40, 60, 80, 100].map(d =>
    `<path d="M11.4,${(140 - d / 120 * 104).toFixed(1)} h2.6" stroke="#8fb4d2" stroke-width=".7"/>`).join('');
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-5" y="-6" width="${G.w + 10}" height="${G.h + 12}" rx="8" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <rect x="2.4" y="3" width="11.2" height="137" rx="5.6" fill="#e6f1fb" opacity=".5" stroke="#9fb5cb" stroke-width="1.1"/>
  <circle cx="8" cy="143" r="5.8" fill="#c9413a" opacity=".9" stroke="#9fb5cb" stroke-width=".9"/>
  <rect x="6.7" y="${(140 - mh).toFixed(1)}" width="2.6" height="${mh.toFixed(1)}" rx="1.3" fill="#d1453b"/>
  ${ticks}
  ${host ? `<text x="8" y="-2" font-size="7.5" fill="#ffb43c" text-anchor="middle" font-weight="600">${num(t, 0)}℃</text>` : ''}
</g>`;
}

/* 石棉网：铁网中间夹一层石棉，垫在容器和火焰之间让受热均匀 */
function gauzeSVG(v) {
  const G = RIG.gauze;
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-5" y="-6" width="${G.w + 10}" height="${G.h + 12}" rx="5" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <rect x="0" y="1" width="104" height="12" rx="3" fill="#c3ccd6" opacity=".94" stroke="#8e9aa8" stroke-width="1.1"/>
  <path d="M3,4.2 H101 M3,7 H101 M3,9.8 H101" stroke="#8e9aa8" stroke-width=".7" opacity=".85"/>
  <path d="M18,1 V13 M52,1 V13 M86,1 V13" stroke="#8e9aa8" stroke-width=".7" opacity=".5"/>
  <text x="52" y="-3" font-size="6.5" fill="#8fb4d2" text-anchor="middle">石棉网</text>
</g>`;
}

/* 托盘天平：底座 + 立柱 + 托盘 + 指针 + 示数窗（示数 = 台面上装置合计质量） */
function balanceSVG(v) {
  const m = benchMass().toFixed(1);
  const tilt = Math.max(-6, Math.min(6, (benchMass() - 150) / 40));
  return `
<g class="item-g ${C.sel === v.id ? 'sel' : ''}" data-id="${v.id}" transform="translate(${v.x},${v.y})">
  <rect class="sel-ring" x="-6" y="-8" width="188" height="112" rx="6" fill="none"
    stroke="#3f8cff" stroke-width="1.3" stroke-dasharray="5 4" opacity=".85"/>
  <rect x="2" y="76" width="172" height="22" rx="5" fill="#dfe7ef" stroke="#9aa8b6" stroke-width="1.2"/>
  <rect x="12" y="82" width="70" height="11" rx="2.5" fill="#1d2a36" stroke="#0f1720" stroke-width=".8"/>
  <text x="47" y="90.6" font-size="8.4" fill="#63e6a8" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">${m} g</text>
  <circle cx="122" cy="86" r="5.4" fill="#e7eef6" stroke="#9aa8b6" stroke-width="1"/>
  <path d="M122,86 L${122 + tilt},81" stroke="#e0685f" stroke-width="1.4" stroke-linecap="round"/>
  <rect x="84" y="30" width="8" height="48" rx="2" fill="#cfd8e2" stroke="#9aa8b6" stroke-width="1"/>
  <path d="M88,32 L26,24 M88,32 L150,24" stroke="#b7c3cf" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M26,24 V16 M150,24 V16" stroke="#9aa8b6" stroke-width=".9"/>
  <path d="M210,16 H90" stroke="#9aa8b6" stroke-width=".9" opacity="0"/>
  <path d="M6,16 H46 M130,16 H170" stroke="#9aa8b6" stroke-width="1"/>
  <path d="M3,16 Q3,23 26,23 Q49,23 49,16" fill="#eef4fa" stroke="#9aa8b6" stroke-width="1.2"/>
  <path d="M127,16 Q127,23 150,23 Q173,23 173,16" fill="#eef4fa" stroke="#9aa8b6" stroke-width="1.2"/>
  <text x="88" y="18" font-size="6.6" fill="#8fb4d2" text-anchor="middle">托盘天平</text>
</g>`;
}
/* 距离某个器材最近的容器（可选过滤条件），用于「插进最近的容器」「吸取 / 滴加」这类就近操作 */
function nearestVessel(v, pred, maxD) {
  const lim = maxD || 260;
  let best = null, bd = lim * lim;
  C.items.forEach(w => {
    if (w === v || !VESSELS[w.kind]) return;
    if (pred && !pred(w)) return;
    const WG = VESSELS[w.kind];
    const dx = (w.x + WG.w / 2) - (v.x + 13), dy = (w.y + WG.baseY / 2) - (v.y + 48);
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = w; }
  });
  return best;
}

const BENCH = `
  <rect x="12" y="468" width="596" height="52" rx="6" fill="#3d444e" opacity=".72"/>
  <line x1="12" y1="468" x2="608" y2="468" stroke="#5b646f" stroke-width="2.6" stroke-linecap="round"/>`;

export { BENCH, balanceSVG, clampSVG, condenserSVG, dropperSVG, gauzeSVG, hoseSVG, nearestVessel, pipetteSVG, portOf, rodSVG, spoonSVG, stopperSVG, thermoSVG, tongsSVG };
