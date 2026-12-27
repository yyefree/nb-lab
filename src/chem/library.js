/* chem/library.js — 器材库与药品库列表（含 A-Z 索引） */
import { SP } from './data.js';
import { C } from './engine.js';
import { renderChem } from './view.js';
import { $, $$ } from '../core/util.js';

/* ===================== 化学：器材库 ===================== */
const TOOLS = [
  { kind: 'tube', cat: 'vessel', label: '试管', icon: '<path d="M15,4 v21 a5,5 0 0 0 10,0 V4" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><path d="M15,14 v11 a5,5 0 0 0 10,0 V14 z" fill="#cbe6f7" opacity=".9"/>' },
  { kind: 'beaker', cat: 'vessel', label: '烧杯', icon: '<path d="M8,7 v19 q0,7 7,7 h10 q7,0 7,-7 V7" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><path d="M10,18 v8 q0,5 5,5 h10 q5,0 5,-5 v-8 z" fill="#cbe6f7" opacity=".85"/>' },
  { kind: 'flask', cat: 'vessel', label: '锥形瓶', icon: '<path d="M17,4 v7 L8,29 q-2,4 4,4 h16 q6,0 4,-4 L23,11 V4" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><path d="M12,24 l-4,5 q-2,4 4,4 h16 q6,0 4,-4 l-4,-5 z" fill="#cbe6f7" opacity=".85"/>' },
  { kind: 'gasjar', cat: 'vessel', label: '集气瓶', icon: '<rect x="10" y="9" width="20" height="23" rx="4" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><rect x="16" y="3" width="9" height="7" rx="1.5" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><path d="M12,22 h16 v6 q0,4 -4,4 h-8 q-4,0 -4,-4 z" fill="#cbe6f7" opacity=".85"/>' },
  { kind: 'dish', cat: 'vessel', label: '蒸发皿', icon: '<path d="M5,12 h30 q-3,18 -15,18 q-12,0 -15,-18 z" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><path d="M9,18 h22 q-3,10 -11,10 q-8,0 -11,-10 z" fill="#cbe6f7" opacity=".8"/>' },
  { kind: 'spoon', cat: 'vessel', label: '燃烧匙', icon: '<path d="M14,26 L30,8" stroke="#b8c7d6" stroke-width="2.6" stroke-linecap="round"/><path d="M6,24 a7,6 0 0 0 14,0 z" fill="#cbe6f7" stroke="#8fb0cc" stroke-width="1.6"/><ellipse cx="13" cy="24" rx="7" ry="2.4" fill="none" stroke="#8fb0cc" stroke-width="1.4"/>' },
  { kind: 'trough', cat: 'vessel', label: '水槽', icon: '<path d="M4,14 h32 v12 q0,6 -6,6 H10 q-6,0 -6,-6 z" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><path d="M6,20 h28 v6 q0,4 -4,4 H10 q-4,0 -4,-4 z" fill="#cbe6f7" opacity=".9"/><path d="M10,8 h20" stroke="#8fb0cc" stroke-width="1.6" stroke-linecap="round"/>' },
  { kind: 'funnel', cat: 'vessel', label: '漏斗', icon: '<path d="M5,7 h30 L25,20 v11 h-10 V20 z" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><path d="M9,10 h22 L23,20 v9 h-6 v-9 z" fill="#f4f9fd" opacity=".9"/><path d="M20,22 v9" stroke="#dbe8f4" stroke-width="1.4"/>' },
  { kind: 'cylinder', cat: 'vessel', label: '量筒', icon: '<path d="M14,5 h12 v26 q0,5 -6,5 q-6,0 -6,-5 z" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><path d="M15,20 h10 v11 q0,4 -5,4 q-5,0 -5,-4 z" fill="#cbe6f7" opacity=".85"/><path d="M20,10 h5 M20,13.5 h4 M20,17 h5 M20,24 h4" stroke="#b9cfe2" stroke-width="1"/>' },
  { kind: 'lamp', cat: 'aux', label: '酒精灯', icon: '<path d="M20,3 c5,7 7,11 0,15 c-7,-4 -5,-8 0,-15 z" fill="#ffb43c"/><rect x="13" y="18" width="14" height="4" rx="1.5" fill="#b7c6d6"/><path d="M10,22 h20 a3,3 0 0 1 3,3 v8 a4,4 0 0 1 -4,4 h-18 a4,4 0 0 1 -4,-4 v-8 a3,3 0 0 1 3,-3 z" fill="#dbe7f1" stroke="#9db0c2" stroke-width="1.2"/>' },
  { kind: 'stand', cat: 'aux', label: '铁架台', icon: '<rect x="4" y="29" width="30" height="4" rx="1.5" fill="#b9c9d9"/><rect x="26" y="6" width="3.4" height="24" rx="1.4" fill="#cddae7"/><ellipse cx="15" cy="14" rx="10" ry="3" fill="none" stroke="#cddae7" stroke-width="2.4"/><rect x="15" y="12.6" width="11" height="2.6" rx="1" fill="#cddae7"/>' },
  { kind: 'hose', cat: 'aux', label: '导管', icon: '<path d="M4,28 C4,14 14,10 20,10 C26,10 36,14 36,26" fill="none" stroke="#cfe0ef" stroke-width="3.2" stroke-linecap="round"/><rect x="1.6" y="26" width="6" height="5" rx="1.6" fill="#c9b08a"/><rect x="32.4" y="24" width="6" height="5" rx="1.6" fill="#c9b08a"/>' },
  { kind: 'stopper', cat: 'aux', label: '橡皮塞', icon: '<path d="M12,10 h16 l-3,16 h-10 z" fill="#c9a97e" stroke="#a8875c" stroke-width="1.2"/><rect x="11" y="6" width="18" height="5" rx="2" fill="#d8bb92" stroke="#a8875c" stroke-width="1"/>' },
  { kind: 'rod', cat: 'aux', label: '玻璃棒', icon: '<path d="M9,32 L31,5" stroke="#cfe0ef" stroke-width="4.2" stroke-linecap="round"/><path d="M9,32 L31,5" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity=".75"/><circle cx="31" cy="5" r="2.4" fill="#eaf4fd" stroke="#b9cfe2" stroke-width=".8"/>' },
  { kind: 'dropper', cat: 'aux', label: '胶头滴管', icon: '<ellipse cx="20" cy="9" rx="6" ry="7" fill="#5c6b7d"/><rect x="18.4" y="15" width="3.2" height="14" rx="1.2" fill="#cfe0ef" stroke="#9fb5cb" stroke-width=".7"/><path d="M18.4,29 L21.6,29 L20.8,35 L19.2,35 Z" fill="#cfe0ef" stroke="#9fb5cb" stroke-width=".7"/><path d="M18.8,21 h2.4 v7 h-2.4 z" fill="#cbe6f7"/>' },
  { kind: 'clamp', cat: 'aux', label: '试管夹', icon: '<rect x="6" y="15" width="22" height="6" rx="3" fill="#a97b4e" stroke="#7d5a36" stroke-width=".8"/><path d="M26,18 h6" stroke="#8d939c" stroke-width="2.6" stroke-linecap="round"/><path d="M8,12 q6,-5 12,0" stroke="#9aa3ad" stroke-width="1.8" fill="none"/><circle cx="10" cy="18" r="1.6" fill="#5f6a77"/>' },
  { kind: 'distflask', cat: 'vessel', label: '蒸馏烧瓶', icon: '<path d="M13,5 h8 v10" stroke="#cfe0ef" stroke-width="2.2" fill="none"/><circle cx="17" cy="26" r="9.5" fill="url(#gGlass)" stroke="#9fb5cb" stroke-width="1.4"/><path d="M26,19 h8" stroke="#9fb5cb" stroke-width="1.8" stroke-linecap="round"/>' },
  { kind: 'condenser', cat: 'aux', label: '冷凝管', icon: '<rect x="4" y="12" width="32" height="9" rx="4.5" fill="#dbe9f5" stroke="#9fb5cb" stroke-width="1"/><path d="M1,16.5 h38" stroke="#cfe0ef" stroke-width="3" stroke-linecap="round"/><path d="M9,12 v-5" stroke="#9fb5cb" stroke-width="1.6"/><path d="M31,21 v5" stroke="#9fb5cb" stroke-width="1.6"/>' },
  { kind: 'tongs', cat: 'aux', label: '坩埚钳', icon: '<path d="M7,26 L27,16" stroke="#9aa3ad" stroke-width="2.6" stroke-linecap="round"/><path d="M7,10 L27,16" stroke="#9aa3ad" stroke-width="2.6" stroke-linecap="round"/><path d="M27,16 L34,13" stroke="#c8ced6" stroke-width="2" stroke-linecap="round"/><path d="M27,16 L34,19" stroke="#c8ced6" stroke-width="2" stroke-linecap="round"/>' },
  { kind: 'thermo', cat: 'aux', label: '温度计', icon: '<rect x="16" y="4" width="8" height="26" rx="4" fill="#e6f1fb" stroke="#9fb5cb" stroke-width="1.2"/><circle cx="20" cy="31" r="3.6" fill="#c9413a"/><rect x="19.2" y="14" width="1.8" height="17" fill="#d1453b"/><path d="M24,9 h3 M24,14 h2.4 M24,19 h3 M24,24 h2.4" stroke="#8fb4d2" stroke-width=".9"/>' },
  { kind: 'balance', cat: 'aux', label: '托盘天平', icon: '<rect x="6" y="26" width="28" height="7" rx="2" fill="#dbe5ef" stroke="#8fb0cc" stroke-width="1.4"/><rect x="18" y="14" width="4" height="12" fill="#cfd8e2" stroke="#8fb0cc" stroke-width="1.2"/><path d="M20,15 L8,11 M20,15 L32,11" stroke="#a9bccd" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="8" cy="10" rx="6" ry="1.8" fill="#eef4fa" stroke="#8fb0cc" stroke-width="1.1"/><ellipse cx="32" cy="10" rx="6" ry="1.8" fill="#eef4fa" stroke="#8fb0cc" stroke-width="1.1"/><rect x="10" y="27.5" width="10" height="3.6" rx="1" fill="#1d2a36"/>' },
  { kind: 'gauze', cat: 'aux', label: '石棉网', icon: '<rect x="2" y="15" width="36" height="8" rx="2" fill="#c3ccd6" stroke="#8e9aa8" stroke-width="1"/><path d="M4,18 h32 M4,20 h32" stroke="#8e9aa8" stroke-width=".7"/><path d="M10,15 v8 M20,15 v8 M30,15 v8" stroke="#8e9aa8" stroke-width=".7" opacity=".6"/>' },
  { kind: 'fsep', cat: 'vessel', label: '分液漏斗', icon: '<path d="M15,4 h10 v6 q9,5 9,15 q0,17 -14,20 q-14,-3 -14,-20 q0,-10 9,-15 z" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><path d="M20,45 v6" stroke="#8fb0cc" stroke-width="2.4"/><circle cx="20" cy="41" r="3.4" fill="#dbe9f5" stroke="#8fb0cc" stroke-width="1.2"/><path d="M8,22 q12,5 24,0 v8 q-12,5 -24,0 z" fill="#8e4bb5" opacity=".55"/><path d="M8,14 q12,4 24,0 v8 q-12,4 -24,0 z" fill="#d9b06a" opacity=".5"/>' },
  { kind: 'burette', cat: 'vessel', label: '滴定管', icon: '<path d="M16,3 h8 v29 l-4,4 l-4,-4 z" fill="none" stroke="#8fb0cc" stroke-width="1.6"/><path d="M16,14 h8 v18 l-4,4 l-4,-4 z" fill="#cbe6f7" opacity=".85"/><path d="M25,11 h5 M25,17 h4 M25,23 h5 M25,29 h4" stroke="#b9cfe2" stroke-width=".9"/><circle cx="20" cy="33" r="3" fill="#dbe9f5" stroke="#8fb0cc" stroke-width="1"/>' },
  { kind: 'cflask', cat: 'vessel', label: '容量瓶', icon: '<path d="M17,3 h6 v8 l7,9 q2,3 2,7 v12 q0,4 -4,4 h-16 q-4,0 -4,-4 v-12 q0,-4 2,-7 l7,-9 z" fill="none" stroke="#8fb0cc" stroke-width="1.6"/><path d="M12,26 q8,4 16,0 v13 q0,3 -3,3 h-10 q-3,0 -3,-3 z" fill="#cbe6f7" opacity=".8"/><path d="M15,11 h10" stroke="#ff8a8a" stroke-width="1.2"/>' },
  { kind: 'uwater', cat: 'vessel', label: '电解器（U形管）', icon: '<path d="M8,3 v15 a12,12 0 0 0 24,0 V3" fill="none" stroke="#8fb0cc" stroke-width="1.8"/><path d="M8,16 v2 a12,12 0 0 0 24,0 v-2 z" fill="#cbe6f7" opacity=".85"/><circle cx="12" cy="8.5" r="1.6" fill="#eaf4fd"/><circle cx="15.5" cy="11.5" r="1.2" fill="#eaf4fd"/><circle cx="27" cy="10" r="1.4" fill="#eaf4fd"/><rect x="5.5" y="1" width="5" height="3" rx="1" fill="#c9a97e"/><rect x="29.5" y="1" width="5" height="3" rx="1" fill="#c9a97e"/>' },
  { kind: 'pipette', cat: 'aux', label: '移液管', icon: '<path d="M18,2 h4 v12 q6,4 6,9 q0,6 -5,8 v15 l-3,3 l-3,-3 v-15 q-5,-2 -5,-8 q0,-5 6,-9 z" fill="none" stroke="#8fb0cc" stroke-width="1.5"/><path d="M17,24 q3,3 6,0 v22 l-3,3 l-3,-3 z" fill="#cbe6f7" opacity=".85"/><path d="M22,10 h5" stroke="#ff8a8a" stroke-width="1.2"/>' },
  { kind: 'electrode', cat: 'aux', label: '石墨电极', icon: '<rect x="16" y="2" width="8" height="6" rx="2" fill="#c9a227" stroke="#8a6f18" stroke-width=".8"/><rect x="14" y="6" width="12" height="34" rx="3" fill="#3b4149" stroke="#22262b" stroke-width="1.2"/><rect x="17" y="12" width="2.5" height="22" fill="#4d545d" opacity=".8"/><rect x="14" y="32" width="12" height="8" rx="3" fill="#c0562a" opacity=".8"/>' },
  { kind: 'battery', cat: 'aux', label: '直流电源', icon: '<rect x="3" y="8" width="34" height="26" rx="5" fill="#2c3a46" stroke="#5c6b7a" stroke-width="1.4"/><rect x="8" y="13" width="24" height="9" rx="2" fill="#16222c" stroke="#3d4f5e" stroke-width=".9"/><text x="20" y="21" text-anchor="middle" font-size="6" fill="#7ff0c0" font-family="monospace">6.0V</text><circle cx="11" cy="29" r="3.6" fill="#c0392b"/><circle cx="29" cy="29" r="3.6" fill="#2b3b48" stroke="#16222c" stroke-width=".9"/>' },
  { kind: 'znplate', cat: 'aux', label: '锌片', icon: '<rect x="17" y="2" width="6" height="4" rx="1.4" fill="#b9c4cf"/><path d="M14,6 h12 v28 q0,2 -6,2 q-6,0 -6,-2 z" fill="url(#gZinc)" stroke="#7f8b97" stroke-width="1"/><path d="M17,9 v23" stroke="#f2f7fc" stroke-width="1.2" opacity=".8"/>' },
  { kind: 'cuplate', cat: 'aux', label: '铜片', icon: '<rect x="17" y="2" width="6" height="4" rx="1.4" fill="#b9c4cf"/><rect x="13" y="6" width="14" height="30" rx="2" fill="url(#gCopper)" stroke="#8a4a26" stroke-width="1"/><path d="M16,10 v22" stroke="#e8a071" stroke-width="1.2" opacity=".8"/>' },
  { kind: 'saltbridge', cat: 'aux', label: '盐桥', icon: '<path d="M6,34 V16 A9,9 0 0 1 24,16 H32 A9,9 0 0 1 50,16 V34" fill="none" stroke="#cfe0ef" stroke-width="9" stroke-linecap="round" opacity=".6" transform="scale(.68)"/><path d="M6,34 V16 A9,9 0 0 1 24,16 H32 A9,9 0 0 1 50,16 V34" fill="none" stroke="#e8dfae" stroke-width="5.5" stroke-linecap="round" transform="scale(.68)"/><text x="20" y="12" font-size="6" fill="#c07f2a">KCl</text>' },
  { kind: 'galv', cat: 'aux', label: '电流表', icon: '<rect x="4" y="9" width="32" height="22" rx="4" fill="#f2f5f8" stroke="#8d98a4" stroke-width="1.4"/><path d="M10,26 A10,8 0 0 1 30,26" fill="none" stroke="#c3ccd6" stroke-width="1"/><line x1="20" y1="26" x2="13" y2="15" stroke="#c0392b" stroke-width="1.6" stroke-linecap="round"/><circle cx="20" cy="26" r="1.8" fill="#6d7885"/><text x="20" y="22" text-anchor="middle" font-size="6" fill="#5c6b7a">G</text>' }
];
const CATS = [
  { id: 'all', name: '全部' }, { id: 'vessel', name: '反应容器' }, { id: 'aux', name: '辅助器材' },
  { id: 'solid', name: '固体药品' }, { id: 'liquid', name: '液体药品' }, { id: 'gas', name: '气体药品' }
];
let chemCat = 'all', chemQ = '';
/* 模块内可变绑定的唯一写入口：外部模块不得直接给导入的 let 绑定赋值（会抛 TypeError） */
function setChemFilter(cat, q) {
  if (cat !== undefined && cat !== null) chemCat = String(cat);
  if (q !== undefined && q !== null) chemQ = String(q);
  renderChemLib();
}
const getChemFilter = () => ({ cat: chemCat, q: chemQ });
const spCat = k => SP[k].gas ? 'gas' : SP[k].s ? 'solid' : 'liquid';

/* 药品名称拼音首字母（用于 A-Z 索引） */
const SP_PY = { hcl:'X', h2so4:'X', naoh:'Q', caoh2:'C', cuso4:'L', fecl3:'L', na2co3:'T', agno3:'X',
  h2o2:'G', h2o:'Z', etoh:'J', iwater:'D', ccl4:'S', benzene:'B', litmus:'Z', phenol:'W', zn:'X', fe:'T', caco3:'D', cuo:'Y', mno2:'E', cu:'T',
  o2:'Y', co2:'E', kscn:'L', na2s2o3:'L', kmno4:'G', nahco3:'T', mg:'M', carbon:'M', sulfur:'L', redp:'H', whitep:'B',
  co:'Y',
  h2:'Q', so2:'E', mgo:'Y', fe3o4:'S', nacl:'L', sand:'H', chips:'F',
  naclaq:'L', na2so4:'L', bacl2:'L', hno3:'X', cucl2:'L', znso4:'L', kclaq:'L' };

function renderChemLib() {
  const q = chemQ.trim().toLowerCase();
  const hit = (name, extra) => !q || String(name || '').toLowerCase().includes(q) || String(extra || '').toLowerCase().includes(q);
  const tools = TOOLS.filter(t => (chemCat === 'all' || chemCat === t.cat) && hit(t.label, t.kind));
  const keys = Object.keys(SP).filter(k => !SP[k].hidden && (chemCat === 'all' || chemCat === spCat(k)) && hit(SP[k].n, SP[k].f));

  const showTools = tools.length > 0 && (chemCat === 'all' || chemCat === 'vessel' || chemCat === 'aux');
  $('#chem-tools-wrap').style.display = showTools ? '' : 'none';
  if (showTools) {
    $('#chem-tools').innerHTML = tools.map(t => `
      <div class="tool" data-kind="${t.kind}"><svg viewBox="0 0 40 36">${t.icon}</svg><span>${t.label}</span></div>`).join('');
  }
  const showSp = keys.length > 0 && chemCat !== 'vessel' && chemCat !== 'aux';
  $('#chem-reagents-wrap').style.display = showSp ? '' : 'none';
  if (showSp) {
    const useIndex = chemCat === 'all' && !q && keys.length > 4;
    const view = useIndex
      ? keys.slice().sort((a, b) => (SP_PY[a] || 'Z').localeCompare(SP_PY[b] || 'Z'))
      : keys;
    let html = '';
    if (useIndex) {
      const groups = [];
      view.forEach(k => { const g = SP_PY[k] || 'Z'; if (groups.indexOf(g) < 0) groups.push(g); });
      html += '<div class="sp-index">' + groups.map(g => `<b data-g="${g}">${g}</b>`).join('') + '</div>';
      let last = '';
      view.forEach(k => {
        const g = SP_PY[k] || 'Z';
        if (g !== last) { html += `<div class="sp-group" data-g="${g}">${g}</div>`; last = g; }
        const sp = SP[k];
        html += `<div class="reagent ${C.pick === k ? 'on' : ''}" data-sp="${k}">
          <span class="dot ${sp.s ? 'solid' : ''}" style="background:${sp.c || '#d9ecf8'}"></span>
          <span class="nm">${sp.n}</span><span class="fm">${sp.f}</span></div>`;
      });
    } else {
      html = view.map(k => {
        const sp = SP[k];
        return `<div class="reagent ${C.pick === k ? 'on' : ''}" data-sp="${k}">
          <span class="dot ${sp.s ? 'solid' : ''}" style="background:${sp.c || '#d9ecf8'}"></span>
          <span class="nm">${sp.n}</span><span class="fm">${sp.f}</span></div>`;
      }).join('');
    }
    $('#chem-reagents').innerHTML = html;
    $$('#chem-reagents .sp-index b').forEach(b => {
      b.addEventListener('click', () => {
        const t = $('#chem-reagents').querySelector(`.sp-group[data-g="${b.dataset.g}"]`);
        if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
    });
  }
  let empty = $('#chem-lib-empty');
  if (!showTools && !showSp) {
    if (!empty) {
      empty = document.createElement('div');
      empty.id = 'chem-lib-empty';
      empty.className = 'lib-empty';
      $('#chem-libbody').appendChild(empty);
    }
    empty.textContent = '没有匹配的器材或药品，换个关键词试试。';
  } else if (empty) empty.remove();
  $$('#chem-cats .lib-cat').forEach(b => b.classList.toggle('on', b.dataset.cat === chemCat));
}

function refreshPickUI() {
  $('#chem-pour-hint').classList.toggle('on', !!C.pour);
  $$('#chem-reagents .reagent').forEach(r => r.classList.toggle('on', r.dataset.sp === C.pick));
  renderChem();
}


export { CATS, SP_PY, TOOLS, chemCat, getChemFilter, refreshPickUI, renderChemLib, setChemFilter, spCat };
