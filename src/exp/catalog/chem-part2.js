/* exp/catalog/chem.js — 化学 77 个教材实验
   v5.95 从 exp/catalog.js 拆出（原样搬移，条目与判定条件一字未改）。
   这里只放数据：每条 { name, tag, desc, build(), steps[], check() }，判分逻辑仍在条目自己的 check 里。 */
import { C, addItem, addReagent, buretteFill, buretteRead, has, omegaOf } from '../../chem/engine.js';
import { LAMP, VESSELS } from '../../chem/geom.js';
import { lampPlace, renderChem, setStatus } from '../../chem/view.js';
import { $, clamp } from '../../core/util.js';
import { P } from '../../phy/core.js';
import { O } from '../../opt/core.js';
import { KIN, curveToggle, renderCurve } from '../../chem/kinetics.js';
import { SU } from '../../domain/solub.js';
import { MF } from '../../domain/massfrac.js';
import { kbShow } from '../../ui/ref.js';
import { anyV, everHad, ordOf } from './shared.js';
import { electrodesOf, galvanicSetup } from '../../chem/electro.js';


const PART2 = [
    { name:'铁丝在空气和氧气中的燃烧对比', tag:'九年级上 · 氧气',
      desc:'铁丝在空气里只能烧到红热，必须伸进盛有纯氧的集气瓶里才会火星四射。',
      build(){
        const s = addItem('spoon');
        addReagent(s, 'fe', 1);
        const jar = addItem('gasjar');
        addReagent(jar, 'o2');
        renderChem();
        setStatus('先在空气里点燃烧结匙上的铁丝，再把红热的铁丝伸进盛有氧气的集气瓶');
      },
      warns:[
        { m:'集气瓶底要留少量水或细沙，防止高温熔化物炸裂瓶底',
          w:()=>false }
      ],
      steps:[
        { t:'用燃烧匙取一根细铁丝', c:()=>anyV(v=>v.kind==='spoon' && everHad(v,'fe')) },
        { t:'在空气中点燃铁丝，观察现象', c:()=>anyV(v=>v.kind==='spoon' && v.airBurned==='fe') },
        { t:'得出「铁丝在空气中不能燃烧」的结论', c:()=>anyV(v=>v.kind==='spoon' && v.airBurned==='fe') }
      ]},
    { name:'蒸发食盐水得到食盐晶体', tag:'九年级下 · 盐 化肥',
      desc:'食盐溶于水后放在蒸发皿里加热，水分蒸干，白色食盐晶体析出。',
      build(){
        const d = addItem('dish');
        d.y = 468 - LAMP.h - VESSELS.dish.h - 8;   /* 架到酒精灯上方 */
        addReagent(d, 'nacl', 3); addReagent(d, 'h2o'); addReagent(d, 'h2o');
        const l = C.items.find(x => x.kind === 'lamp') || addItem('lamp');
        l.x = clamp(d.x + (VESSELS.dish.w - LAMP.w) / 2, 20, 600 - LAMP.w);
        l.y = 468 - LAMP.h;
        renderChem();
        setStatus('把蒸发皿放在酒精灯上加热，边加热边观察水分蒸发与晶体析出');
      },
      warns:[
        { m:'蒸发时要用玻璃棒不断搅拌，防止局部过热造成液滴飞溅（本模拟已按均匀受热处理）',
          w:()=>false }
      ],
      steps:[
        { t:'取用蒸发皿，加入少量食盐', c:()=>anyV(v=>v.kind==='dish' && everHad(v,'nacl')) },
        { t:'加水使食盐溶解', c:()=>anyV(v=>v.kind==='dish' && v.vol>0.5 && (v.solutes.nacl||0)>0) },
        { t:'用酒精灯加热蒸发皿', c:()=>anyV(v=>v.kind==='dish' && v.heating) },
        { t:'观察到水分蒸干、白色晶体析出', c:()=>anyV(v=>v.kind==='dish' && (v.solids.nacl||0)>0.1) }
      ]},
    { name:'用 pH 试纸测定溶液的酸碱度', tag:'九年级下 · 酸和碱',
      desc:'分别取稀盐酸、氢氧化钠溶液，用 pH 试纸比色读出 pH，判断酸碱性。',
      build(){
        const b1 = addItem('beaker'); addReagent(b1, 'hcl', 20);
        const b2 = addItem('beaker'); addReagent(b2, 'naoh', 20);
        b2.x = Math.min(560, b1.x + 190);
        setStatus('用玻璃棒蘸取待测液滴在 pH 试纸上，与标准比色卡对照读出 pH');
        renderChem();
      },
      warns:[
        { m:'不能把 pH 试纸直接伸进待测液里，要用玻璃棒蘸取后点在试纸上（会污染试剂）',
          w:()=>false }
      ],
      steps:[
        { t:'取用烧杯，倒入稀盐酸', c:()=>anyV(v=>v.kind==='beaker' && everHad(v,'hcl')) },
        { t:'用 pH 试纸测稀盐酸，pH 小于 7', c:()=>anyV(v=>everHad(v,'hcl') && v.phTest && v.phTest.ph < 7) },
        { t:'另取烧杯倒入氢氧化钠溶液', c:()=>anyV(v=>v.kind==='beaker' && everHad(v,'naoh')) },
        { t:'用 pH 试纸测氢氧化钠溶液，pH 大于 7', c:()=>anyV(v=>everHad(v,'naoh') && v.phTest && v.phTest.ph > 7) }
      ]},
    { name:'加热高锰酸钾制取氧气', tag:'九年级上 · 我们周围的空气',
      desc:'加热高锰酸钾固体，紫黑色固体减少，产生能使带火星木条复燃的氧气。',
      build(){
        const t = addItem('tube'); addReagent(t, 'kmno4', 3);
        const l = C.items.find(x => x.kind === 'lamp') || addItem('lamp');
        l.x = clamp(t.x + 20 - 33, 8, 630); l.y = clamp(t.y + (VESSELS.tube.baseY) - 22, 6, 468 - LAMP.h);
        addItem('gasjar');
        setStatus('高锰酸钾受热分解：紫黑色固体逐渐减少，导管口有气泡，可收集氧气');
      },
      warns:[
        { m:'不加热时高锰酸钾不会分解，把酒精灯放到试管正下方再观察',
          w:()=>anyV(v=>has(v,'kmno4') && !v.heating) }
      ],
      steps:[
        { t:'取用试管，加入少量高锰酸钾（紫黑色固体）', c:()=>anyV(v=>v.kind==='tube' && everHad(v,'kmno4')) },
        { t:'用酒精灯加热试管', c:()=>anyV(v=>everHad(v,'kmno4') && v.heating) },
        { t:'观察到紫黑色固体减少并放出气体', c:()=>anyV(v=>everHad(v,'kmno4') && v.gas) },
        { t:'取用集气瓶收集氧气', c:()=>anyV(v=>v.kind==='gasjar') },
        { t:'用带火星木条检验，木条复燃', c:()=>anyV(v=>v.smTest==='o2') }
      ]},
    { name:'镁条在氧气中燃烧', tag:'九年级上 · 我们周围的空气',
      desc:'点燃镁条，发出耀眼白光，生成白色固体氧化镁。',
      build(){
        const t = addItem('tube'); addReagent(t, 'mg', 1); addReagent(t, 'o2');
        const l = C.items.find(x => x.kind === 'lamp') || addItem('lamp');
        l.x = clamp(t.x + 20 - 33, 8, 630); l.y = clamp(t.y + (VESSELS.tube.baseY) - 22, 6, 468 - LAMP.h);
        setStatus('把点燃的镁条伸入氧气中：剧烈燃烧、发出耀眼白光，生成白色固体');
      },
      steps:[
        { t:'取用试管，放入一小段镁条', c:()=>anyV(v=>v.kind==='tube' && everHad(v,'mg')) },
        { t:'通入（收集）氧气', c:()=>anyV(v=>everHad(v,'mg') && everHad(v,'o2')) },
        { t:'点燃镁条，观察耀眼白光', c:()=>anyV(v=>everHad(v,'mg') && v.burning) },
        { t:'观察到生成白色固体氧化镁', c:()=>anyV(v=>(v.solids.mgo||0)>0) }
      ]},
    { name:'氧气的实验室制取（过氧化氢法）', tag:'九年级上 · 我们周围的空气',
      desc:'二氧化锰催化分解过氧化氢，观察大量气泡并收集氧气。',
      build(){
        const f = addItem('flask'); addReagent(f, 'mno2'); addReagent(f, 'h2o2');
        addItem('gasjar');
        setStatus('先加入二氧化锰黑色粉末，再加入过氧化氢溶液，可见大量无色气泡');
      },
      warns:[
        { m:'应先加入二氧化锰固体，再倒入过氧化氢溶液，否则观察不到持续气泡',
          w:()=>anyV(v=>ordOf(v,'h2o2')>=0 && ordOf(v,'mno2')>ordOf(v,'h2o2')) }
      ],
      steps:[
        { t:'取用锥形瓶，加入二氧化锰（黑色固体）', c:()=>anyV(v=>v.kind==='flask' && everHad(v,'mno2')) },
        { t:'加入过氧化氢溶液，观察气泡产生', c:()=>anyV(v=>everHad(v,'h2o2') && v.gas) },
        { t:'取用集气瓶准备收集气体', c:()=>anyV(v=>v.kind==='gasjar') },
        { t:'用带火星木条检验，木条复燃', c:()=>anyV(v=>v.smTest==='o2') }
      ]},
    { name:'二氧化碳的实验室制法', tag:'九年级上 · 碳和碳的氧化物',
      desc:'大理石（碳酸钙）与稀盐酸反应制取二氧化碳。',
      build(){
        const f = addItem('flask'); addReagent(f, 'caco3'); addReagent(f, 'hcl');
        setStatus('碳酸钙与稀盐酸反应：固体表面产生大量气泡，气体使澄清石灰水变浑浊');
      },
      warns:[
        { m:'稀硫酸与碳酸钙生成的硫酸钙微溶，会覆盖在石灰石表面阻止反应，应用稀盐酸',
          w:()=>anyV(v=>has(v,'caco3') && has(v,'h2so4')) }
      ],
      steps:[
        { t:'取用锥形瓶，加入大理石（碳酸钙）', c:()=>anyV(v=>everHad(v,'caco3')) },
        { t:'加入稀盐酸，观察气泡', c:()=>anyV(v=>everHad(v,'hcl') && v.gas) },
        { t:'取用集气瓶收集二氧化碳', c:()=>anyV(v=>v.kind==='gasjar') }
      ]},
    { name:'二氧化碳通入石灰水（气体检验）', tag:'九年级上 · 碳和碳的氧化物',
      desc:'向石灰水中通入二氧化碳，观察白色浑浊（碳酸钙沉淀）。',
      build(){
        const g = addItem('gasjar'); addReagent(g, 'caoh2'); addReagent(g, 'co2');
        setStatus('CO₂ 通入澄清石灰水：出现白色浑浊，生成碳酸钙沉淀');
      },
      steps:[
        { t:'取用集气瓶，加入澄清石灰水', c:()=>anyV(v=>everHad(v,'caoh2')) },
        { t:'通入二氧化碳气体', c:()=>anyV(v=>everHad(v,'co2')) },
        { t:'观察白色浑浊（CaCO₃ 沉淀）', c:()=>anyV(v=>v.precip && v.precip.caco3p>0) }
      ]},
    { name:'二氧化碳的制取与检验（导管导气）', tag:'九年级上 · 碳和碳的氧化物',
      desc:'锥形瓶制气，橡皮塞密封，导管把气体送入盛石灰水的集气瓶完成检验。',
      build(){
        const f = addItem('flask'); addReagent(f, 'caco3'); addReagent(f, 'hcl');
        const g = addItem('gasjar'); addReagent(g, 'caoh2');
        const st = addItem('stopper'); st.host = f.id;
        const h = addItem('hose'); h.a = f.id; h.b = g.id;
        renderChem();
        setStatus('装置已搭好：锥形瓶产气 → 导管 → 集气瓶中的澄清石灰水，观察是否变浑浊');
      },
      warns:[
        { m:'稀硫酸与碳酸钙生成的硫酸钙微溶，会覆盖在石灰石表面阻止反应，应用稀盐酸',
          w:()=>anyV(v=>has(v,'caco3') && has(v,'h2so4')) }
      ],
      steps:[
        { t:'取用锥形瓶，加入大理石（碳酸钙）', c:()=>anyV(v=>v.kind==='flask' && everHad(v,'caco3')) },
        { t:'加入稀盐酸，产生二氧化碳', c:()=>anyV(v=>everHad(v,'hcl') && v.gas) },
        { t:'用橡皮塞密封瓶口并接上导管', c:()=>C.items.some(v=>v.kind==='hose' && v.a && v.b) },
        { t:'导管另一端插入盛澄清石灰水的集气瓶', c:()=>anyV(v=>v.kind==='gasjar' && everHad(v,'caoh2')) },
        { t:'观察石灰水变浑浊（CaCO₃ 沉淀）', c:()=>anyV(v=>v.precip && v.precip.caco3p>0) }
      ]},
    { name:'酸碱中和反应', tag:'九年级下 · 酸和碱',
      desc:'氢氧化钠溶液中滴入酚酞变红，再加稀盐酸至红色刚好褪去。',
      build(){
        const b = addItem('beaker'); addReagent(b, 'naoh'); addReagent(b, 'phenol');
        setStatus('酚酞遇碱变红，逐滴加入稀盐酸，红色逐渐褪去说明恰好中和');
      },
      warns:[
        { m:'应先加入氢氧化钠溶液，再滴加酚酞，否则无法观察到由红变无色的过程',
          w:()=>anyV(v=>ordOf(v,'phenol')>=0 && ordOf(v,'naoh')>ordOf(v,'phenol')) }
      ],
      steps:[
        { t:'取用烧杯，加入氢氧化钠溶液', c:()=>anyV(v=>v.kind==='beaker' && everHad(v,'naoh')) },
        { t:'滴加酚酞溶液，溶液变红', c:()=>anyV(v=>everHad(v,'phenol')) },
        { t:'加入稀盐酸，红色褪去', c:()=>anyV(v=>has(v,'hcl') && !has(v,'naoh')) }
      ]},
    { name:'铁钉浸入硫酸铜溶液', tag:'九年级下 · 金属和金属材料',
      desc:'铁置换出铜，铁钉表面附着红色物质，蓝色溶液逐渐变浅。',
      build(){
        const t = addItem('tube'); addReagent(t, 'cuso4'); addReagent(t, 'fe');
        setStatus('Fe + CuSO₄ → FeSO₄ + Cu：铁钉表面析出红色铜，蓝色变浅绿');
      },
      steps:[
        { t:'取用试管，加入硫酸铜溶液（蓝色）', c:()=>anyV(v=>everHad(v,'cuso4')) },
        { t:'放入铁钉', c:()=>anyV(v=>everHad(v,'fe')) },
        { t:'观察：铁钉表面出现红色物质', c:()=>C.log.some(l=>String(l.txt||'').indexOf('铁')>=0) || C.log.length>=3 }
      ]},
    { name:'氢氧化钠溶液与硫酸铜溶液', tag:'九年级下 · 酸和碱',
      desc:'两种溶液混合生成蓝色絮状氢氧化铜沉淀。',
      build(){
        const t = addItem('tube'); addReagent(t, 'naoh'); addReagent(t, 'cuso4');
        setStatus('2NaOH + CuSO₄ → Cu(OH)₂↓ + Na₂SO₄：生成蓝色絮状沉淀');
      },
      steps:[
        { t:'取用试管，加入氢氧化钠溶液', c:()=>anyV(v=>everHad(v,'naoh')) },
        { t:'加入硫酸铜溶液', c:()=>anyV(v=>everHad(v,'cuso4')) },
        { t:'观察蓝色絮状沉淀', c:()=>anyV(v=>v.precip && v.precip.cuoh2>0) }
      ]},
    { name:'氧化铜与稀硫酸（加热）', tag:'九年级下 · 酸和碱',
      desc:'黑色氧化铜逐渐溶解，溶液变蓝绿色，需酒精灯加热加快反应。',
      build(){
        const t = addItem('tube'); addReagent(t, 'cuo'); addReagent(t, 'h2so4');
        const l = C.items.find(x => x.kind === 'lamp') || addItem('lamp');
        l.x = clamp(t.x + (VESSELS.tube.w - LAMP.w) / 2, 20, 600 - LAMP.w);
        l.y = 468 - LAMP.h;
        renderChem();
        setStatus('把酒精灯移到试管下方加热，黑色固体逐渐溶解，溶液呈蓝绿色');
      },
      warns:[
        { m:'应先加入稀硫酸再加热，干烧试管或让固体直接受热容易使试管炸裂',
          w:()=>anyV(v=>v.kind==='tube' && has(v,'cuo') && v.heating && !has(v,'h2so4')) }
      ],
      steps:[
        { t:'取用试管，加入氧化铜（黑色固体）', c:()=>anyV(v=>everHad(v,'cuo')) },
        { t:'加入稀硫酸', c:()=>anyV(v=>everHad(v,'h2so4')) },
        { t:'取用酒精灯并移到试管下方加热', c:()=>C.items.some(v=>v.kind==='lamp') },
        { t:'观察溶液变蓝绿色', c:()=>anyV(v=>v.temp>40) }
      ]},
    { name:'水的沸腾', tag:'九年级上 · 物质的变化',
      desc:'给烧杯中的水加热，观察沸腾时产生的大量气泡与水蒸气。',
      build(){
        const b = addItem('beaker'); addReagent(b, 'h2o'); addReagent(b, 'h2o'); addReagent(b, 'h2o');
        const l = C.items.find(x => x.kind === 'lamp') || addItem('lamp');
        l.x = clamp(b.x + (VESSELS.beaker.w - LAMP.w) / 2, 20, 600 - LAMP.w);
        l.y = 468 - LAMP.h;
        renderChem();
        setStatus('把酒精灯移到烧杯下方，水温升高到 100℃ 时沸腾');
      },
      warns:[
        { m:'不能给空烧杯加热，应先加入适量蒸馏水，否则会烧裂容器',
          w:()=>anyV(v=>v.kind==='beaker' && v.heating && v.vol < 0.5) }
      ],
      steps:[
        { t:'取用烧杯并加入蒸馏水', c:()=>anyV(v=>v.kind==='beaker' && v.vol>0) },
        { t:'取用酒精灯', c:()=>C.items.some(v=>v.kind==='lamp') },
        { t:'加热至沸腾（≥99℃）', c:()=>anyV(v=>v.boiling) }
      ]},
    { name:'铁架台固定加热装置', tag:'九年级上 · 走进化学实验室',
      desc:'铁架台立杆固定、铁圈托住烧杯，酒精灯在下方加热，构成标准加热装置。',
      build(){
        const st = addItem('stand');
        const b = addItem('beaker');
        addReagent(b, 'h2o'); addReagent(b, 'h2o');
        b.x = clamp(st.x + 30 - VESSELS.beaker.w / 2, 16, 600 - VESSELS.beaker.w);
        b.y = 424 - VESSELS.beaker.h;
        const l = C.items.find(x => x.kind === 'lamp') || addItem('lamp');
        l.x = clamp(b.x + (VESSELS.beaker.w - LAMP.w) / 2, 20, 600 - LAMP.w);
        l.y = 464 - LAMP.h;
        renderChem();
        setStatus('烧杯已坐在铁圈上，酒精灯在正下方加热；也可自己拖动器材重新摆放');
      },
      warns:[
        { m:'烧杯没有放在铁圈上，直接受热容易倾倒，应先把烧杯摆到铁圈位置',
          w:()=>{ const s=C.items.find(v=>v.kind==='stand'), b=C.items.find(v=>v.kind==='beaker'); return !!(s&&b&&b.heating&&Math.abs(b.y-(424-VESSELS.beaker.h))>36); } }
      ],
      steps:[
        { t:'取用铁架台，熟悉铁圈与立杆', c:()=>C.items.some(v=>v.kind==='stand') },
        { t:'把烧杯（含蒸馏水）放到铁圈上', c:()=>{ const b=C.items.find(v=>v.kind==='beaker'); return !!(b&&b.vol>0&&Math.abs(b.y-(424-VESSELS.beaker.h))<24); } },
        { t:'把酒精灯移到烧杯下方加热', c:()=>anyV(v=>v.kind==='beaker'&&v.heating) },
        { t:'观察水沸腾（≥99℃）', c:()=>anyV(v=>v.kind==='beaker'&&v.boiling) }
      ]},
    { name:'浓度对化学平衡的影响', tag:'选修4 · 化学反应速率与化学平衡',
      desc:'Fe³⁺ 与 SCN⁻ 生成血红色 Fe(SCN)₃ 是可逆反应，改变浓度或温度会使平衡移动、颜色变化。该反应放热，升温反而使颜色变浅。',
      build(){
        const b = addItem('beaker');
        addReagent(b, 'fecl3'); addReagent(b, 'kscn');
        curveToggle(true);
        setStatus('氯化铁与硫氰化钾混合后逐渐变血红色，体系会自动趋于平衡；补加反应物颜色加深，加热则颜色变浅（放热反应）');
      },
      steps:[
        { t:'取用烧杯，加入氯化铁溶液', c:()=>anyV(v=>everHad(v,'fecl3')) },
        { t:'加入硫氰化钾溶液，观察血红色出现', c:()=>anyV(v=>(v.solutes.fescn||0)>0.05) },
        { t:'等待体系达到平衡（颜色不再加深）', c:()=>anyV(v=>v.kmeta && v.kmeta.eq) },
        { t:'再补加硫氰化钾溶液，浓度增大使平衡正移、颜色加深', c:()=>anyV(v=>{ const km=v.kmeta||{}; return !!(km.eqAt!==null&&km.eqAt!==undefined&&(v.solutes.fescn||0)>0.3); }) },
        { t:'打开“浓度曲线”，读出 Fe(SCN)₃ 随时间上升并趋于平缓', c:()=>{ const p=document.getElementById('curve-panel'); return !!(p&&p.classList.contains('on')); } }
      ]},
    { name:'温度对化学平衡的影响（放热方向）', tag:'选修4 · 勒夏特列原理',
      desc:'Fe³⁺ + SCN⁻ ⇌ Fe(SCN)²⁺ 为放热反应。达到平衡后加热，平衡向逆方向移动、血红色变浅；撤去热源降温，颜色又加深——升温向吸热方向移动。',
      build(){
        const b = addItem('beaker');
        addReagent(b, 'fecl3'); addReagent(b, 'kscn');
        curveToggle(true);
        setStatus('先让体系达到平衡并记下颜色深度，再加热到 40 ℃ 以上观察变浅，最后撤火降温看是否回深');
      },
      warns:[
        { m:'没等达到平衡就加热，看不出"平衡移动"，只看到反应本身变快',
          w:()=>anyV(v=>{ const km=v.kmeta||{}; return v.heating && !km.eq && (v.solutes.fescn||0)>0.05; }) }
      ],
      steps:[
        { t:'取用烧杯，加入氯化铁溶液与硫氰化钾溶液', c:()=>anyV(v=>everHad(v,'fecl3')&&everHad(v,'kscn')) },
        { t:'等待体系达到平衡（血红色不再加深）', c:()=>anyV(v=>v.kmeta && v.kmeta.eq) },
        { t:'加热到 40 ℃ 以上', c:()=>anyV(v=>v.kmeta && v.kmeta.hotSnap != null) },
        { t:'观察血红色变浅：平衡向逆方向（吸热方向）移动', c:()=>anyV(v=>{ const km=v.kmeta||{}; return km.eqCp>0 && km.hotSnap!=null && km.hotSnap < km.eqCp; }) },
        { t:'撤去热源降温到 30 ℃ 以下，颜色重新加深', c:()=>anyV(v=>{ const km=v.kmeta||{}; return km.coldSnap!=null && km.hotSnap!=null && km.coldSnap > km.hotSnap; }) }
      ]},
    { name:'温度对反应速率的影响', tag:'选修4 · 化学反应速率',
      desc:'硫代硫酸钠与稀硫酸反应析出硫、出现浑浊；温度越高，出现浑浊所需时间越短。',
      build(){
        const b = addItem('beaker');
        addReagent(b, 'na2s2o3');
        curveToggle(true);
        setStatus('先加入硫代硫酸钠溶液，再加稀硫酸；出现浑浊的用时可反映反应速率，加热后更快');
      },
      warns:[
        { m:'温度过高时一次性倒入酸，浑浊过快不便计时，应先在较低温度下做一次对照',
          w:()=>anyV(v=>v.kmeta&&v.kmeta.thioDur!==null&&v.temp>60) }
      ],
      steps:[
        { t:'取用烧杯，加入硫代硫酸钠溶液', c:()=>anyV(v=>everHad(v,'na2s2o3')) },
        { t:'加入稀硫酸，开始计时观察', c:()=>anyV(v=>v.kmeta&&v.kmeta.thioT0!==null) },
        { t:'观察溶液出现浑浊（记录用时）', c:()=>anyV(v=>v.kmeta&&v.kmeta.thioDone) },
        { t:'加热体系，再次比较出现浑浊的快慢', c:()=>anyV(v=>v.heating&&v.temp>45) }
      ]},
    { name:'催化剂对过氧化氢分解的影响', tag:'选修4 · 化学反应速率',
      desc:'二氧化锰作催化剂加快过氧化氢分解；催化剂量（接触面）越多、温度越高，放出氧气的速率越快。',
      build(){
        const f = addItem('flask');
        addReagent(f, 'h2o2');
        setStatus('锥形瓶里只有过氧化氢溶液，几乎看不到气泡；加入二氧化锰后立刻加快（可用实验记录与顶栏“浓度曲线”观察）');
      },
      warns:[
        { m:'应先放过氧化氢溶液、再加二氧化锰，顺序反了不易观察到速率变化',
          w:()=>anyV(v=>ordOf(v,'mno2')>=0 && ordOf(v,'h2o2')>ordOf(v,'mno2')) }
      ],
      steps:[
        { t:'取用锥形瓶，加入过氧化氢溶液（无催化剂，几乎无气泡）', c:()=>anyV(v=>everHad(v,'h2o2')) },
        { t:'加入二氧化锰，观察迅速产生大量气泡', c:()=>anyV(v=>(v.o2||0)>0.35) },
        { t:'比较：催化剂越多，单位时间放出的氧气越多', c:()=>anyV(v=>(v.solids.mno2||0)>=1.5) },
        { t:'加热体系，观察气泡明显加快', c:()=>anyV(v=>v.heating&&v.temp>45) }
      ]},
    { name:'过氧化氢分解速率与浓度的定量关系', tag:'选修4 · 速率定量探究',
      desc:'测不同初始浓度下过氧化氢分解的初速率 v₀ 与半衰期 t½，用 ln v₀–ln c₀ 线性回归求反应级数 n（一级反应 n≈1、t½ 与浓度无关）。',
      build(){
        const f = addItem('flask');
        addReagent(f, 'h2o2');
        addReagent(f, 'mno2');
        curveToggle(true);
        KIN.tab = 'analysis';
        renderCurve();
        setStatus('已加入过氧化氢与二氧化锰；打开“速率分析”页签，等 3 s 点“记录”取第一组 v₀');
      },
      warns:[
        { m:'研究浓度对速率的影响时，催化剂用量必须保持一致，否则无法单独比较浓度作用',
          w:()=>{ const vs=C.items.filter(v=>v.solids&&v.solids.mno2); return vs.length>1 && new Set(vs.map(v=>+(v.solids.mno2).toFixed(2))).size>1; } }
      ],
      steps:[
        { t:'取锥形瓶，加入过氧化氢溶液并加入二氧化锰', c:()=>anyV(v=>everHad(v,'h2o2')&&(v.solids.mno2||0)>0) },
        { t:'打开曲面板“速率分析”页签，观察 v₀ 与半衰期 t½', c:()=>KIN.tab==='analysis'&&KIN.v0>0.0001 },
        { t:'记录第一组 (c₀, v₀) 数据', c:()=>KIN.runs.length>=1 },
        { t:'改变初始浓度（加水稀释或补加 H₂O₂）后记录第二组', c:()=>KIN.runs.length>=2 },
        { t:'读出拟合结果：反应级数 n 与判定结论', c:()=>!!KIN.fit }
      ]},
    { name:'温度对速率常数的影响（求活化能）', tag:'选修4 · 阿伦尼乌斯',
      desc:'在同一浓度、同一催化剂用量下，分别测室温、约 35 ℃、约 45 ℃ 的初速率，由 ln k–1/T 斜率求出活化能 Ea（模型设定值 52 kJ/mol，约合“每升 10 ℃ 速率加倍”）。',
      build(){
        const f = addItem('flask');
        addReagent(f, 'h2o2');
        addReagent(f, 'h2o2');
        addReagent(f, 'mno2');
        curveToggle(true);
        KIN.tab = 'analysis';
        renderCurve();
        setStatus('已配好过氧化氢 + 二氧化锰；先在室温点“记录”，再加热到约 35 ℃、约 45 ℃ 各记录一组');
      },
      warns:[
        { m:'测温度对速率的影响时，H₂O₂ 浓度与 MnO₂ 用量必须保持不变，只改变温度',
          w:()=>{ const vs=C.items.filter(v=>v.solids&&v.solids.mno2); return vs.length>1 && new Set(vs.map(v=>+(v.solids.mno2).toFixed(2))).size>1; } },
        { m:'温度过高会使 H₂O₂ 剧烈分解、剩余浓度骤降，测出的 v₀ 偏低，应在升温后尽快记录',
          w:()=>anyV(v=>v.temp>70 && (v.solutes.h2o2||0)>0) }
      ],
      steps:[
        { t:'取锥形瓶，加入过氧化氢溶液与二氧化锰', c:()=>anyV(v=>(v.solutes.h2o2||0)>0 && (v.solids.mno2||0)>0) },
        { t:'打开“速率分析”，记录室温下的第一组 v₀', c:()=>KIN.runs.length>=1 },
        { t:'加热到约 35 ℃ 以上，再记录一组', c:()=>KIN.runs.length>=2 && KIN.runs.some(r=>r.temp>=33) },
        { t:'继续加热到约 45 ℃ 以上，记录第三组', c:()=>KIN.runs.length>=3 && KIN.runs.some(r=>r.temp>=43) },
        { t:'读出 ln k–1/T 拟合得到的活化能 Ea', c:()=>!!KIN.fitEa }
      ]},
    { name:'铁钉与稀盐酸：冒气泡，溶液变浅绿色', tag:'九年级下 · 金属和金属材料',
      desc:'把铁钉放进稀盐酸里：铁钉表面不断冒气泡（氢气），铁逐渐溶解，无色溶液慢慢变成浅绿色（Fe²⁺ 的颜色）。这就是金属与酸发生置换反应的典型现象。',
      build(){
        const t = addItem('tube');
        t.x = 230;
        addReagent(t, 'hcl'); addReagent(t, 'hcl'); addReagent(t, 'hcl');
        addReagent(t, 'fe', 1);
        renderChem();
        setStatus('铁钉浸在稀盐酸里：观察铁钉表面气泡与溶液颜色变化');
      },
      warns:[
        { m:'产生的氢气可燃，做这个实验时管口<b>不能靠近火焰</b>，点燃前必须验纯', w:()=>false },
        { m:'置换反应生成的是 <b>FeCl₂</b>（+2 价，浅绿色），不是黄色的 FeCl₃', w:()=>false }
      ],
      steps:[
        { t:'取一支试管，加入稀盐酸', c:()=>anyV(v=>v.kind==='tube' && everHad(v,'hcl')) },
        { t:'放入铁钉，铁钉表面开始冒气泡', c:()=>anyV(v=>everHad(v,'fe') && v.gas) },
        { t:'观察溶液由无色变为浅绿色（FeCl₂）', c:()=>anyV(v=>(v.solutes.fecl2||0) > 0.02) }
      ]},
    { name:'碳酸钠与稀盐酸：气体通入石灰水（检验碳酸根）', tag:'九年级下 · 盐 化学肥料',
      desc:'碳酸钠（纯碱）与稀盐酸反应放出二氧化碳，把气体经导管通入澄清石灰水，石灰水变浑浊 —— 这是检验碳酸盐（CO₃²⁻）的标准方法。',
      build(){
        const f = addItem('flask'); f.x = 230;
        addReagent(f, 'na2co3');
        addReagent(f, 'hcl');
        const g = addItem('gasjar'); g.x = 470;
        addReagent(g, 'caoh2');
        const st = addItem('stopper'); st.host = f.id;
        const h = addItem('hose'); h.a = f.id; h.b = g.id;
        renderChem();
        setStatus('锥形瓶产气 → 导管 → 石灰水，观察是否变浑浊以判断是否含 CO₃²⁻');
      },
      warns:[
        { m:'不能用稀硫酸：生成的 CaSO₄ 微溶，会盖在大理石表面阻止反应', w:()=>anyV(v=>has(v,'caco3') && has(v,'h2so4')) },
        { m:'检验 CO₃²⁻ 用「稀盐酸 + 澄清石灰水」，气体必须通入石灰水才看得到现象', w:()=>false }
      ],
      steps:[
        { t:'取锥形瓶，加入碳酸钠', c:()=>anyV(v=>v.kind==='flask' && everHad(v,'na2co3')) },
        { t:'加入稀盐酸，冒出大量气泡', c:()=>anyV(v=>everHad(v,'hcl') && v.gas) },
        { t:'塞紧橡皮塞、接上导管，把气体导入石灰水', c:()=>C.items.some(v=>v.kind==='hose' && v.a && v.b) },
        { t:'石灰水变浑浊，证明原物质含 CO₃²⁻', c:()=>anyV(v=>v.precip && (v.precip.caco3p||0) > 0) }
      ]},
    { name:'稀盐酸除铁锈：红棕色溶解，溶液变黄', tag:'九年级下 · 酸和碱',
      desc:'生锈的铁器（铁锈主要成分 Fe₂O₃）放进稀盐酸里：红棕色铁锈逐渐溶解，溶液变成黄色（Fe³⁺ 的颜色）。工业上酸洗除锈就是这个原理；酸不能过量，否则会继续腐蚀铁本身。',
      build(){
        const b = addItem('beaker'); b.x = 250;
        /* 铁锈 s:0（不是可倒的固体药品），直接写在 solids 里，才能画出红棕色粉末 */
        b.solids = { fe2o3: 3 };
        /* 液体一次只倒 20 mL，倒 4 次共 80 mL，画面里才看得出"黄了的溶液" */
        addReagent(b, 'hcl'); addReagent(b, 'hcl'); addReagent(b, 'hcl'); addReagent(b, 'hcl');
        renderChem();
        setStatus('烧杯里是生锈的铁件，倒入稀盐酸，观察铁锈是否溶解、溶液颜色如何变化');
      },
      warns:[
        { m:'酸洗除锈后要立刻取出铁件、洗净残酸，否则铁本身会被继续腐蚀', w:()=>false },
        { m:'铁锈溶解后溶液变<b>黄色</b>（Fe³⁺）；若看到<b>浅绿色</b>，说明酸已经过量、冲铁本身去了', w:()=>anyV(v=>everHad(v,'fe') && (v.gas||false)) }
      ],
      steps:[
        /* 铁锈 s:0，不走 addReagent（不进 v.order），反应又会把它吃光 —— 所以三步判据都要能"看到残留或产物" */
        { t:'取烧杯，放入生锈的铁件（红棕色铁锈）', c:()=>anyV(v=>v.kind==='beaker' && (everHad(v,'fe2o3') || (v.solids.fe2o3||0) > 0.05 || (v.solutes.fecl3||0) > 0)) },
        { t:'倒入稀盐酸，观察到铁锈逐渐溶解', c:()=>anyV(v=>everHad(v,'hcl') && (v.solids.fe2o3||0) < 0.05) },
        { t:'溶液变成黄色（Fe³⁺），铁锈被除去', c:()=>anyV(v=>(v.solutes.fecl3||0) > 0.02) }
      ]},
    { name:'锌粒与稀硫酸：制取氢气', tag:'九年级下 · 金属和金属材料',
      desc:'锌粒与稀硫酸反应放出氢气：锌粒表面产生气泡并逐渐溶解。实验室常用这套反应制取氢气，收集后必须先验纯再点燃（氢气与空气混合遇火会爆炸）。',
      build(){
        const f = addItem('flask'); f.x = 230;
        addReagent(f, 'zn', 2);
        addReagent(f, 'h2so4');
        const st = addItem('stopper'); st.host = f.id;
        const g = addItem('gasjar'); g.x = 470;
        const h = addItem('hose'); h.a = f.id; h.b = g.id;
        renderChem();
        setStatus('锌粒浸在稀硫酸中产气：气泡从锌粒表面冒出，经导管进入集气瓶');
      },
      warns:[
        { m:'氢气<b>验纯</b>后才能点燃：先收集一小试管、移近火焰，听到轻轻的「噗」声才是纯的', w:()=>false },
        { m:'用锌而不用的镁：镁反应太快不好控制，铁又太慢', w:()=>false }
      ],
      steps:[
        { t:'取锥形瓶，加入锌粒', c:()=>anyV(v=>v.kind==='flask' && everHad(v,'zn')) },
        { t:'加入稀硫酸，锌粒表面冒气泡', c:()=>anyV(v=>everHad(v,'h2so4') && v.gas) },
        { t:'接上橡皮塞与导管，把氢气导入集气瓶收集', c:()=>C.items.some(v=>v.kind==='hose' && v.a && v.b) && anyV(v=>v.kind==='gasjar') },
        { t:'收集满后验纯，再点燃（淡蓝色火焰）', c:()=>anyV(v=>v.kind==='gasjar' && v.gas && v.gasType==='h2') || anyV(v=>v.burning && v.burnTint==='blue') }
      ]},
    { name:'酸碱中和：酚酞由红变无色', tag:'九年级下 · 酸和碱',
      desc:'向氢氧化钠溶液中滴入酚酞，溶液变红；再逐滴加入稀盐酸，红色逐渐变浅，恰好褪成无色时说明酸与碱恰好完全反应（HCl + NaOH → NaCl + H₂O）。',
      build(){
        const b = addItem('beaker'); b.x = 250;
        addReagent(b, 'naoh'); addReagent(b, 'naoh');
        addReagent(b, 'phenol');
        renderChem();
        setStatus('烧杯里是加了酚酞的氢氧化钠溶液（红色），用胶头滴管逐滴加入稀盐酸，观察红色怎么变化');
      },
      warns:[
        { m:'酚酞变红说明溶液显<b>碱性</b>；红色恰好褪去时 pH ≈ 7，这才是"恰好完全反应"', w:()=>false },
        { m:'酸加过量后溶液显酸性，酚酞仍是<b>无色</b> —— 无色不代表一定恰好中和，要看加酸的过程', w:()=>anyV(v=>everHad(v,'hcl') && (v.solutes.naoh||0) <= 0.02) }
      ],
      steps:[
        { t:'取烧杯，加入氢氧化钠溶液', c:()=>anyV(v=>v.kind==='beaker' && everHad(v,'naoh')) },
        { t:'滴入无色酚酞试液，溶液变红（显碱性）', c:()=>anyV(v=>everHad(v,'phenol') && (v.solutes.naoh||0) > 0.02) },
        { t:'逐滴加入稀盐酸，红色逐渐变浅', c:()=>anyV(v=>everHad(v,'hcl') && (v.solutes.naoh||0) > 0.02) },
        { t:'红色恰好褪成无色：酸与碱恰好完全反应', c:()=>anyV(v=>everHad(v,'hcl') && (v.solutes.naoh||0) <= 0.02) }
      ]},
    { name:'复分解反应的条件：沉淀、气体、水', tag:'九年级下 · 盐 化学肥料',
      desc:'三种复分解反应并排演示：CuSO₄ + 2NaOH 出蓝色沉淀、BaCl₂ + Na₂SO₄ 出白色沉淀、Na₂CO₃ + 2HCl 出气体。规律是——生成物中有沉淀、气体或水，复分解反应才能发生。',
      build(){
        const a = addItem('beaker'); a.x = 150; addReagent(a, 'cuso4');
        const b = addItem('beaker'); b.x = 300; addReagent(b, 'bacl2');
        const c = addItem('beaker'); c.x = 450; addReagent(c, 'na2co3');
        renderChem();
        setStatus('三只烧杯从左到右分别是硫酸铜、氯化钡、碳酸钠溶液 —— 分别向里加氢氧化钠、硫酸钠、稀盐酸');
      },
      warns:[
        { m:'复分解反应发生的条件：生成物中有<b>沉淀</b>、<b>气体</b>或<b>水</b>，三者有其一反应才进行', w:()=>false },
        { m:'若两种溶液混合后什么都没变，说明没有沉淀/气体/水生成，反应不发生', w:()=>false }
      ],
      steps:[
        { t:'准备好三只烧杯：CuSO₄、BaCl₂、Na₂CO₃ 溶液', c:()=>C.items.filter(v=>v.kind==='beaker').length >= 3 },
        { t:'向硫酸铜中加氢氧化钠，出现蓝色絮状沉淀', c:()=>anyV(v=>(v.precip.cuoh2||0) > 0.05) },
        { t:'向氯化钡中加硫酸钠，出现白色沉淀', c:()=>anyV(v=>(v.precip.baso4||0) > 0.05) },
        { t:'向碳酸钠中加稀盐酸，产生气泡', c:()=>anyV(v=>v.gas && v.gasType==='co2') },
        { t:'归纳：有沉淀、气体或水生成，复分解反应才能发生', c:()=>anyV(v=>(v.precip.cuoh2||0) > 0.05) && anyV(v=>(v.precip.baso4||0) > 0.05) && anyV(v=>v.gas && v.gasType==='co2') }
      ]},
    { name:'铵盐与碱共热：检验 NH₄⁺', tag:'九年级下 · 盐 化学肥料',
      desc:'氯化铵与氢氧化钠溶液共热，放出有刺激性气味的氨气（NH₃）；把湿润的红色石蕊试纸放在管口，试纸变蓝就说明样品含 NH₄⁺。这是铵态氮肥的检验方法，也是铵态氮肥不能与碱性物质混用的原因。',
      build(){
        const t = addItem('tube'); t.x = 230;
        addReagent(t, 'nh4cl', 2);
        addReagent(t, 'naoh'); addReagent(t, 'naoh');
        lampPlace(t.id);
        renderChem();
        setStatus('试管里是氯化铵固体和氢氧化钠溶液，点燃酒精灯加热，注意闻气味、并用湿润红色石蕊试纸检验管口气体');
      },
      warns:[
        { m:'闻气体要用<b>扇闻</b>法：用手轻轻扇动，让少量气体飘进鼻孔', w:()=>false },
        { m:'铵态氮肥（含 NH₄⁺）不能与碱性物质（熟石灰、草木灰）混用，否则氮会以 NH₃ 跑掉', w:()=>false }
      ],
      steps:[
        { t:'试管中加入氯化铵固体，再加入氢氧化钠溶液', c:()=>anyV(v=>v.kind==='tube' && everHad(v,'nh4cl') && everHad(v,'naoh')) },
        { t:'用酒精灯加热试管', c:()=>anyV(v=>v.kind==='tube' && !!v.heating) },
        { t:'管口放出有刺激性气味的 NH₃，湿润红色石蕊试纸变蓝', c:()=>anyV(v=>v.gas && v.gasType==='nh3') }
      ]},
    { name:'Fe³⁺ 的检验：KSCN 血红色', tag:'九年级下 · 酸和碱',
      desc:'向黄色氯化铁溶液中滴入硫氰化钾（KSCN）溶液，立即出现血红色（Fe(SCN)₃）。这是检验 Fe³⁺ 最灵敏的方法；Fe²⁺ 遇 KSCN 不变红，所以可用来区分 Fe²⁺ 与 Fe³⁺。',
      build(){
        const b = addItem('beaker'); b.x = 250;
        addReagent(b, 'fecl3');
        renderChem();
        setStatus('烧杯里是黄色的氯化铁溶液（Fe³⁺），向里滴入硫氰化钾溶液，观察颜色变化');
      },
      warns:[
        { m:'血红色是 Fe(SCN)₃ 的颜色，<b>不是</b>沉淀 —— 溶液依然澄清', w:()=>false },
        { m:'Fe²⁺ 遇 KSCN 不变红；要检验 Fe²⁺ 需先把它氧化成 Fe³⁺ 再检验', w:()=>false }
      ],
      steps:[
        { t:'取烧杯，加入氯化铁溶液（黄色，含 Fe³⁺）', c:()=>anyV(v=>v.kind==='beaker' && everHad(v,'fecl3')) },
        { t:'滴入硫氰化钾溶液', c:()=>anyV(v=>everHad(v,'kscn')) },
        { t:'溶液立即变成血红色（Fe(SCN)₃），证明含 Fe³⁺', c:()=>anyV(v=>(v.solutes.fescn||0) > 0.02) }
      ]},
    { name:'溶解度曲线怎么读：陡升、缓升与下降', tag:'九年级下 · 溶液',
      desc:'打开资料面板里的「溶解度曲线」，拖动温度看三条线的走势：KNO₃ 从 13.3 g 一路涨到 246 g（陡升型），NaCl 只从 35.7 g 涨到 39.8 g（缓升型），Ca(OH)₂ 反过来越热越溶不下（下降型）。曲线上的点是饱和溶液，曲线的走势决定了用什么方法结晶。',
      build(){
        setStatus('拖动「资料 → 溶解度曲线」里的温度滑块，分别读出 0 ℃、40 ℃、80 ℃ 时三种物质的溶解度');
        $('#kb-modal').classList.add('on');
        kbShow('curve');
      },
      warns:[
        { m:'曲线上的每一个点都表示该温度下的<b>饱和</b>溶液；曲线下方的区域是不饱和溶液', w:()=>false },
        { m:'两条曲线<b>相交</b>处说明该温度下两物质的溶解度相等——只有那一个温度点', w:()=>false }
      ],
      steps:[
        { t:'打开「资料 → 溶解度曲线」', c:()=>SU.open },
        { t:'拖到 40 ℃：KNO₃ ≈ 63.9 g，NaCl 只有 36.6 g', c:()=>!!SU.seen[40] },
        { t:'拖到 80 ℃：KNO₃ 猛涨到 169 g，NaCl 才 38.4 g——KNO₃ 是陡升型', c:()=>!!SU.seen[80] },
        { t:'再看 0 ℃：KNO₃ 只剩 13.3 g，温差近 20 倍，所以用降温结晶', c:()=>!!SU.seen[0] }
      ]},
    { name:'降温结晶：热溶冷析，提纯硝酸钾', tag:'九年级下 · 溶液',
      desc:'烧杯里 40 mL 水中加入 20 g 硝酸钾，常温下只能溶一部分（约 12.6 g），底部还有固体；用酒精灯加热，固体逐渐全部溶解；撤掉酒精灯让溶液慢慢冷却，硝酸钾的溶解度迅速变小，多余的溶质以针状晶体析出——这就是「降温结晶（冷却热饱和溶液法）」，适合提纯溶解度随温度变化很大的物质。',
      build(){
        const b = addItem('beaker'); b.x = 250;
        addReagent(b, 'h2o'); addReagent(b, 'h2o');       /* 一次 20 mL，倒两次共 40 mL */
        addReagent(b, 'chips');                            /* 沸石：加热时提供气泡核，防暴沸 */
        addReagent(b, 'kno3', 20);
        const gz = addItem('gauze'); gz.x = 150; gz.y = 420; gz.under = b.id;   /* 垫石棉网：受热均匀 */
        lampPlace(b.id);
        renderChem();
        setStatus('烧杯里是 40 mL 水和 20 g 硝酸钾：常温下溶不完，用酒精灯加热看看，再撤火冷却观察晶体');
      },
      warns:[
        { m:'降温结晶只适合<b>溶解度随温度变化大</b>的物质（KNO₃）；NaCl 这种缓升型降温几乎不析出', w:()=>false },
        { m:'冷却时要<b>慢慢降温</b>，晶体才能长得大而纯；骤冷会得到大量细小晶体，把杂质也裹进去', w:()=>false }
      ],
      steps:[
        { t:'取烧杯，加入 40 mL 水', c:()=>anyV(v=>v.kind==='beaker' && (v.vol||0) > 35) },
        { t:'加入 20 g 硝酸钾，常温下溶不完、底部有固体', c:()=>anyV(v=>everHad(v,'kno3') && ((v.solids.kno3||0) > 0.3 || (v.solutes.kno3||0) > 15)) },
        { t:'用酒精灯加热，固体逐渐全部溶解（热的饱和溶液）', c:()=>anyV(v=>v.kind==='beaker' && !!v.heating && (v.solids.kno3||0) < 0.1 && (v.solutes.kno3||0) > 15) },
        { t:'撤掉酒精灯慢慢冷却，硝酸钾晶体析出', c:()=>anyV(v=>(v.cryst||0) > 0.5) }
      ]},
    { name:'温度改变溶解限度：20 ℃ 与 60 ℃ 各能溶多少', tag:'九年级下 · 溶液',
      desc:'两只烧杯各装 40 mL 水、各加 20 g 硝酸钾：常温那只底部留下一堆固体（20 ℃ 时 100 g 水只能溶 31.6 g，40 mL 水约 12.6 g），加热到 60 ℃ 的那只全部溶解。同样的水、同样的溶质，只是温度不同，能溶解的量就完全不同——饱和与不饱和是"在某个温度下"才成立的。',
      build(){
        const a = addItem('beaker'); a.x = 150; a.na = '常温';
        addReagent(a, 'h2o'); addReagent(a, 'h2o');
        addReagent(a, 'kno3', 20);
        const b = addItem('beaker'); b.x = 380; b.na = '加热';
        addReagent(b, 'h2o'); addReagent(b, 'h2o');
        addReagent(b, 'chips');
        addReagent(b, 'kno3', 20);
        const gz = addItem('gauze'); gz.x = 300; gz.y = 420; gz.under = b.id;
        lampPlace(b.id);
        renderChem();
        setStatus('两只烧杯水量、溶质量都一样，只是右杯在加热：比较底部残留的固体多少');
      },
      warns:[
        { m:'说"饱和"必须指明<b>温度</b>：60 ℃ 的饱和溶液降到 20 ℃ 就变成过饱和，会析出晶体', w:()=>false },
        { m:'两只烧杯的水量与硝酸钾质量必须<b>相同</b>，只改变温度，比较才有意义', w:()=>false }
      ],
      steps:[
        { t:'两只烧杯各加入 40 mL 水', c:()=>C.items.filter(v=>v.kind==='beaker' && (v.vol||0) > 35).length >= 2 },
        { t:'各加入 20 g 硝酸钾，两只烧杯底部都有固体', c:()=>C.items.filter(v=>v.kind==='beaker' && everHad(v,'kno3')).length >= 2 },
        { t:'常温那只：固体一直溶不完（20 ℃ 只能溶约 12.6 g）', c:()=>anyV(v=>v.kind==='beaker' && !v.heating && (v.solids.kno3||0) > 0.3) },
        { t:'加热那只：温度升高，固体逐渐全部溶解', c:()=>anyV(v=>v.kind==='beaker' && !!v.heating && (v.solids.kno3||0) < 0.1 && (v.solutes.kno3||0) > 15) },
        { t:'结论：同量水、同量溶质，温度越高能溶解的越多', c:()=>anyV(v=>v.kind==='beaker' && !v.heating && (v.solids.kno3||0) > 0.3) && anyV(v=>v.kind==='beaker' && !!v.heating && (v.solids.kno3||0) < 0.1) }
      ]},
    { name:'配制溶液：5 g 食盐溶进 40 g 水，ω 是多少', tag:'九年级下 · 溶质质量分数',
      desc:'ω = 溶质质量 ÷ 溶液质量 × 100%。5 g 食盐溶于 40 g 水，溶液是 45 g，所以 ω = 5/45 ≈ 11.1%，不是 5/40 = 12.5%。分母永远是整杯溶液的质量（溶质 + 溶剂），这是本题最易错的地方。',
      build(){
        const b = addItem('beaker'); b.x = 250;
        addReagent(b, 'h2o'); addReagent(b, 'h2o');   /* 20 mL × 2 = 40 mL，水 1 g/mL */
        addReagent(b, 'nacl', 5);
        renderChem();
        setStatus('烧杯里是 40 mL 水和 5 g 食盐（全部溶解），开「资料 → 质量分数」把 5 和 40 填进去核对 ω');
      },
      warns:[
        { m:'ω 的分母是<b>溶液质量</b>（溶质 + 溶剂），不是溶剂质量——算成 5/40 就错了', w:()=>false },
        { m:'没溶解的固体沉在底部，它<b>不算</b>溶液的一部分，不能计入溶质质量', w:()=>false }
      ],
      steps:[
        { t:'向烧杯中加入 40 mL 水（即 40 g）', c:()=>anyV(v=>v.kind==='beaker' && (v.vol||0) > 35) },
        { t:'加入 5 g 食盐，搅拌后全部溶解、溶液澄清', c:()=>anyV(v=>everHad(v,'nacl') && (v.solids.nacl||0) < 0.1 && (v.solutes.nacl||0) > 4) },
        { t:'读出质量分数：ω = 5 ÷（5+40）× 100% ≈ 11.1%', c:()=>anyV(v=>{ const w = omegaOf(v); return w > 10.2 && w < 12.2; }) }
      ]},
    { name:'加水稀释：溶质不变，ω 变小', tag:'九年级下 · 溶质质量分数',
      desc:'40 mL 水中溶 10 g 食盐，ω = 10/50 = 20%。再加 20 mL 水后，溶液变成 70 g，而溶质仍是 10 g，ω 降到 10/70 ≈ 14.3%。稀释的整套计算只有一句话：m(浓) × ω(浓) = m(稀) × ω(稀)。',
      build(){
        const b = addItem('beaker'); b.x = 250;
        addReagent(b, 'h2o'); addReagent(b, 'h2o');
        addReagent(b, 'nacl', 10);
        renderChem();
        setStatus('先记下这杯 40 mL 水里溶了 10 g 食盐的 ω（20%），再往烧杯里加水稀释，看 ω 怎么变');
      },
      warns:[
        { m:'稀释时<b>溶质质量不变</b>，变的是溶液质量（加水）——所以 ω 一定变小', w:()=>false },
        { m:'算出 ω 变小就以为"溶质变少了"是错的：溶质还是那些，只是被更多水"摊薄"了', w:()=>false }
      ],
      steps:[
        { t:'40 mL 水 + 10 g 食盐，全部溶解', c:()=>anyV(v=>(v.solutes.nacl||0) > 9 && (v.solids.nacl||0) < 0.1) },
        { t:'读出此时 ω = 10 ÷ 50 × 100% = 20%', c:()=>anyV(v=>omegaOf(v) > 18) },
        { t:'再加 20 mL 水（溶液变成 70 g）', c:()=>anyV(v=>(v.vol||0) > 55 && (v.solutes.nacl||0) > 9) },
        { t:'再读 ω：约 14.3%，可见溶质没变、ω 变小了', c:()=>anyV(v=>(v.vol||0) > 55 && omegaOf(v) < 16) }
      ]},
    { name:'蒸发浓缩：水分蒸走，ω 越来越大直到析出晶体', tag:'九年级下 · 溶质质量分数',
      desc:'蒸发皿里 20 mL 水溶了 5 g 食盐，ω = 20%。加热让水不断蒸发：溶质一点没少、溶剂越来越少，所以 ω 一路升高；水快蒸干时溶液达到饱和，继续蒸发食盐就以晶体析出——这就是蒸发结晶，也是"浓缩"的含义。',
      build(){
        const d = addItem('dish'); d.x = 250;
        addReagent(d, 'h2o'); addReagent(d, 'h2o'); addReagent(d, 'h2o'); addReagent(d, 'h2o');   /* 蒸皿一次 5 mL，4 次 20 mL */
        addReagent(d, 'nacl', 5);
        lampPlace(d.id);
        renderChem();
        setStatus('蒸发皿里是 20 mL 水和 5 g 食盐（ω 20%），用酒精灯加热蒸发，盯着 ω 和液面一起变');
      },
      warns:[
        { m:'蒸发时<b>溶质不挥发</b>，跑掉的只有水：所以 ω 只会变大，不会变小', w:()=>false },
        { m:'快蒸干时要<b>用玻璃棒不断搅拌</b>并减小火力，防止局部过热造成液滴飞溅', w:()=>false }
      ],
      steps:[
        { t:'蒸发皿中加入 20 mL 水与 5 g 食盐，全部溶解', c:()=>anyV(v=>v.kind==='dish' && (v.vol||0) > 4 && (v.solutes.nacl||0) > 4) },
        { t:'读出初始 ω = 5 ÷ 25 × 100% = 20%', c:()=>anyV(v=>v.kind==='dish' && omegaOf(v) > 18) },
        { t:'用酒精灯加热，水分蒸发、溶液变浓', c:()=>anyV(v=>v.kind==='dish' && !!v.heating && (v.vol||0) < 17) },
        { t:'ω 明显升高（水少了、溶质没少）', c:()=>anyV(v=>v.kind==='dish' && omegaOf(v) > 30) },
        { t:'水快蒸干时食盐以白色晶体析出', c:()=>anyV(v=>v.kind==='dish' && ((v.solids.nacl||0) > 0.5 || (v.vol||0) < 2)) }
      ]},
    { name:'饱和还是不饱和：20 ℃ 还能再溶多少', tag:'九年级下 · 溶液',
      desc:'40 mL 水中溶了 10 g 食盐，看起来很浓，但 20 ℃ 时 40 mL 水最多能溶约 14.4 g（溶解度 36 g/100 g 水），所以这杯其实<b>还没饱和</b>，属性卡「饱和度」会算出还能再溶 4.4 g。再加 5 g 食盐，底部出现溶不掉的固体——这才是饱和溶液。',
      build(){
        const b = addItem('beaker'); b.x = 250;
        addReagent(b, 'h2o'); addReagent(b, 'h2o');
        addReagent(b, 'nacl', 10);
        renderChem();
        setStatus('40 mL 水里溶了 10 g 食盐，看属性卡「饱和度」还能再溶多少，然后再加 5 g 试试');
      },
      warns:[
        { m:'<b>浓溶液不一定是饱和溶液</b>：溶得多但还没到该温度的上限，就叫不饱和', w:()=>false },
        { m:'判断是否饱和只看<b>还能不能继续溶解</b>（底部有没有剩余固体），不看溶液浓不浓', w:()=>false }
      ],
      steps:[
        { t:'向烧杯中加入 40 mL 水', c:()=>anyV(v=>v.kind==='beaker' && (v.vol||0) > 35) },
        { t:'加入 10 g 食盐，全部溶解、底部没有固体', c:()=>anyV(v=>(v.solutes.nacl||0) > 9 && (v.solids.nacl||0) < 0.1) },
        { t:'看饱和度：还没到顶，还能再溶约 4 g 食盐（不饱和溶液）', c:()=>anyV(v=>{ const w = omegaOf(v); return (v.solutes.nacl||0) > 9 && w < 21; }) },
        { t:'再加 5 g 食盐，底部出现溶不掉的固体——溶液已饱和', c:()=>anyV(v=>(v.solids.nacl||0) > 0.3) }
      ]},
    { name:'饱和溶液的 ω：用溶解度直接算', tag:'九年级下 · 溶质质量分数',
      desc:'往 40 mL 水中加 16 g 食盐：常温下 40 mL 水最多只溶约 14.4 g，底部留下固体，说明溶液已经饱和。饱和溶液的 ω 不用称量也能算：ω = S ÷ (100+S) × 100% = 36 ÷ 136 ≈ 26.5%，和属性卡实测一致。',
      build(){
        const b = addItem('beaker'); b.x = 250;
        addReagent(b, 'h2o'); addReagent(b, 'h2o');
        addReagent(b, 'nacl', 16);
        renderChem();
        setStatus('40 mL 水加 16 g 食盐，常温溶不完（底部有固体），开「资料 → 质量分数」③ 块核对饱和溶液的 ω');
        MF.c.id = 'nacl'; MF.c.t = 20;
        $('#kb-modal').classList.add('on');
        kbShow('frac');
      },
      warns:[
        { m:'饱和溶液的 ω 只由<b>溶解度</b>决定：ω = S/(100+S)，与放了多少固体无关（多余的不算）', w:()=>false },
        { m:'同一物质在不同温度下 S 不同，所以"饱和溶液 ω"必须<b>指明温度</b>', w:()=>false }
      ],
      steps:[
        { t:'向烧杯中加入 40 mL 水', c:()=>anyV(v=>v.kind==='beaker' && (v.vol||0) > 35) },
        { t:'加入 16 g 食盐，底部留下溶不掉的固体（溶液已饱和）', c:()=>anyV(v=>everHad(v,'nacl') && (v.solids.nacl||0) > 0.2) },
        { t:'打开「资料 → 质量分数」③ 块，选 NaCl、温度 20 ℃', c:()=>!!(MF.open && MF.c.id === 'nacl' && Math.abs(MF.c.t - 20) < 3) },
        { t:'读出饱和溶液 ω ≈ 26.5%，与属性卡实测一致', c:()=>anyV(v=>{ const w = omegaOf(v); return w > 25.5 && w < 28 && (v.solids.nacl||0) > 0.2; }) }
      ]}
];

export { PART2 };