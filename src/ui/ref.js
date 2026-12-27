/* ui/ref.js — 实验资料面板（原子质量/溶解性/元素周期表/规则/溶解度曲线） */
import { C } from '../chem/engine.js';
import { P } from '../phy/core.js';
import { SU, suHTML, suWire } from '../chem/solub.js';
import { MF, mfHTML, mfWire } from '../chem/massfrac.js';
import { gearHTML, gearWire } from '../phy/gear.js';
import { $ } from '../core/util.js';

/* 实验资料面板 */
const AR_LIST = [['H',1],['He',4],['C',12],['N',14],['O',16],['F',19],['Na',23],['Mg',24],['Al',27],
  ['Si',28],['P',31],['S',32],['Cl',35.5],['K',39],['Ca',40],['Mn',55],['Fe',56],['Cu',64],
  ['Zn',65],['Ag',108],['Ba',137],['I',127]];
const EL_LIST = [['H','氢'],['He','氦'],['Li','锂'],['Be','铍'],['B','硼'],['C','碳'],['N','氮'],['O','氧'],
  ['F','氟'],['Ne','氖'],['Na','钠'],['Mg','镁'],['Al','铝'],['Si','硅'],['P','磷'],['S','硫'],
  ['Cl','氯'],['Ar','氩'],['K','钾'],['Ca','钙'],['Fe','铁'],['Cu','铜'],['Zn','锌'],['Ag','银'],
  ['Ba','钡'],['I','碘']];
const SOL_ROWS = [
  ['K⁺','溶','溶','溶','溶','溶'],['Na⁺','溶','溶','溶','溶','溶'],['NH₄⁺','溶','溶','溶','溶','溶'],
  ['Ba²⁺','溶','溶','溶','不','不'],['Ca²⁺','微','溶','溶','微','不'],['Mg²⁺','不','溶','溶','溶','不'],
  ['Al³⁺','不','溶','溶','溶','—'],['Zn²⁺','不','溶','溶','溶','不'],['Fe²⁺','不','溶','溶','溶','不'],
  ['Fe³⁺','不','溶','溶','溶','—'],['Cu²⁺','不','溶','溶','溶','不'],['Ag⁺','—','溶','不','微','不']
];
const KB_HTML = {
  ar(){
    return '<table><thead><tr><th>元素</th><th>Ar</th><th>元素</th><th>Ar</th><th>元素</th><th>Ar</th></tr></thead><tbody>' +
      chunk(AR_LIST, 3).map(row => '<tr>' + row.map(c =>
        '<td>' + c[0] + '</td><td>' + c[1] + '</td>').join('') + '</tr>').join('') +
      '</tbody></table><div class="modal-note">计算相对分子质量时，用各元素相对原子质量乘以原子个数再相加；单位不写“g”。</div>';
  },
  sol(){
    return '<table><thead><tr><th>离子</th><th>OH⁻</th><th>NO₃⁻</th><th>Cl⁻</th><th>SO₄²⁻</th><th>CO₃²⁻</th></tr></thead><tbody>' +
      SOL_ROWS.map(r => '<tr>' + r.map((c, i) => i === 0 ? '<td>' + c + '</td>' :
        '<td class="' + (c === '溶' ? 'ys' : (c === '不' ? 'nys' : 'ws')) + '">' + c + '</td>').join('') + '</tr>').join('') +
      '</tbody></table><div class="modal-note">口诀：钾钠铵盐硝酸盐都可溶；盐酸盐除氯化银；硫酸盐除硫酸钡（钙银微溶）；碳酸盐只溶钾钠铵；碱只溶钾钠钡（氨水）。</div>';
  },
  el(){
    return '<div class="elbox">' + EL_LIST.map(e =>
      '<div class="el"><b>' + e[0] + '</b><span>' + e[1] + '</span></div>').join('') +
      '</div><div class="modal-note">前三周期 + 常见金属元素。序号即质子数：H 1，He 2，Li 3 … Ca 20；Fe 26、Cu 29、Zn 30、Ag 47、Ba 56、I 53。</div>';
  },
  rule(){
    return '<table><tbody>' +
      [['固体药品','用药匙或纸槽取用，“一斜、二送、三直立”；块状用镊子夹取'],
       ['液体药品','瓶塞倒放，标签朝向手心，瓶口紧挨容器口缓慢倾倒'],
       ['定量取用','用量筒量取，视线与凹液面最低处保持水平'],
       ['胶头滴管','垂直悬空滴加，不可伸入容器内，不可平放倒置'],
       ['加热','试管夹夹在距管口 1/3 处，先预热再集中加热，管口不对人'],
       ['过滤','一贴二低三靠，漏斗下端管口紧靠烧杯内壁'],
       ['安全','不用手接触药品、不尝味道、不直接闻气味；未说明用量时液体取 1~2mL']]
      .map(r => '<tr><td style="width:74px;color:#8d99a7">' + r[0] + '</td><td style="font-family:inherit">' + r[1] + '</td></tr>').join('') +
      '</tbody></table>';
  },
  /* 溶解度曲线：拖动温度看三条曲线的读数（KNO₃ 陡升 / NaCl 缓升 / Ca(OH)₂ 下降） */
  curve(){ return suHTML(); },
  /* 质量分数：配制与稀释两个计算器，输入即出 ω */
  frac(){ return mfHTML(); },
  /* 电路计算：串并联等效电阻、功率分配、两挡加热 */
  gear(){ return gearHTML(); }
};
function chunk(arr, n){
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}
function kbShow(tab){
  Array.prototype.forEach.call($('#kb-tabs').children, b =>
    b.classList.toggle('on', b.dataset.tab === tab));
  $('#kb-body').innerHTML = KB_HTML[tab] ? KB_HTML[tab]() : '';
  /* 溶解度曲线的滑块 / 快捷温度要接线，并记下"打开过"供教材实验判分 */
  if (tab === 'curve') suWire($('#kb-body'));
  if (tab === 'frac') mfWire($('#kb-body'));
  if (tab === 'gear') gearWire($('#kb-body'));
}

export { AR_LIST, EL_LIST, KB_HTML, MF, SOL_ROWS, SU, chunk, kbShow };
