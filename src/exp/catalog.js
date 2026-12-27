/* exp/catalog.js — 教材同步实验目录与判定条件 */
import { C, addItem, addReagent, buretteFill, buretteRead, electrodesOf, galvanicSetup, has, omegaOf } from '../chem/engine.js';
import { LAMP, VESSELS } from '../chem/geom.js';
import { lampPlace, renderChem, setStatus } from '../chem/view.js';
import { clamp } from '../core/util.js';
import { DT, P, PARTS, TB, key, renderPhy, solveCircuit } from '../phy/core.js';
import { M, MECH, mechCalc, mechParam, mechRecord } from '../mech/core.js';
import { mechPick, mechRender } from '../mech/ui.js';
import { O, OPT, optAct, optCalc, optParam } from '../opt/core.js';
import { optPick, optRender } from '../opt/ui.js';
import { EN, energyOf, energyReset } from '../phy/energy.js';
import { dtRender, fitCurve, fitEMF, fitR, preset, renderPhyInspector, setStatus2 } from '../phy/ui.js';
import { $ } from '../core/util.js';
import { KIN, curveToggle, renderCurve } from '../chem/kinetics.js';
import { SU } from '../chem/solub.js';
import { MF } from '../chem/massfrac.js';
import { GEAR } from '../phy/gear.js';
import { kbShow } from '../ui/ref.js';

const EXP = { def: null, step: 0, score: 0, view: 'chem', timer: null, drawerView: 'chem', warned: {} };
const anyV = fn => C.items.some(v => fn(v));
const everHad = (v, id) => ((v.order || []).indexOf(id) >= 0) || has(v, id);
/* 伏安法读数：电流表电流 iam、电阻电流 ir、电压表读数 U → R测 = U/I */
function rmOf() {
  const am = P.parts.find(p => p.type === 'ammeter');
  const vm = P.parts.find(p => p.type === 'voltmeter');
  const rx = P.parts.find(p => p.type === 'resistor');
  if (!am || !vm || !rx || !P.res || !P.res.ok) return null;
  const ba = P.res.branch[am.id], bv = P.res.branch[vm.id], br = P.res.branch[rx.id];
  if (!ba || !bv || !br) return null;
  const iam = Math.abs(ba.I), ir = Math.abs(br.I), U = Math.abs(bv.U);
  if (iam < 1e-6) return null;
  return { iam, ir, U, r: U / iam };
}
const ordOf = (v, id) => (v.order || []).indexOf(id);

const EXPS = {
  chem: [
    { name:'铁生锈的条件：水与氧气缺一不可', tag:'九年级上 · 金属与金属材料',
      desc:'三支试管各放一枚铁钉：第一支保持干燥，第二支加少量蒸馏水，第三支加食盐水。静置片刻，只有第二、三支的铁钉出现红褐色铁锈，第三支锈得更快——说明铁生锈是铁与空气中的氧气、水共同作用的结果，食盐水能加快生锈。',
      build(){
        const a = addItem('tube'); a.x = 150; a.y = 468 - VESSELS.tube.baseY; a.na = '干燥'; addReagent(a, 'fe', 1);
        const b = addItem('tube'); b.x = 300; b.y = 468 - VESSELS.tube.baseY; b.na = '水'; addReagent(b, 'fe', 1);
        const c = addItem('tube'); c.x = 450; c.y = 468 - VESSELS.tube.baseY; c.na = '食盐水'; addReagent(c, 'fe', 1);
        renderChem();
        setStatus('三支试管各有一枚铁钉：干燥 / 加水 / 加食盐水，静置观察');
      },
      warns:[
        { m:'第一支试管必须保持<b>干燥</b>，否则"只缺水"这一对照就失效了', w:()=>false },
        { m:'生锈需要同时有<b>水</b>和<b>氧气</b>；把试管塞紧（隔绝空气）后铁钉就不生锈了', w:()=>false }
      ],
      steps:[
        { t:'三支试管各放入一枚光亮的铁钉', c:()=>anyV(v=>v.na==='干燥' && (v.solids.fe||0) > 0) },
        { t:'第二支加蒸馏水、第三支加食盐水（没过铁钉一部分）', c:()=>anyV(v=>v.na==='食盐水' && (v.vol||0) > 0.3) },
        { t:'静置观察：加水的铁钉表面开始出现红褐色铁锈', c:()=>anyV(v=>v.na==='水' && (v.rusted||0) > 0.05) },
        { t:'对比得出结论：水 + 氧气共同作用才生锈，食盐水更快', c:()=>anyV(v=>v.na==='食盐水' && (v.rusted||0) > 0.05) }
      ]},
    { name:'食盐水加快铁生锈（对照实验）', tag:'九年级上 · 金属与金属材料',
      desc:'两支试管里各放一枚铁钉并加等量的水，其中一支再加入少量食盐。相同时间后，加食盐的那支铁锈明显更多——食盐（电解质）会加快铁的锈蚀，这也是海边铁制品更容易生锈的原因。',
      build(){
        const a = addItem('tube'); a.x = 190; a.y = 468 - VESSELS.tube.baseY; a.na = '水';
        addReagent(a, 'fe', 1); addReagent(a, 'h2o');
        const b = addItem('tube'); b.x = 360; b.y = 468 - VESSELS.tube.baseY; b.na = '食盐水';
        addReagent(b, 'fe', 1); addReagent(b, 'h2o'); addReagent(b, 'nacl', 2);
        renderChem();
        setStatus('两组都含水，右组多加食盐，比一比谁锈得快');
      },
      warns:[
        { m:'对照实验只能有<b>一个变量</b>：两支试管的水量、铁钉大小都要一样，只差"有没有食盐"', w:()=>false },
        { m:'食盐水只是<b>加快</b>生锈，不是生锈的必要条件', w:()=>false }
      ],
      steps:[
        { t:'两支试管各放铁钉并加等量水', c:()=>anyV(v=>v.na==='水' && (v.vol||0) > 0.3) },
        { t:'在其中一支中加入少量食盐并振荡溶解', c:()=>anyV(v=>v.na==='食盐水' && (v.solutes.nacl||0) > 0.3) },
        { t:'静置相同时间，比较两枚铁钉的锈蚀程度', c:()=>anyV(v=>v.na==='水' && (v.rusted||0) > 0.05) },
        { t:'结论：食盐水加快了铁的生锈（加食盐的一组锈得更多）', c:()=>anyV(v=>v.na==='食盐水' && (v.rusted||0) > 0.24) }
      ]},    { name:'金属活动性顺序：铁、铜、银的置换验证', tag:'九年级上 · 金属与金属材料',
      desc:'三支试管：①铁钉放进硫酸铜溶液——铁钉表面析出红色的铜；②铜片放进硝酸银溶液——铜片表面析出银白色的银；③铜片放进稀盐酸——表面没有任何气泡。三组现象合起来说明活动性 Fe > Cu > Ag，而铜排在氢的后面，所以置换不出酸里的氢。',
      build(){
        const a = addItem('tube'); a.x = 140; a.y = 468 - VESSELS.tube.baseY; a.na = '铁+硫酸铜';
        addReagent(a, 'cuso4'); addReagent(a, 'fe', 1);
        const b = addItem('tube'); b.x = 290; b.y = 468 - VESSELS.tube.baseY; b.na = '铜+硝酸银';
        addReagent(b, 'agno3'); addReagent(b, 'cu', 1);
        const c = addItem('tube'); c.x = 440; c.y = 468 - VESSELS.tube.baseY; c.na = '铜+稀盐酸';
        addReagent(c, 'hcl'); addReagent(c, 'cu', 1);
        renderChem();
        setStatus('左：铁钉浸在硫酸铜里；中：铜片浸在硝酸银里；右：铜片浸在稀盐酸里');
      },
      warns:[
        { m:'置换反应的规律是<b>活泼金属置换不活泼金属</b>，反过来（铜换铁）不行', w:()=>false },
        { m:'判断活动性靠<b>三组现象的组合</b>：一组只能比出一对金属的强弱', w:()=>false }
      ],
      steps:[
        { t:'三支试管分别加入硫酸铜溶液、硝酸银溶液、稀盐酸',
          c:()=>anyV(v=>v.na==='铁+硫酸铜' && (v.vol||0) > 0.3) && anyV(v=>v.na==='铜+硝酸银' && (v.vol||0) > 0.3) },
        { t:'铁钉放进硫酸铜、铜片放进硝酸银、铜片放进稀盐酸',
          c:()=>anyV(v=>v.na==='铁+硫酸铜' && everHad(v, 'fe')) && anyV(v=>v.na==='铜+硝酸银' && everHad(v, 'cu')) && anyV(v=>v.na==='铜+稀盐酸' && everHad(v, 'cu')) },
        { t:'铁钉表面析出红色的铜，蓝色溶液变浅绿 —— 铁比铜活泼',
          c:()=>anyV(v=>v.na==='铁+硫酸铜' && (v.precip.cu||0) > 0.02) },
        { t:'铜片表面析出银白色的银，溶液变蓝 —— 铜比银活泼',
          c:()=>anyV(v=>v.na==='铜+硝酸银' && (v.solids.ag||0) > 0.05) },
        { t:'铜片在稀盐酸里没有气泡 —— 铜排在氢后；结论 Fe > Cu > Ag',
          c:()=>anyV(v=>v.na==='铜+稀盐酸' && (v.solids.cu||0) > 0 && (v.vol||0) > 0.3 && !v.gas) }
      ]},
    { name:'锌、铁、铜与硫酸铜溶液：活动性强弱对比', tag:'九年级上 · 金属与金属材料',
      desc:'三支试管都装等量的硫酸铜溶液，分别放入锌粒、铁钉、铜片。锌粒表面很快析出红色的铜、溶液迅速变浅；铁钉稍慢一些也析出铜；铜片放进自己的盐溶液里毫无变化。同一条件下对比，活动性 Zn > Fe > Cu，也说明"同种金属不能把自己置换出来"。',
      build(){
        const a = addItem('tube'); a.x = 140; a.y = 468 - VESSELS.tube.baseY; a.na = '锌';
        addReagent(a, 'cuso4'); addReagent(a, 'zn', 1);
        const b = addItem('tube'); b.x = 290; b.y = 468 - VESSELS.tube.baseY; b.na = '铁';
        addReagent(b, 'cuso4'); addReagent(b, 'fe', 1);
        const c = addItem('tube'); c.x = 440; c.y = 468 - VESSELS.tube.baseY; c.na = '铜';
        addReagent(c, 'cuso4'); addReagent(c, 'cu', 1);
        renderChem();
        setStatus('三支试管都装硫酸铜溶液，分别放入锌粒、铁钉、铜片，比一比谁先析出铜');
      },
      warns:[
        { m:'三支试管的<b>硫酸铜溶液要一样多、一样浓</b>，只有金属不同，比较才公平', w:()=>false },
        { m:'铜放进硫酸铜溶液里不会有现象——<b>同种金属不发生置换</b>', w:()=>false }
      ],
      steps:[
        { t:'三支试管各加入等量硫酸铜溶液',
          c:()=>['锌','铁','铜'].every(k => anyV(v=>v.na===k && (v.vol||0) > 0.3)) },
        { t:'分别放入锌粒、铁钉、铜片',
          c:()=>anyV(v=>v.na==='锌' && everHad(v, 'zn')) && anyV(v=>v.na==='铁' && everHad(v, 'fe')) && anyV(v=>v.na==='铜' && everHad(v, 'cu')) },
        { t:'锌粒表面迅速析出红色的铜（最活泼）',
          c:()=>anyV(v=>v.na==='锌' && (v.precip.cu||0) > 0.02) },
        { t:'铁钉表面也析出红色的铜（比锌慢）',
          c:()=>anyV(v=>v.na==='铁' && (v.precip.cu||0) > 0.02) },
        { t:'铜片没有变化；结论 Zn > Fe > Cu',
          c:()=>anyV(v=>v.na==='铜' && (v.solids.cu||0) > 0 && !(v.precip.cu||0)) }
      ]},
    { name:'质量守恒定律：铁钉与硫酸铜溶液反应前后质量不变', tag:'九年级上 · 质量守恒定律',
      desc:'锥形瓶里装着硫酸铜溶液，铁钉浸在里面，反应正在进行：铁不断溶解、红色的铜不断析出。反应过程中称一次，等反应结束后再称一次——两次示数完全相同，说明化学反应前后物质的总质量不变。',
      build(){
        const bl = addItem('balance');
        bl.x = 60; bl.y = 468 - VESSELS.balance.baseY;
        const fl = addItem('flask');
        fl.x = 250; fl.y = 468 - VESSELS.flask.baseY;
        addReagent(fl, 'cuso4');
        addReagent(fl, 'fe', 1);
        renderChem();
        setStatus('铁钉浸在硫酸铜溶液里，反应正在进行 —— 先称一次，反应后再称一次');
      },
      warns:[
        { m:'一定要在<b>反应前</b>称一次，反应<b>结束后</b>再称一次，两次读数比较才有意义', w:()=>false },
        { m:'天平读数包含所有器皿（锥形瓶、铁钉、瓶塞），所以两次称的是"同一套装置"', w:()=>false }
      ],
      steps:[
        { t:'铁钉浸入硫酸铜溶液，反应开始；把整套装置放上天平称量', c:()=>anyV(v=>v.kind==='balance' && (v.weighNo||0) >= 1) },
        { t:'观察铁钉表面析出红色铜、蓝色溶液变浅绿色', c:()=>anyV(v=>v.precip && (v.precip.cu||0) > 0.02) },
        { t:'反应结束后再称一次', c:()=>anyV(v=>v.kind==='balance' && (v.weighNo||0) >= 2) },
        { t:'两次示数相同，得出「反应前后总质量不变」', c:()=>anyV(v=>v.kind==='balance' && (v.reads||[]).length >= 2 && Math.abs(v.reads[0] - v.reads[1]) < 0.15) }
      ]},
    { name:'敞口容器：碳酸钠与盐酸反应后示数变小', tag:'九年级上 · 质量守恒定律',
      desc:'同是"反应前后各称一次"，这次却称不平：锥形瓶敞着口，碳酸钠与盐酸反应生成的二氧化碳气体跑到空气里去了，所以装置总质量变小。减少的质量正是逸出气体的质量——反应本身仍然遵守质量守恒。',
      build(){
        const bl = addItem('balance');
        bl.x = 60; bl.y = 468 - VESSELS.balance.baseY;
        const fl = addItem('flask');
        fl.x = 250; fl.y = 468 - VESSELS.flask.baseY;
        addReagent(fl, 'na2co3');
        renderChem();
        setStatus('先称量，再倒入稀盐酸，气泡冒出后再称第二次');
      },
      warns:[
        { m:'锥形瓶敞口，生成的 CO₂ 不断逸出，所以第二次读数比「原读数 + 倒入的盐酸质量」要<b>少一截</b>', w:()=>false },
        { m:'若把瓶口塞紧（或用气球收集气体），两次读数就会相同 —— 这才是质量守恒的正确做法', w:()=>false }
      ],
      steps:[
        { t:'把锥形瓶（内盛碳酸钠溶液）放上天平称量', c:()=>anyV(v=>v.kind==='balance' && (v.weighNo||0) >= 1) },
        { t:'倒入稀盐酸，观察冒气泡', c:()=>anyV(v=>v.kind==='flask' && everHad(v,'hcl')) },
        { t:'气泡停止后再称一次（读数涨得比倒入的盐酸少）', c:()=>anyV(v=>v.kind==='balance' && (v.weighNo||0) >= 2) },
        { t:'得出「少掉的那部分质量就是逸出的 CO₂」', c:()=>(anyV(v=>(v.gasVented||0) > 0.5) || anyV(v=>(v.mLoss||0) < -0.5)) && anyV(v=>v.kind==='balance' && (v.weighNo||0) >= 2) }
      ]},    { name:'测定空气中氧气的含量（红磷 · 水倒吸 1/5）', tag:'九年级上 · 我们周围的空气',
      desc:'集气瓶底先留少量水，用燃烧匙把红磷点燃后伸进瓶里、塞紧瓶塞。红磷燃烧产生大量白烟，把瓶内的氧气耗尽；冷却后打开止水夹，外界大气压把水压进瓶内，进水体积约占原空气体积的 1/5 —— 说明氧气约占空气体积的 1/5。',
      build(){
        const tr = addItem('trough');
        tr.x = 56; tr.y = 468 - VESSELS.trough.baseY;
        addReagent(tr, 'h2o');
        const jar = addItem('gasjar');
        jar.x = 268; jar.y = 468 - VESSELS.gasjar.baseY - 56;
        addReagent(jar, 'h2o');
        const sp = addItem('spoon');
        sp.x = 372; sp.y = 468 - VESSELS.spoon.baseY;
        addReagent(sp, 'redp', 2);
        const ho = addItem('hose');
        ho.a = jar.id; ho.b = tr.id;
        renderChem();
        setStatus('点燃燃烧匙里的红磷，伸入集气瓶并塞紧，观察白烟');
      },
      warns:[
        { m:'红磷必须<b>足量</b>，否则瓶里的氧气没耗尽，进水量会少于 1/5', w:()=>false },
        { m:'一定要<b>冷却到室温</b>再打开止水夹，否则瓶内气体还热着、压强偏大，进水量偏少', w:()=>false },
        { m:'白烟是 P₂O₅ 固体小颗粒，有毒，实验后不要闻瓶口气味', w:()=>false }
      ],
      steps:[
        { t:'用燃烧匙取少量红磷', c:()=>anyV(v=>v.kind==='spoon' && everHad(v,'redp')) },
        { t:'集气瓶底留少量水，导管把瓶和水槽连起来', c:()=>anyV(v=>v.kind==='gasjar' && v.vol>0) && anyV(h=>h.kind==='hose' && h.a && h.b) },
        { t:'点燃红磷，迅速伸入集气瓶并塞紧瓶塞', c:()=>anyV(v=>v.kind==='spoon' && v.airBurned==='redp') },
        { t:'看到大量白烟，冷却后打开止水夹进水约 1/5', c:()=>anyV(v=>v.kind==='spoon' && v.airTint==='white') }
      ]},
    { name:'燃烧的条件：白磷与红磷的着火点不同', tag:'九年级上 · 燃烧和灭火',
      desc:'两只燃烧匙分别放白磷和红磷：白磷着火点约 40 ℃，稍受热就自燃、发出黄白色火焰并冒大量白烟；红磷着火点约 240 ℃，要在酒精灯上加热很久才被点燃。燃烧要同时满足三条件：可燃物、与氧气接触、温度达到着火点。',
      build(){
        const s1 = addItem('spoon');
        s1.x = 150; s1.y = 468 - VESSELS.spoon.baseY;
        addReagent(s1, 'whitep', 1);
        const s2 = addItem('spoon');
        s2.x = 330; s2.y = 468 - VESSELS.spoon.baseY;
        addReagent(s2, 'redp', 1);
        const bk = addItem('beaker');
        bk.x = 470; bk.y = 468 - VESSELS.beaker.baseY;
        addReagent(bk, 'h2o');
        renderChem();
        setStatus('分别点燃两只燃烧匙上的白磷和红磷，比较谁更容易被点着');
      },
      warns:[
        { m:'白磷剧毒且易自燃，实际实验中必须保存在<b>冷水</b>里、用镊子取用，不能用手拿', w:()=>false },
        { m:'两只燃烧匙都放在空气里，与氧气接触的条件相同，唯一差别是<b>着火点</b>', w:()=>false }
      ],
      steps:[
        { t:'两只燃烧匙分别放入白磷和红磷', c:()=>anyV(v=>v.kind==='spoon' && everHad(v,'whitep')) && anyV(v=>v.kind==='spoon' && everHad(v,'redp')) },
        { t:'点燃白磷：很快自燃，黄白色火焰 + 大量白烟', c:()=>anyV(v=>v.kind==='spoon' && v.airBurned==='whitep') },
        { t:'加热红磷：要加热更久、温度更高才被点燃', c:()=>anyV(v=>v.kind==='spoon' && v.airBurned==='redp') },
        { t:'得出「着火点越低越容易被点燃」', c:()=>anyV(v=>v.kind==='spoon' && v.airBurned==='whitep') && anyV(v=>v.kind==='spoon' && v.airBurned==='redp') }
      ]},
    { name:'温度计插在哪里：测蒸气还是测液体', tag:'九年级下 · 蒸馏',
      desc:'同一套装置插两支温度计：水银球放在支管口，测的是蒸气温度（沸腾时稳定在酒精沸点 78 ℃）；浸在液体里测的是液体温度。蒸馏时水银球必须与支管口齐平，读的才是馏出温度。',
      build(){
        const df = addItem('distflask');
        df.x = 130; df.y = 468 - VESSELS.distflask.baseY;
        addReagent(df, 'h2o'); addReagent(df, 'etoh'); addReagent(df, 'chips');
        const cd = addItem('condenser'); cd.x = 205; cd.y = 336; cd.a = df.id;
        const rc = addItem('flask'); rc.x = 320; rc.y = 468 - VESSELS.flask.baseY; cd.b = rc.id;
        const th1 = addItem('thermo'); th1.x = 40; th1.y = 468 - 150;
        const th2 = addItem('thermo'); th2.x = 78; th2.y = 468 - 150;
        renderChem();
        setStatus('分别选中两支温度计：一支点「插入支管口（测蒸气）」，另一支点「插入液体中（测液体）」，再加热对比读数');
      },
      steps:[
        { t:'一支温度计的水银球放在支管口（测蒸气温度）', c:()=>anyV(v=>v.kind==='thermo' && v.pos==='vapor' && !!v.host) },
        { t:'另一支温度计的水银球浸在液体里（测液体温度）', c:()=>anyV(v=>v.kind==='thermo' && v.pos!=='vapor' && !!v.host) },
        { t:'用酒精灯加热，让混合液沸腾', c:()=>anyV(v=>v.kind==='distflask' && !!v.boiling) },
        { t:'比较两支读数：蒸气温≈沸点 78 ℃，与液体温度基本一致', c:()=>anyV(v=>v.kind==='thermo' && v.pos==='vapor' && v.host && (C.items.find(x => x.id === v.host) || {}).vaporT >= 74) },
        { t:'馏出液经冷凝管滴进接收瓶', c:()=>anyV(v=>v.kind==='flask' && (v.vol||0)>=2) }
      ]},
    { name:'萃取与分液：用四氯化碳从碘水中提取碘', tag:'高中必修一 · 物质的分离与提纯',
      desc:'碘在四氯化碳里的溶解度远大于在水里。向碘水中加入四氯化碳并振荡，碘转移到四氯化碳层（紫红色），水层褪色；静置分层后，下层从下口放出、上层从上口倒出。',
      build(){
        const fs = addItem('fsep');
        fs.x = 250; fs.y = 468 - VESSELS.fsep.baseY;
        addReagent(fs, 'iwater'); addReagent(fs, 'ccl4');
        const b1 = addItem('beaker'); b1.x = 240; b1.y = 404;
        const b2 = addItem('beaker'); b2.x = 420; b2.y = 404;
        renderChem();
        setStatus('分液漏斗里已有碘水（上层）和四氯化碳（下层）：先「塞上上口塞」，再「🌀 振荡萃取」→「⏳ 静置分层」→ 放出下层 → 倒出上层');
      },
      warns:[
        { m:'振荡萃取前必须检查上口塞是否塞紧', w:()=>false }
      ],
      steps:[
        { t:'塞紧分液漏斗的上口塞', c:()=>anyV(v=>v.kind==='fsep' && !!v.stoppered) },
        { t:'振荡萃取：碘转移到四氯化碳层，水层褪色', c:()=>anyV(v=>v.kind==='fsep' && (v.shaken||0) > 0) },
        { t:'静置分层，两层界面清晰', c:()=>anyV(v=>v.kind==='fsep' && !!v.settled) },
        { t:'从下口放出下层（紫红色四氯化碳层）', c:()=>anyV(v=>v.kind==='fsep' && !(v.layers||[]).some(l=>l.id==='ccl4')) },
        { t:'从上口倒出上层（褪色的水层）', c:()=>anyV(v=>v.kind==='beaker' && ((v.solutes.iwater||0) > 0.3 || (v.solutes.h2o||0) > 0.3)) }
      ]},
    { name:'酸碱中和滴定：测定盐酸的浓度', tag:'高中选修 · 中和滴定',
      desc:'用已知浓度的 NaOH 标准液滴定未知浓度的盐酸：酚酞在酸性、中性时无色，碱性时变浅红。当溶液刚好变浅红且半分钟不褪色即为终点，读数 V(NaOH) 后按 c(HCl)=c(NaOH)·V(NaOH)/V(HCl) 计算。',
      build(){
        const bu = addItem('burette');
        bu.x = 322; bu.y = 78;
        const fl = addItem('flask');
        fl.x = 300; fl.y = 468 - VESSELS.flask.baseY;
        addReagent(fl, 'hcl', 1); addReagent(fl, 'phenol');
        renderChem();
        setStatus('滴定管先「装 NaOH 标准液」到 0 刻度 → 打开旋塞快放 5 mL，接近终点改用「滴 1 滴 / 加半滴」，锥形瓶里出现浅红就是终点');
      },
      steps:[
        { t:'把 NaOH 标准液装进滴定管到 0 刻度', c:()=>anyV(v=>v.kind==='burette' && (v.vol||0) >= 49) },
        { t:'待测盐酸中滴入 2 滴无色酚酞（此时无色）', c:()=>anyV(v=>v.kind==='flask' && (v.solutes.phenol||0) > 0 && (v.solutes.hcl||0) > 1) },
        { t:'打开旋塞快速放出 10 mL 以上，溶液仍无色', c:()=>anyV(v=>v.kind==='burette' && (v.used||0) >= 10) },
        { t:'接近终点改为逐滴、半滴加入', c:()=>anyV(v=>v.kind==='burette' && (v.used||0) >= 18) },
        { t:'溶液变浅红色且半分钟不褪色，记录读数 V(NaOH)', c:()=>anyV(v=>v.kind==='flask' && (v.solutes.phenol||0) > 0 && (v.solutes.naoh||0) > 0.015 && (v.solutes.hcl||0) < 0.05) }
      ]},
    { name:'滴定管读数：为什么 0 刻度在最上面', tag:'高中选修 · 仪器的使用',
      desc:'滴定管与量筒相反：0 刻度在管口上方，数字往下增大。两支滴定管分别装在 0 刻度与放出 20 mL 后的状态，对照右侧读数就能看清"读数越大，放出的液体越多"。',
      build(){
        const va = addItem('burette'); buretteFill(va, 'naoh');
        va.x = 150; va.y = 110;
        const vb = addItem('burette'); buretteFill(vb, 'hcl');
        vb.x = 300; vb.y = 110;
        vb.vol = 30; vb.solutes = { hcl: 30 }; vb.used = 20;
        renderChem();
        setStatus('左管液面在 0 刻度（读数 0.00 mL），右管液面在 20 刻度（读数 20.00 mL）：滴定管的读数＝放出液体的体积');
      },
      steps:[
        { t:'观察左管：液面在 0 刻度，读数 0.00 mL', c:()=>anyV(v=>v.kind==='burette' && (v.vol||0) >= 49.9) },
        { t:'观察右管：液面下移到 20 刻度，读数 20.00 mL', c:()=>anyV(v=>v.kind==='burette' && Math.abs(buretteRead(v) - 20) < 0.2) },
        { t:'打开左管旋塞放液，读数随之增大', c:()=>anyV(v=>v.kind==='burette' && (v.vol||0) < 49.9) }
      ]},
    { name:'电解水：U 形管两腿集气，验证 V(H₂):V(O₂)=2:1', tag:'九年级上 · 水的组成（电解水）',
      desc:'U 形电解器的两腿各插一支石墨电极，接上直流电源通电。阴极（接 −）上 2H₂O + 2e⁻ → H₂↑ + 2OH⁻，阳极（接 ＋）上 2H₂O − 4e⁻ → O₂↑ + 4H⁺：阴极收气多、阳极收气少，两腿气柱高度比稳定在 2 : 1。收满后开尖嘴旋塞检验：氢气能安静燃烧（淡蓝色火焰，不纯时有爆鸣声），氧气能使带火星的木条复燃。',
      build(){
        const uw = addItem('uwater'); uw.x = 250; uw.y = 468 - VESSELS.uwater.baseY;
        addReagent(uw, 'h2o'); addReagent(uw, 'h2o'); addReagent(uw, 'h2o');
        const e1 = addItem('electrode'); e1.x = uw.x + 13; e1.y = uw.y - 12;
        const e2 = addItem('electrode'); e2.x = uw.x + 81; e2.y = uw.y - 12;
        const bt = addItem('battery'); bt.x = uw.x + 140; bt.y = 468 - 58;
        renderChem();
        setStatus('U 形管里装了蒸馏水，两腿各有一支石墨电极、右边是直流电源。选中电解器点「⚡ 通电 10 s」开始收集气体');
      },
      steps:[
        { t:'往电解器里加入蒸馏水', c:()=>anyV(v=>v.kind==='uwater' && (v.solutes.h2o||0) >= 20) },
        { t:'两腿各插一支石墨电极，接上直流电源', c:()=>anyV(v=>v.kind==='uwater' && electrodesOf(v).length >= 2 && C.items.some(o=>o.kind==='battery')) },
        { t:'通电：阴极（−）开始收氢气', c:()=>anyV(v=>v.wely && v.wely.h2 >= 3) },
        { t:'两腿气柱高度比 ≈ 2 : 1', c:()=>anyV(v=>v.wely && v.wely.o2 >= 1 && Math.abs(v.wely.h2 / v.wely.o2 - 2) < 0.2) },
        { t:'检验阴极：点燃有淡蓝色火焰（氢气）', c:()=>anyV(v=>v.gasTested && v.gasTested.h2) },
        { t:'检验阳极：带火星木条复燃（氧气）', c:()=>anyV(v=>v.gasTested && v.gasTested.o2) }
      ]},
    { name:'电解水与电解氯化铜：产物由溶液里的离子决定', tag:'九年级下 · 电解（对比）',
      desc:'同一张台面摆两套电解装置：左边 U 形管装蒸馏水，通电后水被分解成 H₂ 和 O₂（体积比 2 : 1）；右边烧杯装氯化铜溶液，通电后 Cu²⁺ 在阴极析出铜、Cl⁻ 在阳极放出氯气。同样的电源、同样的石墨电极，产物却完全不同——因为被电解的是溶液里不同的离子。',
      build(){
        const uw = addItem('uwater'); uw.x = 40; uw.y = 468 - VESSELS.uwater.baseY;
        addReagent(uw, 'h2o'); addReagent(uw, 'h2o'); addReagent(uw, 'h2o');
        const w1 = addItem('electrode'); w1.x = uw.x + 13; w1.y = uw.y - 12;
        const w2 = addItem('electrode'); w2.x = uw.x + 81; w2.y = uw.y - 12;
        const b1 = addItem('battery'); b1.x = 170; b1.y = 468 - 58;
        const bk = addItem('beaker'); bk.x = 300; bk.y = 468 - VESSELS.beaker.baseY;
        addReagent(bk, 'cucl2'); addReagent(bk, 'cucl2');
        const e1 = addItem('electrode'); e1.x = bk.x + 22; e1.y = bk.y - 12;
        const e2 = addItem('electrode'); e2.x = bk.x + 60; e2.y = bk.y - 12;
        const b2 = addItem('battery'); b2.x = 450; b2.y = 468 - 58;
        renderChem();
        setStatus('左边 U 形管电解水，右边烧杯电解氯化铜溶液。分别通电，比较两极上的产物');
      },
      steps:[
        { t:'左边电解器装蒸馏水、两腿插电极', c:()=>anyV(v=>v.kind==='uwater' && electrodesOf(v).length >= 2) },
        { t:'电解水：两腿分别收集 H₂ 和 O₂', c:()=>anyV(v=>v.wely && v.wely.h2 >= 3 && v.wely.o2 >= 1) },
        { t:'右边烧杯配氯化铜溶液、插两支电极', c:()=>anyV(v=>v.kind==='beaker' && has(v,'cucl2') && electrodesOf(v).length >= 2) },
        { t:'电解 CuCl₂：阴极析出红色铜、阳极冒黄绿色氯气', c:()=>anyV(v=>v.ely && v.ely.cu > 0.5) },
        { t:'对比：产物不同是因为被电解的离子不同', c:()=>anyV(v=>v.wely && v.wely.h2 > 0) && anyV(v=>v.ely && v.ely.t > 0) }
      ]},
    { name:'原电池：铜锌双液电池 + 盐桥', tag:'九年级下 · 电化学（原电池）',
      desc:'把锌片插进硫酸锌溶液、铜片插进硫酸铜溶液，两个烧杯之间架一支盐桥，再用导线（电流表）把两片金属连起来。锌比铜活泼，自发失电子被氧化：电子从锌片流向铜片，电流表指针偏转。负极锌片溶解变薄，正极上 Cu²⁺ 得电子析出红色铜、蓝色变浅。',
      build(){
        const a = addItem('beaker'); a.x = 140; a.y = 468 - VESSELS.beaker.baseY;
        addReagent(a, 'znso4'); addReagent(a, 'znso4');
        const b = addItem('beaker'); b.x = 320; b.y = 468 - VESSELS.beaker.baseY;
        addReagent(b, 'cuso4'); addReagent(b, 'cuso4');
        const zp = addItem('znplate'); zp.x = a.x + 40; zp.y = a.y - 14;
        const cp = addItem('cuplate'); cp.x = b.x + 40; cp.y = b.y - 14;
        const sb = addItem('saltbridge'); sb.x = 226; sb.y = 406;
        const gv = addItem('galv'); gv.x = 470; gv.y = 468 - 62;
        renderChem();
        setStatus('左边锌片插在 ZnSO₄ 里（负极），右边铜片插在 CuSO₄ 里（正极），中间盐桥已架好。选中左边烧杯点「🔵 放电 10 s」');
      },
      steps:[
        { t:'锌片插进硫酸锌溶液（负极）', c:()=>anyV(v=>v.kind==='beaker' && (v.solutes.znso4||0) > 0.4) },
        { t:'铜片插进硫酸铜溶液（正极）', c:()=>anyV(v=>v.kind==='beaker' && (v.solutes.cuso4||0) > 0.4) },
        { t:'架盐桥把两个半电池连通', c:()=>galvanicSetup().ok },
        { t:'接通外电路：电流表指针偏转（有电流）', c:()=>anyV(v=>!!v.cellOn) },
        { t:'负极锌片溶解变薄', c:()=>anyV(v=>v.kind==='znplate' && (v.dissolved||0) >= 0.3) },
        { t:'正极析出红色铜、蓝色变浅', c:()=>anyV(v=>v.cell && v.cell.cu >= 1) }
      ]},
    { name:'原电池与电解池：能量转化的两个方向', tag:'九年级下 · 电化学（对比）',
      desc:'同一张台面上摆两套装置：电解池要外接直流电源，把电能变成化学能（CuCl₂ 被分解成 Cu 和 Cl₂）；原电池不接电源，靠自发氧化还原反应把化学能变成电能（Zn + Cu²⁺ → Zn²⁺ + Cu）。两套装置里的电极、反应、能量流向正好相反。',
      build(){
        const a = addItem('beaker'); a.x = 30; a.y = 468 - VESSELS.beaker.baseY;
        addReagent(a, 'cucl2'); addReagent(a, 'cucl2');
        const e1 = addItem('electrode'); e1.x = a.x + 22; e1.y = a.y - 12;
        const e2 = addItem('electrode'); e2.x = a.x + 60; e2.y = a.y - 12;
        const bt = addItem('battery'); bt.x = 142; bt.y = 468 - 58;
        const b = addItem('beaker'); b.x = 250; b.y = 468 - VESSELS.beaker.baseY;
        addReagent(b, 'znso4'); addReagent(b, 'znso4');
        const c = addItem('beaker'); c.x = 380; c.y = 468 - VESSELS.beaker.baseY;
        addReagent(c, 'cuso4'); addReagent(c, 'cuso4');
        const zp = addItem('znplate'); zp.x = b.x + 40; zp.y = b.y - 14;
        const cp = addItem('cuplate'); cp.x = c.x + 40; cp.y = c.y - 14;
        const sb = addItem('saltbridge'); sb.x = 300; sb.y = 406;
        const gv = addItem('galv'); gv.x = 500; gv.y = 468 - 62;
        renderChem();
        setStatus('左边是电解池（接直流电源），右边是原电池（靠盐桥 + 自发反应）。分别跑一次，对比能量流向');
      },
      steps:[
        { t:'电解池：氯化铜溶液 + 两支石墨电极', c:()=>anyV(v=>v.kind==='beaker' && has(v,'cucl2') && electrodesOf(v).length >= 2) },
        { t:'接通电源：阴极析铜、阳极放氯气（电能 → 化学能）', c:()=>anyV(v=>v.ely && v.ely.cu > 0.5) },
        { t:'原电池：锌片 / 铜片分插两种溶液并架好盐桥', c:()=>galvanicSetup().ok },
        { t:'原电池放电：电流表偏转（化学能 → 电能）', c:()=>anyV(v=>!!v.cellOn) },
        { t:'对比：电解池耗电、原电池发电，两套装置方向相反', c:()=>anyV(v=>v.ely && v.ely.t > 0) && anyV(v=>v.cell && v.cell.t > 0) }
      ]},
    { name:'电解氯化铜溶液：阴极析铜、阳极冒氯气', tag:'九年级下 · 电解（电化学入门）',
      desc:'把两支石墨电极插进氯化铜溶液，分别接直流电源的负极和正极。通电后溶液中的 Cu²⁺ 移向阴极、Cl⁻ 移向阳极：阴极上析出红色铜，阳极上冒出黄绿色氯气，蓝色溶液逐渐变浅直到无色。',
      build(){
        const bk = addItem('beaker');
        bk.x = 150; bk.y = 468 - VESSELS.beaker.baseY;
        addReagent(bk, 'cucl2'); addReagent(bk, 'cucl2');
        const e1 = addItem('electrode'); e1.x = bk.x + 22; e1.y = bk.y - 12;
        const e2 = addItem('electrode'); e2.x = bk.x + 60; e2.y = bk.y - 12;
        const bt = addItem('battery'); bt.x = 330; bt.y = 468 - 58;
        renderChem();
        setStatus('烧杯里是氯化铜溶液，两支石墨电极已插入、旁边是直流电源。选中烧杯点「⚡ 电解 10 s」观察两极现象');
      },
      steps:[
        { t:'往烧杯里加入氯化铜溶液', c:()=>anyV(v=>v.kind==='beaker' && has(v,'cucl2')) },
        { t:'插入两支石墨电极，接通直流电源', c:()=>anyV(v=>v.kind==='beaker' && electrodesOf(v).length >= 2 && C.items.some(o=>o.kind==='battery')) },
        { t:'阴极析出红色铜', c:()=>anyV(v=>(v.ely && v.ely.cu > 0.5) || 0) },
        { t:'阳极冒出黄绿色氯气', c:()=>anyV(v=>v.gasType === 'cl2' && v.gas) },
        { t:'继续电解，蓝色溶液逐渐变浅', c:()=>anyV(v=>v.ely && v.ely.t >= 40) }
      ]},
    { name:'电解到什么程度蓝色才褪去：Cu²⁺ 浓度与颜色', tag:'九年级下 · 电解（电分析）',
      desc:'溶液的颜色深浅取决于 Cu²⁺ 的浓度。电解时间越长，Cu²⁺ 越少，蓝色越浅；当 CuCl₂ 基本电解完时溶液几乎无色，阴极上则积了一层红色的铜。',
      build(){
        const bk = addItem('beaker');
        bk.x = 150; bk.y = 468 - VESSELS.beaker.baseY;
        addReagent(bk, 'cucl2');
        const e1 = addItem('electrode'); e1.x = bk.x + 22; e1.y = bk.y - 12;
        const e2 = addItem('electrode'); e2.x = bk.x + 60; e2.y = bk.y - 12;
        const bt = addItem('battery'); bt.x = 340; bt.y = 468 - 58;
        renderChem();
        setStatus('同一杯氯化铜溶液，连续点「⚡ 电解 30 s」：注意记录里"蓝色变浅"的提示，直到溶液几乎无色');
      },
      steps:[
        { t:'电解 30 s：溶液开始变浅', c:()=>anyV(v=>v.ely && v.ely.t >= 30) },
        { t:'累计电解 60 s：蓝色明显变浅', c:()=>anyV(v=>v.ely && v.ely.t >= 60) },
        { t:'CuCl₂ 电解完，溶液几乎无色、电极上积满铜', c:()=>anyV(v=>v.elyDone || (v.ely && !(v.solutes.cucl2 > 0.02))) }
      ]},
    { name:'检验氯离子 Cl⁻：AgNO₃ + 稀硝酸', tag:'九年级下 · 离子的检验',
      desc:'左管是氯化钠溶液，右管是碳酸钠溶液（对照）。先滴加硝酸银：两管都出白色沉淀——都是白色，光看颜色分不出来。再加稀硝酸：氯化银不溶解（证明含 Cl⁻），碳酸银溶解并冒气泡（说明是 CO₃²⁻ 造成的假象）。',
      build(){
        const t = addItem('tube'); t.x = 150; t.y = 468 - VESSELS.tube.baseY;
        addReagent(t, 'naclaq');
        const t2 = addItem('tube'); t2.x = 250; t2.y = 468 - VESSELS.tube.baseY;
        addReagent(t2, 'na2co3');
        renderChem();
        setStatus('左管氯化钠溶液、右管碳酸钠溶液。分别「＋AgNO₃」都会出现白色沉淀，再各加一次「＋稀硝酸」比较沉淀溶不溶');
      },
      steps:[
        { t:'取氯化钠溶液，滴加硝酸银溶液', c:()=>anyV(v=>v.order && v.order.indexOf('naclaq') >= 0 && v.order.indexOf('agno3') >= 0) },
        { t:'出现白色沉淀（AgCl）', c:()=>anyV(v=>(v.precip.agcl||0) > 0.05) },
        { t:'再加稀硝酸：沉淀不溶解 → 确认含 Cl⁻', c:()=>anyV(v=>v.inertLogged && !!v.inertLogged.agcl) },
        { t:'对照：碳酸钠也出白色沉淀，但加稀硝酸会溶解冒气泡（假象）', c:()=>anyV(v=>v.gasType === 'co2' && (v.precip.ag2co3||0) < 0.05) }
      ]},
    { name:'区分 SO₄²⁻ 与 CO₃²⁻：白色沉淀遇稀硝酸', tag:'九年级下 · 离子的检验',
      desc:'BaCl₂ 遇到 SO₄²⁻ 和 CO₃²⁻ 都会生成白色沉淀，光看"有白色沉淀"判断不了。加稀硝酸：沉淀溶解并冒气泡的是 BaCO₃（原溶液含 CO₃²⁻），沉淀不溶解的才是 BaSO₄（含 SO₄²⁻）。',
      build(){
        const t = addItem('tube'); t.x = 150; t.y = 468 - VESSELS.tube.baseY;
        addReagent(t, 'na2so4');
        const t2 = addItem('tube'); t2.x = 250; t2.y = 468 - VESSELS.tube.baseY;
        addReagent(t2, 'na2co3');
        renderChem();
        setStatus('左管硫酸钠溶液、右管碳酸钠溶液。两管都「＋BaCl₂」都会变白，再加稀硝酸：一个溶解冒气泡、一个不溶解——这就是区分的方法');
      },
      steps:[
        { t:'向硫酸钠溶液加氯化钡溶液，生成白色沉淀', c:()=>anyV(v=>(v.precip.baso4||0) > 0.05) },
        { t:'向碳酸钠溶液加氯化钡溶液，也是白色沉淀', c:()=>anyV(v=>(v.precip.baco3||0) > 0.05) },
        { t:'加稀硝酸：BaCO₃ 溶解并冒气泡（CO₃²⁻）', c:()=>anyV(v=>v.gasType === 'co2' && !(v.precip.baco3 > 0.05)) },
        { t:'加稀硝酸：BaSO₄ 不溶解（SO₄²⁻）', c:()=>anyV(v=>v.inertLogged && !!v.inertLogged.baso4) }
      ]},
    { name:'配制一定浓度的溶液：移液管 + 容量瓶', tag:'高中必修一 · 一定物质的量浓度溶液的配制',
      desc:'要配 100 mL 准确浓度的溶液：先用 25.00 mL 移液管准确移取待测液，全部转入 100 mL 容量瓶，加水到接近刻度后改用胶头滴管定容到刻度线，最后盖塞倒转摇匀。c = n/V，所以体积必须准到刻度线。',
      build(){
        const bk = addItem('beaker');
        bk.x = 120; bk.y = 468 - VESSELS.beaker.baseY;
        addReagent(bk, 'naoh'); addReagent(bk, 'naoh');
        const cf = addItem('cflask');
        cf.x = 330; cf.y = 468 - VESSELS.cflask.baseY;
        const pp = addItem('pipette');
        pp.x = 200; pp.y = 300; pp.rot = -22;
        renderChem();
        setStatus('先「用待测液润洗」移液管 → 「吸取 25.00 mL」→「放入容量瓶」→ 容量瓶「加蒸馏水到接近刻度」→「胶头滴管定容」→「🔄 摇匀」');
      },
      steps:[
        { t:'用待测液把移液管润洗 2～3 次', c:()=>anyV(v=>v.kind==='pipette' && !!v.rinsed) },
        { t:'移液管准确吸取 25.00 mL 待测液', c:()=>anyV(v=>v.kind==='pipette' && !!v.pip && Math.abs(v.pip.vol - 25) < 0.01) },
        { t:'25.00 mL 全部转入容量瓶（管尖残留液不能吹）', c:()=>anyV(v=>v.kind==='cflask' && (v.vol||0) >= 24.9) },
        { t:'加水到接近刻度线', c:()=>anyV(v=>v.kind==='cflask' && (v.vol||0) >= 88) },
        { t:'改用胶头滴管定容：凹液面最低处与刻度线相切', c:()=>anyV(v=>v.kind==='cflask' && Math.abs((v.vol||0) - 100) < 0.2) },
        { t:'盖塞、倒转摇匀', c:()=>anyV(v=>v.kind==='cflask' && !!v.mixed) }
      ]},
    { name:'定容误差：仰视与俯视刻度线', tag:'高中必修一 · 误差分析',
      desc:'定容时眼睛不在刻度线同一水平面上就会读错：仰视把"水多"看成"正好"，浓度偏低；俯视把"水少"看成"正好"，浓度偏高。只有平视（凹液面最低处与刻度线相切）才准确。',
      build(){
        const c1 = addItem('cflask'); c1.x = 120; c1.y = 468 - VESSELS.cflask.baseY;
        const c2 = addItem('cflask'); c2.x = 260; c2.y = 468 - VESSELS.cflask.baseY;
        const c3 = addItem('cflask'); c3.x = 400; c3.y = 468 - VESSELS.cflask.baseY;
        [c1, c2, c3].forEach(c => { addReagent(c, 'naoh'); });
        renderChem();
        setStatus('分别选中三个容量瓶：左瓶点「👁 仰视定容」、中瓶点「👁 俯视定容」、右瓶「正好到刻度线」，比较三瓶的浓度');
      },
      steps:[
        { t:'仰视定容：液面实际高于刻度线，浓度偏低', c:()=>anyV(v=>v.kind==='cflask' && v.eye==='up' && (v.vol||0) > 100.5) },
        { t:'俯视定容：液面实际低于刻度线，浓度偏高', c:()=>anyV(v=>v.kind==='cflask' && v.eye==='down' && (v.vol||0) < 99.5) },
        { t:'平视定容：凹液面最低处与刻度线相切，浓度准确', c:()=>anyV(v=>v.kind==='cflask' && v.eye==='level' && Math.abs((v.vol||0) - 100) < 0.2) }
      ]},
    { name:'蒸馏：分离酒精和水的混合液', tag:'九年级下 · 常见的酸和碱',
      desc:'乙醇沸点约 78 ℃、水 100 ℃。加热混合液时酒精先汽化，蒸气经冷凝管冷凝成液体收集起来，这就是利用沸点差异分离液体的蒸馏。',
      build(){
        const df = addItem('distflask');
        df.x = 140; df.y = 468 - VESSELS.distflask.baseY;
        addReagent(df, 'h2o');
        addReagent(df, 'etoh');
        const cd = addItem('condenser');
        cd.x = 205; cd.y = 336;
        cd.a = df.id;
        const rc = addItem('flask');
        rc.x = 305; rc.y = 468 - VESSELS.flask.baseY;
        cd.b = rc.id;
        cd.recv = 0;
        renderChem();
        setStatus('蒸馏装置已接好：点蒸馏烧瓶属性卡的「🔥 放酒精灯加热」，观察酒精蒸气在冷凝管里变回液体');
      },
      steps:[
        { t:'蒸馏烧瓶里有酒精和水的混合液，冷凝管两端都接好', c:()=>anyV(v=>v.kind==='distflask' && (v.solutes.etoh||0)>0.3) && anyV(v=>v.kind==='condenser' && !!v.a && !!v.b) },
        { t:'用酒精灯加热蒸馏烧瓶', c:()=>anyV(v=>v.kind==='distflask' && !!v.heating) },
        { t:'温度升到约 78 ℃，酒精先沸腾汽化', c:()=>anyV(v=>v.kind==='distflask' && (v.temp||0)>=77 && (v.temp||0)<=80) },
        { t:'蒸气经冷凝管冷凝，馏出液滴进接收瓶', c:()=>anyV(v=>v.kind==='flask' && (v.solutes.etoh||0)>0.3) },
        { t:'收集到约 10 mL 馏出液（较纯净的酒精）', c:()=>anyV(v=>v.kind==='flask' && (v.vol||0)>=9.5) }
      ]},
    { name:'蒸馏装置的安装（沸石 · 石棉网 · 温度计）', tag:'九年级下 · 蒸馏与分馏',
      desc:'一套规范的蒸馏装置要装三件小器材：烧瓶里放沸石作气泡核防止暴沸，瓶下垫石棉网把火焰热量摊开，温度计水银球与支管口齐平——它测的是蒸气温度，不是液体温度。',
      build(){
        const df = addItem('distflask');
        df.x = 150; df.y = 468 - VESSELS.distflask.baseY;
        addReagent(df, 'h2o');
        addReagent(df, 'etoh');
        const gz = addItem('gauze');
        gz.x = 157; gz.y = 468 - 60;
        const th = addItem('thermo');
        th.x = 60; th.y = 468 - 150;
        const cd = addItem('condenser');
        cd.x = 205; cd.y = 336; cd.a = df.id;
        const rc = addItem('flask');
        rc.x = 305; rc.y = 468 - VESSELS.flask.baseY; cd.b = rc.id;
        cd.recv = 0;
        renderChem();
        setStatus('先在药品库点「沸石」加到烧瓶，再选石棉网点「垫到最近容器下面」、选温度计点「插入最近的容器」，最后加热');
      },
      warns:[
        { m:'蒸馏烧瓶不能直接架在火焰上加热，必须垫石棉网', w:()=>false }
      ],
      steps:[
        { t:'向蒸馏烧瓶里投入几粒沸石，防止暴沸', c:()=>anyV(v=>v.kind==='distflask' && !!v.antiBump) },
        { t:'把石棉网垫在烧瓶和火焰之间', c:()=>anyV(v=>v.kind==='gauze' && !!v.under) },
        { t:'温度计的水银球插到与支管口齐平（测蒸气温度）', c:()=>anyV(v=>v.kind==='thermo' && !!v.host) },
        { t:'用酒精灯加热，温度升到约 78 ℃（酒精先汽化）', c:()=>anyV(v=>v.kind==='distflask' && !!v.heating && (v.temp||0)>=77) },
        { t:'馏出液经冷凝管滴进接收瓶，收集约 5 mL', c:()=>anyV(v=>v.kind==='flask' && (v.vol||0)>=4.5) }
      ]},
    { name:'加热试管里的液体（试管夹规范操作）', tag:'九年级上 · 走进化学实验室',
      desc:'加热试管里的液体必须用试管夹夹住试管中上部（距管口约 1/3），手握住木柄、不能接触金属夹口；先用外焰在管底来回预热，再对准液体部位集中加热，管口不要对着人。',
      build(){
        const tb = addItem('tube');
        tb.x = 300; tb.y = 468 - VESSELS.tube.baseY;
        addReagent(tb, 'h2o');
        const cp = addItem('clamp');
        cp.x = 110; cp.y = 468 - 26;
        renderChem();
        setStatus('先用试管夹夹住试管中上部，再点试管属性卡的「🔥 放酒精灯加热」');
      },
      warns:[
        { m:'加热试管不能用手拿，也不能让管口对着人（液体可能暴沸喷出）', w:()=>false }
      ],
      steps:[
        { t:'用试管夹夹住试管的中上部（距管口约 1/3 处）', c:()=>anyV(v=>v.kind==='clamp' && !!v.hold) },
        { t:'把酒精灯放到试管下方，用外焰加热', c:()=>anyV(v=>v.kind==='tube' && !!v.heating) },
        { t:'试管里的水受热沸腾', c:()=>anyV(v=>v.kind==='tube' && (v.boiling || v.temp>=99)) },
        { t:'移走酒精灯，停止加热', c:()=>!C.items.some(v=>VESSELS[v.kind] && v.heating) }
      ]},
    { name:'用坩埚钳夹取灼热的蒸发皿', tag:'九年级上 · 走进化学实验室',
      desc:'灼热的蒸发皿、燃烧匙不能直接用手拿，要用坩埚钳夹取；取下的热器材放在石棉网上冷却，不能直接放桌面。',
      build(){
        const ds = addItem('dish');
        ds.x = 300; ds.y = 468 - VESSELS.dish.baseY;
        ds.temp = 72;
        lampPlace(ds.id);
        const tg = addItem('tongs');
        tg.x = 110; tg.y = 468 - 24;
        renderChem();
        setStatus('蒸发皿正在酒精灯上灼烧，温度很高 —— 用坩埚钳夹取它，别用手');
      },
      steps:[
        { t:'酒精灯正在加热蒸发皿', c:()=>anyV(v=>v.kind==='dish' && !!v.heating) },
        { t:'蒸发皿温度升到 80 ℃ 以上（灼热）', c:()=>anyV(v=>v.kind==='dish' && (v.temp||0)>=80) },
        { t:'用坩埚钳夹住蒸发皿', c:()=>anyV(v=>v.kind==='tongs' && !!v.hold) },
        { t:'移走酒精灯，用钳子夹着蒸发皿停止加热', c:()=>anyV(v=>v.kind==='tongs' && !!v.hold) && !C.items.some(v=>VESSELS[v.kind] && v.heating) }
      ]},
    { name:'胶头滴管：吸取与逐滴滴加', tag:'九年级上 · 走进化学实验室',
      desc:'胶头滴管用于吸取和滴加少量液体：先捏瘪胶头排出空气再伸入液面以下吸取，滴加时悬空垂直、管口不伸进容器也不接触容器壁，用后立即清洗，不能倒置平放。',
      build(){
        const bk = addItem('beaker');
        bk.x = 110; bk.y = 468 - VESSELS.beaker.baseY;
        addReagent(bk, 'hcl');
        const tb = addItem('tube');
        tb.x = 350; tb.y = 468 - VESSELS.tube.baseY;
        const dr = addItem('dropper');
        dr.x = 240; dr.y = 468 - 96;
        renderChem();
        setStatus('把胶头滴管拖到烧杯旁点「💉 吸取」，再拖到试管旁「💧 滴 1 滴 / 连滴」');
      },
      warns:[
        { m:'滴管不能伸入容器内、不能接触容器壁，也不能倒置平放（会腐蚀胶头）', w:()=>false }
      ],
      steps:[
        { t:'胶头滴管吸取少量稀盐酸', c:()=>anyV(v=>v.kind==='dropper' && v.held && v.held.vol>0.01) },
        { t:'向试管中滴加液体', c:()=>anyV(v=>v.kind==='tube' && (v.vol||0)>0.01) },
        { t:'逐滴连续滴加，累计 10 滴以上', c:()=>anyV(v=>v.kind==='dropper' && (v.drops||0)>=10) },
        { t:'观察试管内液面随滴数上升（约 0.5 mL）', c:()=>anyV(v=>v.kind==='tube' && (v.vol||0)>=0.45) }
      ]},
    { name:'用胶头滴管向碳酸钠溶液中滴加稀盐酸', tag:'九年级上 · 走进化学实验室',
      desc:'滴管滴加能精确控制加入量：碳酸钠溶液里逐滴加入稀盐酸，每滴都立刻产生气泡，说明反应很快，随滴加持续进行。',
      build(){
        const tb = addItem('tube');
        tb.x = 340; tb.y = 468 - VESSELS.tube.baseY;
        addReagent(tb, 'na2co3');
        const bk = addItem('beaker');
        bk.x = 110; bk.y = 468 - VESSELS.beaker.baseY;
        addReagent(bk, 'hcl');
        const dr = addItem('dropper');
        dr.x = 230; dr.y = 468 - 96;
        renderChem();
        setStatus('先用滴管吸取稀盐酸，再向试管里的碳酸钠溶液逐滴滴入');
      },
      steps:[
        { t:'试管中盛有碳酸钠溶液', c:()=>anyV(v=>v.kind==='tube' && has(v,'na2co3')) },
        { t:'胶头滴管吸取稀盐酸', c:()=>anyV(v=>v.kind==='dropper' && v.held && v.held.vol>0.01) },
        { t:'向碳酸钠溶液中滴入 1 滴', c:()=>anyV(v=>v.kind==='dropper' && (v.drops||0)>=1) },
        { t:'继续滴加，观察到产生气泡', c:()=>anyV(v=>v.kind==='tube' && ((v.solutes.co2||0)>0.01 || v.gas)) }
      ]},
    { name:'仰视与俯视：量筒读数的误差', tag:'九年级上 · 走进化学实验室',
      desc:'量筒读数时视线必须与凹液面最低处相平。仰视读数偏小、俯视读数偏大，量取同样体积会因此多取或少取。',
      build(){
        const cy = addItem('cylinder');
        cy.x = 150; cy.y = 468 - VESSELS.cylinder.baseY;
        addReagent(cy, 'hcl'); addReagent(cy, 'hcl');
        renderChem();
        setStatus('依次点「👁 平视 / 仰视 / 俯视读数」，对比同一个液面读出来的三个数');
      },
      steps:[
        { t:'把量筒放在水平桌面上，倒入待量取的液体', c:()=>anyV(v=>v.kind==='cylinder' && (v.vol||0)>0.5) },
        { t:'平视读数：视线与凹液面最低处相平', c:()=>anyV(v=>v.kind==='cylinder' && (v.eye||'level')==='level' && (v.vol||0)>0.5) },
        { t:'仰视读数，发现读数偏小', c:()=>anyV(v=>v.kind==='cylinder' && v.eye==='up') },
        { t:'俯视读数，发现读数偏大', c:()=>anyV(v=>v.kind==='cylinder' && v.eye==='down') }
      ]},
    { name:'用量筒量取 40 mL 稀盐酸', tag:'九年级上 · 走进化学实验室',
      desc:'量筒量取液体：先倒到接近刻度，视线与凹液面最低处相平读出体积，量筒不能加热、不能作反应容器。',
      build(){
        const cy = addItem('cylinder');
        cy.x = 150; cy.y = 468 - VESSELS.cylinder.baseY;
        addReagent(cy, 'hcl'); addReagent(cy, 'hcl');
        renderChem();
        setStatus('用量筒量取 40 mL 稀盐酸：平视读数，确认恰好 40 mL');
      },
      warns:[
        { m:'量筒不能加热、也不能用来配制溶液或作反应容器（本模拟已禁用加热）', w:()=>false }
      ],
      steps:[
        { t:'把量筒放在水平桌面上', c:()=>anyV(v=>v.kind==='cylinder') },
        { t:'向量筒中倒入稀盐酸', c:()=>anyV(v=>v.kind==='cylinder' && (v.vol||0)>0.5) },
        { t:'平视读数：视线与凹液面最低处相平', c:()=>anyV(v=>v.kind==='cylinder' && (v.eye||'level')==='level' && (v.vol||0)>0.5) },
        { t:'读出体积为 40 mL', c:()=>anyV(v=>v.kind==='cylinder' && Math.abs((v.vol||0)-40)<1.2) }
      ]},
    { name:'粗盐提纯：溶解与过滤', tag:'九年级下 · 盐 化学肥料',
      desc:'粗盐里混有泥沙，先加水溶解（食盐溶、泥沙不溶），再用垫了滤纸的漏斗过滤，泥沙留在滤纸上，得到清澈的滤液。',
      build(){
        const bk = addItem('beaker');
        bk.x = 120; bk.y = 300;
        addReagent(bk, 'h2o');
        addReagent(bk, 'h2o');
        addReagent(bk, 'nacl', 4);
        addReagent(bk, 'sand', 3);
        const fn = addItem('funnel');
        fn.x = 420; fn.y = 312;
        const dst = addItem('beaker');
        dst.x = 409; dst.y = 400;
        const rod = addItem('rod');
        rod.x = 270; rod.y = 250;
        renderChem();
        setStatus('先用玻璃棒搅拌让食盐溶解，再给漏斗垫滤纸、点「🚰 过滤」');
      },
      steps:[
        { t:'烧杯中加入粗盐和蒸馏水', c:()=>anyV(v=>v.kind==='beaker' && (v.solutes.nacl||0)>0.5 && (v.solids.sand||0)>0.5) },
        { t:'用玻璃棒搅拌，使食盐全部溶解', c:()=>C.items.some(x=>x.kind==='rod' && x.stirAt) },
        { t:'在漏斗里垫好滤纸', c:()=>anyV(v=>v.kind==='funnel' && v.paper) },
        { t:'过滤，把泥沙留在滤纸上', c:()=>anyV(v=>v.kind==='funnel' && Object.keys(v.residue||{}).length > 0) }
      ]},
    { name:'粗盐提纯：溶解 · 过滤 · 蒸发结晶', tag:'九年级下 · 盐 化学肥料',
      desc:'粗盐提纯的完整流程：加水溶解（食盐溶、泥沙不溶）→ 玻璃棒搅拌 → 垫滤纸过滤除去泥沙 → 把清澈滤液倒进蒸发皿 → 加热蒸发 → 水分蒸干得到白色精盐晶体。',
      build(){
        const bk = addItem('beaker');
        bk.x = 50; bk.y = 300;
        addReagent(bk, 'h2o'); addReagent(bk, 'h2o');
        addReagent(bk, 'nacl', 4); addReagent(bk, 'sand', 3);
        const rod = addItem('rod');
        rod.x = 140; rod.y = 240;
        const fn = addItem('funnel');
        fn.x = 241; fn.y = 282;
        const dst = addItem('beaker');
        dst.x = 230; dst.y = 370;
        const d = addItem('dish');
        d.x = 440; d.y = 468 - VESSELS.dish.baseY;   /* 先坐在台面上，等用户点「放酒精灯加热」再架上灯 */
        const l = C.items.find(x => x.kind === 'lamp') || addItem('lamp');
        l.x = 552; l.y = 468 - LAMP.h;               /* 酒精灯先放在右侧空地 */
        renderChem();
        setStatus('先搅拌溶解，再过滤除泥沙，把滤液倒进蒸发皿，点「🔥 放酒精灯加热」蒸发到干');
      },
      warns:[
        { m:'蒸发时要不断用玻璃棒搅拌，防止局部过热造成液滴飞溅（本模拟已按均匀受热处理）', w:()=>false }
      ],
      steps:[
        { t:'烧杯中加入粗盐和蒸馏水', c:()=>anyV(v=>v.kind==='beaker' && (v.solutes.nacl||0)>0.5 && (v.solids.sand||0)>0.5) },
        { t:'用玻璃棒搅拌，使食盐全部溶解', c:()=>C.items.some(x=>x.kind==='rod' && x.stirAt) },
        { t:'在漏斗里垫好滤纸并过滤', c:()=>anyV(v=>v.kind==='funnel' && Object.keys(v.residue||{}).length > 0) },
        { t:'把清澈滤液倒入蒸发皿', c:()=>anyV(v=>v.kind==='dish' && (v.solutes.nacl||0)>0.3 && (v.vol||0)>0.5) },
        { t:'用酒精灯加热蒸发皿', c:()=>anyV(v=>v.kind==='dish' && v.heating) },
        { t:'水分蒸干，得到白色精盐晶体', c:()=>anyV(v=>v.kind==='dish' && (v.solids.nacl||0)>0.1) }
      ]},
    { name:'用玻璃棒搅拌加快溶解', tag:'九年级下 · 溶液',
      desc:'烧杯里加水，再加较多的食盐：先有一部分固体沉在底部，用玻璃棒不断搅拌能溶得更快；溶不动的部分说明溶液已经饱和。',
      build(){
        const bk = addItem('beaker');
        bk.x = 200; bk.y = 350;
        addReagent(bk, 'h2o');
        addReagent(bk, 'nacl', 10);
        const rod = addItem('rod');
        rod.x = 330; rod.y = 330;
        renderChem();
        setStatus('把玻璃棒插进烧杯，点属性卡的「🥄 搅拌」，看食盐溶解得多快、还剩多少');
      },
      steps:[
        { t:'向烧杯中加入蒸馏水', c:()=>anyV(v=>v.kind==='beaker' && (v.vol||0)>=10) },
        { t:'加入氯化钠固体', c:()=>anyV(v=>(v.solids.nacl||0)>0.02 || (v.solutes.nacl||0)>0.02) },
        { t:'把玻璃棒插进烧杯', c:()=>C.items.some(x=>x.kind==='rod' && x.host) },
        { t:'用玻璃棒搅拌，让食盐尽快溶解', c:()=>C.items.some(x=>x.kind==='rod' && x.stirAt) }
      ]},
    { name:'大理石制取二氧化碳并通入石灰水', tag:'九年级上 · 碳和碳的氧化物',
      desc:'锥形瓶里大理石与稀盐酸产生二氧化碳，通入澄清石灰水先变浑浊；继续通入过量二氧化碳，浑浊又会消失。',
      build(){
        const fl = addItem('flask');
        fl.x = 320; fl.y = 330;
        addReagent(fl, 'caco3', 3);
        addReagent(fl, 'hcl');
        const tb = addItem('tube');
        tb.x = 180; tb.y = 340;
        addReagent(tb, 'caoh2');
        addReagent(tb, 'caoh2');
        const ho = addItem('hose');
        ho.a = fl.id; ho.b = tb.id;
        renderChem();
        setStatus('把二氧化碳通入澄清石灰水，观察浑浊程度的变化');
      },
      steps:[
        { t:'试管里加入澄清石灰水', c:()=>anyV(v=>v.kind==='tube' && (v.solutes.caoh2||0)>0.5) },
        { t:'用导管把生成的气体通入石灰水', c:()=>anyV(h=>h.kind==='hose' && h.a && h.b && (h.flow||0)>0) },
        { t:'观察到石灰水变浑浊（白色沉淀）', c:()=>anyV(v=>(v.precip.caco3p||0)>0.3) },
        { t:'继续通入过量二氧化碳，沉淀消失', c:()=>anyV(v=>v.bicLogged) }
      ]},
    { name:'向上排空气法收集二氧化碳', tag:'九年级上 · 碳和碳的氧化物',
      desc:'大理石与稀盐酸反应生成二氧化碳，气体经导管送到正放集气瓶的瓶底，把瓶里的空气从瓶口顶出去，最后盖玻璃片。',
      build(){
        const fl = addItem('flask');
        fl.x = 300; fl.y = 330;
        addReagent(fl, 'caco3', 2);
        addReagent(fl, 'hcl');
        const jar = addItem('gasjar');
        jar.x = 96; jar.y = 380;
        const ho = addItem('hose');
        ho.a = fl.id; ho.b = jar.id;
        renderChem();
        setStatus('二氧化碳比空气重，会沉在瓶底把空气顶出去，所以导管要伸到瓶底');
      },
      warns:[
        { m:'导管要伸到集气瓶底部，瓶口用玻璃片半盖着，才能把空气排干净',
          w:()=>false }
      ],
      steps:[
        { t:'把集气瓶正放在台面上，导管伸到瓶底', c:()=>anyV(h=>h.kind==='hose' && h.a && h.b) },
        { t:'大理石与稀盐酸反应，收集二氧化碳', c:()=>anyV(v=>v.kind==='gasjar' && v.gasType==='co2') },
        { t:'集满一瓶二氧化碳', c:()=>anyV(v=>v.kind==='gasjar' && v.gasType==='co2' && (v.solutes.co2||0)>=0.6) },
        { t:'用玻璃片盖住瓶口', c:()=>anyV(v=>v.kind==='gasjar' && v.covered) }
      ]},
    { name:'木炭还原氧化铜：黑色变红，石灰水变浑浊', tag:'九年级上 · 碳和碳的氧化物',
      desc:'把木炭粉和氧化铜混合均匀装进试管，用酒精灯加热（试管口略向下倾斜）。黑色粉末中渐渐出现红色的铜，生成的气体经导管通入澄清石灰水，石灰水变浑浊——说明木炭在高温下夺走了氧化铜里的氧，碳有还原性。',
      build(){
        const t = addItem('tube'); t.x = 230; t.y = 468 - VESSELS.tube.baseY;
        addReagent(t, 'cuo', 6);
        addReagent(t, 'carbon', 2);
        const tb = addItem('tube'); tb.x = 470; tb.y = 468 - VESSELS.tube.baseY;
        addReagent(tb, 'caoh2'); addReagent(tb, 'caoh2'); addReagent(tb, 'caoh2');
        const ho = addItem('hose'); ho.a = t.id; ho.b = tb.id;
        lampPlace(t.id);
        renderChem();
        setStatus('木炭粉与氧化铜混合加热，产生的气体通入澄清石灰水');
      },
      warns:[
        { m:'木炭粉和氧化铜要<b>混合均匀</b>，而且要<b>高温加热</b>，常温下不反应', w:()=>false },
        { m:'实验结束要先<b>撤导管</b>再停止加热，防止石灰水倒吸入热试管', w:()=>false }
      ],
      steps:[
        { t:'试管里装入木炭粉和氧化铜（黑色混合物）', c:()=>anyV(v=>v.kind==='tube' && everHad(v,'carbon') && everHad(v,'cuo')) },
        { t:'用导管把试管与澄清石灰水连接起来', c:()=>anyV(h=>h.kind==='hose' && h.a && h.b) },
        { t:'用酒精灯加热混合物', c:()=>anyV(v=>everHad(v,'cuo') && v.heating) },
        { t:'黑色粉末中出现红色的铜', c:()=>anyV(v=>(v.solids.cu||0) > 0.1) },
        { t:'生成的气体使澄清石灰水变浑浊', c:()=>anyV(v=>(v.precip.caco3p||0) >= 0.15 || v.bicStart) }
      ]},
    { name:'一氧化碳还原氧化铁：红棕色变黑', tag:'九年级上 · 碳和碳的氧化物',
      desc:'把一氧化碳通入装有红棕色氧化铁粉末的试管里并加热，红棕色粉末渐渐变成黑色（铁），生成的气体使澄清石灰水变浑浊——这就是工业炼铁的原理。一氧化碳有毒，实验要在通风处进行，尾气必须点燃或用气球收集。',
      build(){
        const t = addItem('tube'); t.x = 230; t.y = 468 - VESSELS.tube.baseY;
        t.solids = { fe2o3: 4 };
        addReagent(t, 'co'); addReagent(t, 'co'); addReagent(t, 'co'); addReagent(t, 'co');
        const tb = addItem('tube'); tb.x = 470; tb.y = 468 - VESSELS.tube.baseY;
        addReagent(tb, 'caoh2'); addReagent(tb, 'caoh2'); addReagent(tb, 'caoh2');
        const ho = addItem('hose'); ho.a = t.id; ho.b = tb.id;
        lampPlace(t.id);
        renderChem();
        setStatus('一氧化碳通过灼热的氧化铁，观察粉末颜色变化与石灰水');
      },
      warns:[
        { m:'一氧化碳<b>有毒</b>（无色无味，容易与血红蛋白结合），必须在通风处操作，<b>尾气要点燃或收集</b>', w:()=>false },
        { m:'实验结束要先<b>停止通一氧化碳</b>再熄灭酒精灯，防止空气进入把新生成的铁重新氧化', w:()=>false }
      ],
      steps:[
        { t:'试管里装入红棕色的氧化铁粉末', c:()=>anyV(v=>v.kind==='tube' && (everHad(v,'fe2o3') || (v.solids.fe2o3||0) > 0.05 || (v.solids.fepow||0) > 0.05)) },
        { t:'向试管中通入一氧化碳', c:()=>anyV(v=>everHad(v,'co')) },
        { t:'用导管把试管与澄清石灰水连接起来', c:()=>anyV(h=>h.kind==='hose' && h.a && h.b) },
        { t:'用酒精灯加热，红棕色粉末逐渐变黑（生成铁）', c:()=>anyV(v=>(v.solids.fepow||0) > 0.1) },
        { t:'生成的气体使澄清石灰水变浑浊（生成二氧化碳）', c:()=>anyV(v=>(v.precip.caco3p||0) >= 0.15 || v.bicStart) }
      ]},
    { name:'二氧化碳与水：石蕊变红，加热又变紫', tag:'九年级上 · 碳和碳的氧化物',
      desc:'把二氧化碳通入加了紫色石蕊试液的蒸馏水中，溶液由紫变红（二氧化碳与水生成碳酸，显酸性）；再给试管加热，红色又褪回紫色——碳酸不稳定，受热就分解。',
      build(){
        const fl = addItem('flask'); fl.x = 160; fl.y = 468 - VESSELS.flask.baseY;
        addReagent(fl, 'caco3', 3); addReagent(fl, 'hcl');
        const tb = addItem('tube'); tb.x = 420; tb.y = 468 - VESSELS.tube.baseY;
        addReagent(tb, 'h2o'); addReagent(tb, 'h2o'); addReagent(tb, 'h2o'); addReagent(tb, 'litmus'); addReagent(tb, 'litmus');
        const ho = addItem('hose'); ho.a = fl.id; ho.b = tb.id;
        lampPlace(tb.id);
        renderChem();
        setStatus('大理石与稀盐酸产生二氧化碳，通入含石蕊的蒸馏水，再加热试管');
      },
      warns:[
        { m:'石蕊变红是<b>碳酸</b>的酸性造成的，不是二氧化碳本身；干燥的二氧化碳不能使干燥石蕊纸变色', w:()=>false },
        { m:'加热后红色褪去，是因为碳酸受热分解（H₂CO₃ —Δ→ H₂O + CO₂↑）', w:()=>false }
      ],
      steps:[
        { t:'试管里加入蒸馏水和几滴紫色石蕊试液', c:()=>anyV(v=>v.kind==='tube' && (v.solutes.litmus||0) > 0 && (v.vol||0) > 0.3) },
        { t:'把生成的二氧化碳经导管通入试管', c:()=>anyV(v=>(v.solutes.co2||0) > 0.15) },
        { t:'溶液由紫变红 —— 碳酸显酸性（pH 小于 7）', c:()=>anyV(v=>v.kind==='tube' && (v.solutes.co2||0) > 0.15 && (v.solutes.litmus||0) > 0) },
        { t:'加热试管，红色又变回紫色（碳酸分解）', c:()=>anyV(v=>v.carbGone && (v.solutes.litmus||0) > 0) }
      ]},
    { name:'排水法收集一瓶氧气', tag:'九年级上 · 制取氧气',
      desc:'过氧化氢在二氧化锰催化下放出氧气，气体经导管进入倒扣在水槽里的集气瓶，把瓶里的水顶出去。',
      build(){
        const tr = addItem('trough');
        tr.x = 56; tr.y = 372; tr.vol = 600; tr.solutes = { h2o: 600 };
        const jar = addItem('gasjar');
        jar.inverted = true; jar.vol = 250; jar.x = 104; jar.y = tr.y - 30;   /* 瓶口插进水面以下 */
        const fl = addItem('flask');
        fl.x = 300; fl.y = 320;
        addReagent(fl, 'mno2', 0.5);
        addReagent(fl, 'h2o2');
        const ho = addItem('hose');
        ho.a = fl.id; ho.b = jar.id;
        renderChem();
        setStatus('过氧化氢正在分解放出氧气，气体沿导管进入倒扣的集气瓶，观察瓶内水面下降');
      },
      warns:[
        { m:'导管口要伸到集气瓶口附近，等气泡连续均匀冒出再开始收集',
          w:()=>false }
      ],
      steps:[
        { t:'给水槽注水，把集气瓶灌满水倒扣进去', c:()=>anyV(v=>v.kind==='gasjar' && v.inverted && v.vol > 200) },
        { t:'把导管口对准倒扣的集气瓶口', c:()=>anyV(h=>h.kind==='hose' && h.a && h.b) },
        { t:'收集到氧气，瓶内水面逐渐下降', c:()=>anyV(v=>v.kind==='gasjar' && v.inverted && v.vol < 200) },
        { t:'瓶里的水被完全排出，集满一瓶氧气', c:()=>anyV(v=>v.kind==='gasjar' && v.inverted && v.vol <= 4) }
      ]},
    { name:'硫粉在空气中燃烧', tag:'九年级上 · 氧气',
      desc:'用燃烧匙取少量硫粉，直接在空气中点燃，观察火焰颜色与生成物的气味（对比纯氧中的蓝紫色火焰）。',
      build(){
        const s = addItem('spoon');
        addReagent(s, 'sulfur', 1);
        renderChem();
        setStatus('点燃燃烧匙里的硫粉，注意观察火焰颜色');
      },
      warns:[
        { m:'硫燃烧生成二氧化硫，有刺激性气味，实验要在通风处进行',
          w:()=>false }
      ],
      steps:[
        { t:'用燃烧匙取少量硫粉', c:()=>anyV(v=>v.kind==='spoon' && everHad(v,'sulfur')) },
        { t:'在空气中点燃硫粉', c:()=>anyV(v=>v.kind==='spoon' && v.airBurned==='sulfur') },
        { t:'观察到淡蓝色火焰、闻到刺激性气味', c:()=>anyV(v=>v.kind==='spoon' && v.airTint==='violet') }
      ]},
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
  ],
  phy: [
    { name:'串联电路电流规律', tag:'九年级 · 电流和电路',
      desc:'串联电路中电流处处相等，移动滑片可改变灯泡亮度。',
      build(){ preset('series', true); },
      steps:[
        { t:'闭合开关，电路接通', c:()=>P.parts.some(p=>p.type==='switch' && p.props.closed) && P.res && P.res.ok },
        { t:'移动滑动变阻器滑片，观察电流变化', c:()=>{ const r=P.parts.find(p=>p.type==='rheostat'); return !!r && Math.abs(r.props.ratio-0.5)>0.05; } },
        { t:'打开数据表并记录一组数据', c:()=>$('#phy-dtable').classList.contains('on') }
      ]},
    { name:'并联电路电流规律', tag:'九年级 · 电流和电路',
      desc:'并联电路各支路电压相等，干路电流等于各支路电流之和。',
      build(){ preset('parallel', true); },
      steps:[
        { t:'闭合开关，两灯同时发光', c:()=>P.parts.some(p=>p.type==='switch' && p.props.closed) && P.res && P.res.ok },
        { t:'切换到电路图视图观察连接方式', c:()=>P.mode==='sym' },
        { t:'打开数据表记录数据', c:()=>$('#phy-dtable').classList.contains('on') }
      ]},
    { name:'伏安法测小灯泡电阻', tag:'九年级 · 欧姆定律',
      desc:'用电压表和电流表测出灯泡两端电压与电流，由 R=U/I 求电阻。',
      build(){ preset('ohm', true); },
      steps:[
        { t:'闭合开关，读出电压表与电流表示数', c:()=>P.parts.some(p=>p.type==='switch' && p.props.closed) && P.res && P.res.ok },
        { t:'记录第一组 U、I 数据', c:()=>DT.rows.length>0 },
        { t:'改变电压再记录一组数据', c:()=>DT.rows.length>=2 }
      ]},
    { name:'滑动变阻器的作用', tag:'九年级 · 电压 电阻',
      desc:'改变接入电路的电阻值，观察电流与灯泡亮度随之变化。',
      build(){ preset('series', true); },
      steps:[
        { t:'闭合开关', c:()=>P.parts.some(p=>p.type==='switch' && p.props.closed) && P.res && P.res.ok },
        { t:'滑片移到阻值最小端', c:()=>{ const r=P.parts.find(p=>p.type==='rheostat'); return !!r && r.props.ratio<0.15; } },
        { t:'滑片移到阻值最大端，比较灯泡亮度', c:()=>{ const r=P.parts.find(p=>p.type==='rheostat'); return !!r && r.props.ratio>0.85; } }
      ]},
    { name:'电磁铁的磁性强弱', tag:'九年级 · 电与磁',
      desc:'线圈通电产生磁性，匝数越多、电流越大磁性越强，断电即失去磁性。',
      build(){ preset('magnet', true); },
      steps:[
        { t:'闭合开关，电磁铁通电', c:()=>P.parts.some(p=>p.type==='switch' && p.props.closed) && P.res && P.res.ok },
        { t:'观察电磁铁吸起大头针（磁性显示）', c:()=>{ const e=P.parts.find(p=>p.type==='electromagnet'); const br=e && P.res && P.res.branch[e.id]; return !!(br && Math.abs(br.I)>0.03); } },
        { t:'把线圈匝数改为 300 匝，磁性变强', c:()=>P.parts.some(p=>p.type==='electromagnet' && p.props.turns===300) },
        { t:'断开开关，磁性消失、大头针落下', c:()=>P.parts.some(p=>p.type==='switch' && !p.props.closed) }
      ]},
    { name:'电动机的转速与反转', tag:'九年级 · 电与磁',
      desc:'通电线圈在磁场中受力转动，电流越大转速越快，电源反接则反转。',
      build(){ preset('motor', true); },
      steps:[
        { t:'闭合开关，让电动机转起来', c:()=>P.parts.some(p=>p.type==='switch' && p.props.closed) && P.res && P.res.ok },
        { t:'观察电动机转动（转速显示）', c:()=>{ const m=P.parts.find(p=>p.type==='motor'); const br=m && P.res && P.res.branch[m.id]; return !!(br && Math.abs(br.I)>0.02); } },
        { t:'移动滑动变阻器滑片，改变转速', c:()=>{ const r=P.parts.find(p=>p.type==='rheostat'); return !!r && (r.props.ratio<0.15 || r.props.ratio>0.85); } },
        { t:'在属性卡里切换为“反接电源”，电动机反转', c:()=>P.parts.some(p=>p.type==='motor' && !!p.props.rev) }
      ]},
    { name:'测量小灯泡的额定功率', tag:'九年级 · 电功率',
      desc:'小灯泡额定电压 2.5 V（电阻 10 Ω）。用滑动变阻器把灯泡电压调到额定值，读出电流，由 P = UI 求出额定功率，再改变电压比较实际功率。',
      build(){
        preset('series', true);
        const bulb = P.parts.find(p => p.type === 'bulb');
        if (bulb) P.sel = bulb.id;
        setStatus2('移动滑动变阻器滑片，把灯泡两端电压调到 2.5 V 后记录 U、I，P = UI 即为额定功率', true);
        renderPhyInspector();
      },
      warns:[
        { m:'灯泡两端电压已超过 2.5 V 额定值，长期过压会烧坏灯丝',
          w:()=>{ const b=P.parts.find(p=>p.type==='bulb'); const br=b&&P.res&&P.res.branch[b.id]; return !!(br&&br.U>2.8); } }
      ],
      steps:[
        { t:'闭合开关，小灯泡发光', c:()=>P.parts.some(p=>p.type==='switch'&&p.props.closed)&&P.res&&P.res.ok&&P.res.bulb>0.02 },
        { t:'移动滑片，使灯泡两端电压接近 2.5 V', c:()=>{ const b=P.parts.find(p=>p.type==='bulb'); const br=b&&P.res&&P.res.branch[b.id]; return !!(br&&Math.abs(br.U-2.5)<0.18); } },
        { t:'点“记录当前读数”，记下额定电压下的 U、I', c:()=>DT.rows.length>=1 },
        { t:'读出额定功率 P = UI（2.5 V 时约 0.63 W）', c:()=>DT.rows.some(r=>Math.abs(r.U-2.5)<0.18) },
        { t:'把电压调低到 1.5 V 左右，再记录一组，比较实际功率变小', c:()=>DT.rows.length>=2&&DT.rows[DT.rows.length-1].P<DT.rows[0].P }
      ]},
    { name:'焦耳定律：电流的热效应', tag:'九年级 · 电功率',
      desc:'两个不同阻值的电阻串联，电流相同、通电时间相同，由 Q = I²Rt 可知电阻大的发热多。右侧显示各元件的发热量与温升。',
      build(){
        P.parts = []; P.wires = []; P.sel = null; P.pending = null;
        energyReset();
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const wire=(a,ta,b,tb)=>P.wires.push({a:key(a.id,ta),b:key(b.id,tb)});
        const bat=mk('battery',40,70,{voltage:6});
        const sw=mk('switch',190,76,{closed:false});
        const r1=mk('resistor',330,70,{r:5});
        const r2=mk('resistor',330,250,{r:20});
        wire(bat,1,sw,0); wire(sw,1,r1,0); wire(r1,1,r2,0); wire(r2,1,bat,0);
        P.sel=r2.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('两电阻串联，电流相同：5 Ω 与 20 Ω 的发热量之比应为 1:4（Q = I²Rt）', true);
      },
      steps:[
        { t:'闭合开关，让两电阻同时通电', c:()=>P.parts.some(p=>p.type==='switch'&&p.props.closed)&&P.res&&P.res.ok&&P.res.active },
        { t:'通电 5 s 以上，观察两个电阻的发热量', c:()=>EN.t>=5 },
        { t:'比较发热量：20 Ω 电阻约为 5 Ω 的 4 倍', c:()=>{ const a=P.parts.filter(p=>p.type==='resistor').map(p=>energyOf(p.id).Q); return a.length>=2&&Math.min(...a)>0.2&&Math.max(...a)/Math.min(...a)>3.2; } },
        { t:'观察电阻温度上升（属性卡“导体温升”）', c:()=>P.parts.some(p=>p.type==='resistor'&&(p.props.heatT||0)>3) },
        { t:'断开开关，温度开始下降（停止发热、散热）', c:()=>P.parts.some(p=>p.type==='switch'&&!p.props.closed)&&P.parts.some(p=>p.type==='resistor'&&(p.props.heatT||0)>0.5) }
      ]},
    { name:'测量电源的电动势和内阻', tag:'高中 · 恒定电流',
      desc:'电池有内阻，路端电压 U = E − Ir。改变滑动变阻器得到多组 U、I，作 U–I 图：纵截距是电动势 E，斜率绝对值是内阻 r。',
      build(){
        P.parts = []; P.wires = []; P.sel = null; P.pending = null;
        energyReset();
        DT.rows = [];
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const wire=(a,ta,b,tb)=>P.wires.push({a:key(a.id,ta),b:key(b.id,tb)});
        const bat=mk('battery',40,70,{voltage:6,r:1.5});
        const sw=mk('switch',190,76,{closed:false});
        const am=mk('ammeter',310,66,{range:3});
        const rhe=mk('rheostat',470,66,{rmax:20,ratio:0.9});
        const vm=mk('voltmeter',470,290,{range:15});
        wire(bat,1,sw,0); wire(sw,1,am,0); wire(am,1,rhe,0); wire(rhe,1,bat,0);
        wire(vm,2,bat,1); wire(vm,1,bat,0);   /* 电压表用 15 V 量程柱并接在电池两端，测路端电压 */
        P.sel=bat.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('改变滑动变阻器接入阻值，记录 3 组以上 (U, I)：U = E − Ir，直线纵截距为 E、斜率为 −r', true);
      },
      warns:[
        { m:'滑动变阻器接入阻值太小，电流过大，内阻上消耗的功率会迅速升高（实际电池会发烫）',
          w:()=>{ const r=P.parts.find(p=>p.type==='rheostat'); return !!r && r.props.ratio<0.12 && P.res && P.res.active; } }
      ],
      steps:[
        { t:'闭合开关，电路接通（电压表测路端电压）', c:()=>P.parts.some(p=>p.type==='switch'&&p.props.closed)&&P.res&&P.res.ok&&P.res.active },
        { t:'移动滑片取第一个阻值，记录一组 U、I', c:()=>DT.rows.length>=1 },
        { t:'再改变两次阻值，共记录 3 组以上数据', c:()=>DT.rows.length>=3 },
        { t:'观察 U–I 直线：电流越大，路端电压越低', c:()=>{ const f=fitEMF(); return !!f && f.r>0.2; } },
        { t:'读出拟合结果：E 与 r（图中虚线为拟合直线）', c:()=>{ const f=fitEMF(); return !!f && f.r2>0.9&&f.E>1; } }
      ]},
    { name:'用多用电表测电阻', tag:'高中 · 恒定电流',
      desc:'欧姆挡内部有电池，表盘刻度反向且不均匀（右端 0 Ω、左端 ∞）。每次换挡都要短接表笔调零；测电阻必须先把电阻从电路中断开。',
      build(){
        P.parts = []; P.wires = []; P.sel = null; P.pending = null;
        energyReset();
        DT.rows = [];
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const wire=(a,ta,b,tb)=>P.wires.push({a:key(a.id,ta),b:key(b.id,tb)});
        const bat=mk('battery',40,64,{voltage:6,r:0.5});
        const sw=mk('switch',186,70,{closed:true});
        const rx=mk('resistor',330,66,{r:10});
        wire(bat,1,sw,0); wire(sw,1,rx,0); wire(rx,1,bat,0);
        const mm=mk('ohmmeter',300,300,{mult:1});
        P.sel=mm.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('先把开关断开（断电测量）→ 选 ×1 挡 → 短接表笔调零 → 表笔接到 10 Ω 电阻两端读数', true);
      },
      warns:[
        { m:'带电测量：被测电阻仍在通电电路中，欧姆表读数无效，且会损坏表头',
          w:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.live); } },
        { m:'未调零就测量：欧姆表内阻偏大，指针不满偏，读数会系统性偏大',
          w:()=>{ const o=P.res&&P.res.ohm; const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(o&&mm&&o.connected&&!o.shorted&&mm.props.zeroedAt!==(mm.props.mult||1)); } }
      ],
      steps:[
        { t:'断开开关，让被测电阻脱离电源', c:()=>P.parts.some(p=>p.type==='switch'&&!p.props.closed) },
        { t:'把多用电表选到 ×1 挡', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&(mm.props.mult||1)===1); } },
        { t:'两表笔短接，转动调零旋钮使指针到 0 Ω（右端满偏）', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&mm.props.zeroedAt===(mm.props.mult||1)); } },
        { t:'表笔分别接电阻两端，指针停下读出阻值', c:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.connected&&!o.shorted&&o.read!=null&&!o.live); } },
        { t:'读数应为 10 Ω 左右（指针落在中值附近，读数最准）', c:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.read!=null&&Math.abs(o.read-10)<0.5); } }
      ]},
    { name:'用多用电表测电压和电流', tag:'高中 · 恒定电流',
      desc:'同一块表换挡就能测电压和电流：直流电压挡内阻极大、必须并联；直流电流挡内阻极小、必须串联。用 U/I 反算电阻可验证欧姆定律。',
      build(){
        P.parts = []; P.wires = []; P.sel = null; P.pending = null;
        energyReset();
        DT.rows = [];
        P.mmU = 0;
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const wire=(a,ta,b,tb)=>P.wires.push({a:key(a.id,ta),b:key(b.id,tb)});
        const bat=mk('battery',36,58,{voltage:6,r:0.5});
        const sw=mk('switch',182,64,{closed:false});
        const rx=mk('resistor',318,58,{r:10});
        const rhe=mk('rheostat',470,58,{rmax:20,ratio:0.5});
        wire(bat,1,sw,0); wire(sw,1,rx,0); wire(rx,1,rhe,0); wire(rhe,1,bat,0);
        const mm=mk('ohmmeter',250,300,{mode:'dcv',dcv:10});
        wire(mm,0,rx,0); wire(mm,1,rx,1);      /* 初始：电压挡并联在定值电阻两端 */
        P.sel=mm.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('先闭合开关，用电压挡并联读出 10 Ω 电阻两端的电压；再切电流挡、改成串联测电流，最后用 U/I 反算电阻', true);
      },
      warns:[
        { m:'电压挡串联进电路：内阻极大，干路电流几乎为零，灯泡/电阻都不工作',
          w:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.mode==='dcv'&&o.miswire==='series'); } },
        { m:'电流挡并联在电源两端：内阻只有 0.05 Ω，等于短路，会烧表',
          w:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.mode==='dca'&&o.miswire==='parallel'); } }
      ],
      steps:[
        { t:'闭合开关，让电阻与变阻器串联通电', c:()=>P.parts.some(p=>p.type==='switch'&&p.props.closed)&&P.res&&P.res.ok&&P.res.active },
        { t:'多用电表用直流电压挡，并联在 10 Ω 电阻两端读电压', c:()=>{ const o=P.res&&P.res.ohm; if(o&&o.mode==='dcv'&&o.U>1){ P.mmU=o.U; } return !!(o&&o.mode==='dcv'&&o.U>1&&!o.miswire); } },
        { t:'把表切到直流电流挡（0.6 A）', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&mm.props.mode==='dca'); } },
        { t:'把表笔改成串联接入干路，读出电流 I', c:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.mode==='dca'&&o.I>0.05&&!o.over); } },
        { t:'用 U/I 反算电阻，应接近 10 Ω（欧姆定律）', c:()=>{ const o=P.res&&P.res.ohm; const U=P.mmU||0; return !!(o&&o.mode==='dca'&&o.I>0.05&&U>1&&Math.abs(U/o.I-10)/10<0.08); } }
      ]},
    { name:'用多用电表检查电路故障', tag:'高中 · 恒定电流',
      desc:'灯泡不亮时，用多用电表的通断挡逐段检查：蜂鸣说明这一段是通的，不响就是断在这里。本例中灯泡灯丝已烧断，先用机械调零校准指针零位，再用通断挡找出故障元件。',
      build(){
        P.parts = []; P.wires = []; P.sel = null; P.pending = null;
        energyReset();
        DT.rows = [];
        P.mmFound = false;
        P.mmSelfTest = false;
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const wire=(a,ta,b,tb)=>P.wires.push({a:key(a.id,ta),b:key(b.id,tb)});
        const bat=mk('battery',36,58,{voltage:6,r:0.5});
        const sw=mk('switch',182,64,{closed:false});
        const bulb=mk('bulb',300,44,{burned:true});     /* 灯丝烧断 */
        const rx=mk('resistor',430,58,{r:10});
        wire(bat,1,sw,0); wire(sw,1,bulb,0); wire(bulb,1,rx,0); wire(rx,1,bat,0);
        const mm=mk('ohmmeter',250,300,{mode:'cont',mechErr:0.06});   /* 新表：机械零位偏 6 % */
        P.sel=mm.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('用电器不工作：先做机械调零，再选通断挡，逐段检查导线与元件——蜂鸣的是通的，不响的就是断点', true);
      },
      warns:[
        { m:'通断挡带电测量：表内电池与电路电源冲突，读数不可信且可能损坏表头',
          w:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.mode==='cont'&&o.live); } }
      ],
      steps:[
        { t:'断开开关，让待查电路脱离电源', c:()=>P.parts.some(p=>p.type==='switch'&&!p.props.closed) },
        { t:'先做机械调零：把指针校到左端 0 位', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&Math.abs(mm.props.mechErr||0)<0.005); } },
        { t:'把多用电表选到通断挡，两表笔短接应蜂鸣', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); const o=P.res&&P.res.ohm; if(mm&&mm.props.mode==='cont'&&o&&o.shorted) P.mmSelfTest=true; return !!(mm&&mm.props.mode==='cont'&&P.mmSelfTest); } },
        { t:'表笔接定值电阻两端：应蜂鸣（该元件是通的）', c:()=>{ const o=P.res&&P.res.ohm; const rx=P.parts.find(p=>p.type==='resistor'); const ok=!!(o&&o.mode==='cont'&&o.beep&&rx&&o.targetId===rx.id); if(ok) P.mmFound=true; return ok; } },
        { t:'表笔接灯泡两端：不蜂鸣，说明灯丝已断——故障就在这里', c:()=>{ const o=P.res&&P.res.ohm; const bl=P.parts.find(p=>p.type==='bulb'); return !!(P.mmFound&&o&&o.mode==='cont'&&bl&&o.targetId===bl.id&&!o.beep); } }
      ]},
    { name:'正确选择欧姆挡的倍率', tag:'高中 · 恒定电流',
      desc:'欧姆挡刻度不均匀，只有指针落在中值附近读数才准。测 1 kΩ 电阻若用 ×1 挡，指针几乎不动（挤在左端）；换到 ×100 挡指针落到中值附近，读数才可靠——换挡后必须重新短接调零。',
      build(){
        P.parts = []; P.wires = []; P.sel = null; P.pending = null;
        energyReset();
        DT.rows = [];
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const rx=mk('resistor',300,120,{r:1000});      /* 1 kΩ 大电阻 */
        const mm=mk('ohmmeter',250,300,{mode:'ohm',mult:1,zeroedAt:0});
        const wire=(a,ta,b,tb)=>P.wires.push({a:key(a.id,ta),b:key(b.id,tb)});
        wire(mm,0,rx,0); wire(mm,1,rx,1);              /* 表笔已接在电阻两端，专注练习选挡 */
        P.sel=mm.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('先用 ×1 挡测这只 1 kΩ 电阻，看看指针停在哪里；再换到合适的倍率——指针落在中值附近读数最准', true);
      },
      warns:[],
      steps:[
        { t:'多用电表选 ×1 挡并短接调零', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&mm.props.mode==='ohm'&&(mm.props.mult||1)===1&&mm.props.zeroedAt===1); } },
        { t:'用 ×1 挡测电阻：指针几乎不动（挤在左端），指示要换大倍率', c:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.mode==='ohm'&&o.connected&&o.band==='high'); } },
        { t:'换到 ×100 挡', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&(mm.props.mult||1)===100); } },
        { t:'换挡后重新短接调零（×100 挡）', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&mm.props.zeroedAt===100); } },
        { t:'×100 挡重测：指针落在中值附近，读数约 1.0 kΩ', c:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.mode==='ohm'&&o.mult===100&&!o.band&&o.read!=null&&Math.abs(o.read-1000)<60); } }
      ]},
    { name:'用多用电表测交流电压', tag:'高中 · 交变电流',
      desc:'多用电表的交流电压挡读的是交流电的<b>有效值</b>。把表笔并联在交流电源两端，选择合适量程，读出的 6.00 V 就是有效值；而电压峰值 Uₘ = √2 · U ≈ 8.49 V。表笔接反不影响读数——交流电没有固定的正负极。',
      build(){
        P.parts = []; P.wires = []; P.sel = null; P.pending = null;
        energyReset();
        DT.rows = [];
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const ac=mk('acsource',60,80,{rms:6,freq:50,r:0});
        const sw=mk('switch',230,86,{closed:false});            /* 一开始断开，练习先闭合并联回路 */
        const rs=mk('resistor',480,80,{r:20});
        const mm=mk('ohmmeter',300,320,{mode:'ohm',mult:1,mechErr:0});
        const wire=(a,ta,b,tb)=>P.wires.push({a:key(a.id,ta),b:key(b.id,tb)});
        wire(ac,1,sw,0); wire(sw,1,rs,0); wire(rs,1,ac,0);
        wire(mm,0,ac,1); wire(mm,1,ac,0);                      /* 表笔已并联在交流电源两端 */
        P.sel=mm.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('多用电表现在是欧姆挡——测交流电压前先换到交流电压挡，并把量程选对', true);
      },
      warns:[],
      steps:[
        { t:'把多用电表换到<b>交流电压挡</b>', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&mm.props.mode==='acv'); } },
        { t:'量程选 10 V~（被测约 6 V，10 V 挡指针在 60% 处最清楚）', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&mm.props.mode==='acv'&&(mm.props.acv||10)===10); } },
        { t:'闭合开关，让交流电源接入电路', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); return !!(sw&&sw.props.closed); } },
        { t:'读出电压有效值约 6.00 V（表笔并联在电源两端）', c:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.mode==='acv'&&!o.over&&o.U>5.5&&o.U<6.5); } },
        { t:'再换到 250 V~ 挡比一比：指针只偏到约 2%，读数仍约 6.0 V——量程不是越大越好', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); const o=P.res&&P.res.ohm; return !!(mm&&mm.props.mode==='acv'&&mm.props.acv===250&&o&&!o.over&&o.U>5.5&&o.U<6.5); } }
      ]},
    { name:'电流表内接与外接的误差', tag:'高中 · 恒定电流',
      desc:'电流表有内阻 0.1 Ω、电压表有内阻 3 kΩ，两种接法都带系统误差：<b>内接法</b>把电流表内阻算进被测电阻，测得的 R = U/I <b>偏大</b>；<b>外接法</b>让电压表分走一部分电流，测得的 R <b>偏小</b>。被测电阻远大于临界值 √(R_A·R_V) ≈ √(0.1×3000) ≈ 17 Ω 时用内接法，远小于时用外接法。',
      build(){
        P.parts = []; P.wires = []; P.sel = null; P.pending = null;
        energyReset();
        DT.rows = [];
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const wire=(a,ta,b,tb)=>P.wires.push({a:key(a.id,ta),b:key(b.id,tb)});
        const bat=mk('battery',40,70,{voltage:2.5,r:0});
        const sw=mk('switch',190,76,{closed:false});
        const am=mk('ammeter',330,66,{range:0.6});
        const rx=mk('resistor',500,70,{r:100});
        const vm=mk('voltmeter',470,300,{range:3});
        wire(bat,1,sw,0); wire(sw,1,am,0); wire(am,1,rx,0); wire(rx,1,bat,0);
        wire(vm,0,am,0); wire(vm,1,rx,1);      /* 内接法：电压表跨在「电流表 + 电阻」两端 */
        P.sel=rx.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('这是内接法：电压表跨在电流表与 100 Ω 电阻两端。闭合开关读一组 U、I，算出 R = U/I 看看是偏大还是偏小', true);
      },
      warns:[],
      steps:[
        { t:'闭合开关，读出电压表与电流表示数（内接法）', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); return !!(sw&&sw.props.closed&&P.res&&P.res.ok); } },
        { t:'算 R = U/I：得 <b>约 100.1 Ω</b>，比真实 100 Ω 偏大 0.1 Ω——多算了电流表内阻', c:()=>{ const n=rmOf(); return !!(n&&Math.abs(n.r-100.1)<0.5); } },
        { t:'把电压表左端改接到电流表<b>右侧</b>（只跨电阻两端），改成外接法', c:()=>{ const n=rmOf(); return !!(n&&n.iam-n.ir>0.02*n.iam); } },
        { t:'再算 R = U/I：得 <b>约 96.9 Ω</b>，比真实值偏小约 3%——电压表分走了电流', c:()=>{ const n=rmOf(); return !!(n&&n.r>95&&n.r<98.5); } },
        { t:'结论：100 Ω ≫ √(R_A·R_V) ≈ 17 Ω，应接回<b>内接法</b>，读数回到约 100.1 Ω', c:()=>{ const n=rmOf(); return !!(n&&Math.abs(n.iam-n.ir)<0.01*n.iam&&Math.abs(n.r-100.1)<0.5); } }
      ]},
    { name:'用多用电表 hFE 挡测三极管的放大倍数', tag:'高中 · 多用电表',
      desc:'三极管是电流放大元件：基极电流 I_B 一点点变化，集电极电流 I_C 就成倍变化，比值 <b>β = I_C / I_B</b> 叫电流放大倍数。多用电表的 <b>hFE 挡</b>在表内给基极注入固定的小电流（10 µA），再测出集电极电流，两者之比就是 β。<br>注意两点：三极管必须先<b>脱离电路</b>；插座旁的 <b>NPN / PNP</b> 开关要拨到与管型一致，否则指针不动、读数为 0。',
      build(){
        P.parts = []; P.wires = []; P.sel = null; P.pending = null;
        energyReset();
        DT.rows = [];
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const tube=mk('transistor',140,150,{beta:180,pnp:0});
        const mm=mk('ohmmeter',420,300,{mode:'ohm',hfePol:'npn'});
        P.sel=mm.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('画布上有一个 NPN 三极管（β 标称 180）和一块多用电表。先想想：测 β 该怎么操作？', true);
      },
      warns:[],
      steps:[
        { t:'把多用电表从欧姆挡换到 <b>hFE 挡</b>', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&mm.props.mode==='hfe'); } },
        { t:'确认三极管没有接在电路上（画布上它还是"自由"的），把它<b>插进 hFE 插座</b>', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); return !!(mm&&mm.props.mode==='hfe'&&mm.props.hfeId>0); } },
        { t:'读出放大倍数 <b>hFE ≈ 180</b>（表内 I_B = 10 µA，对应 I_C = 1.80 mA）', c:()=>{ const o=P.res&&P.res.ohm; return !!(o&&o.mode==='hfe'&&o.beta===180); } },
        { t:'把插座极性开关拨到 <b>PNP</b> 试试：管型不符，指针不动、读数为 0——所以测前必须看清管型', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); const o=P.res&&P.res.ohm; return !!(mm&&mm.props.hfePol==='pnp'&&o&&o.mode==='hfe'&&o.polErr); } },
        { t:'拨回 <b>NPN</b>，读数恢复 180；再把三极管的 β 改成别的值，验证 hFE 挡跟着变', c:()=>{ const mm=P.parts.find(p=>p.type==='ohmmeter'); const t=P.parts.find(p=>p.type==='transistor'); const o=P.res&&P.res.ohm; return !!(mm&&mm.props.hfePol==='npn'&&t&&t.props.beta!==180&&o&&o.beta===t.props.beta); } }
      ]},
    { name:'灯丝电阻随温度的变化', tag:'初中 · 欧姆定律', 
      desc:'钨丝灯泡的灯丝电阻<b>不是定值</b>：温度越高电阻越大。冷态时灯丝只有约 10 Ω，通电后温度升高，电阻可升到十几欧甚至更高。<br>这解释了两个常见现象：<b>①</b> 刚闭合开关的一瞬间电流最大，灯丝烧断往往就发生在这一瞬间；<b>②</b> 灯泡用久了会"变暗"，是因为高温下灯丝升华变细、电阻变大。<br>本实验用"随温度变化灯泡"元件，按 R = R₀(1 + αΔT) 建模，α 取教学放大值。', 
      build(){
        P.parts=[]; P.wires=[]; P.sel=null; P.pending=null;
        energyReset();
        DT.rows=[];
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const bat=mk('battery',40,90,{voltage:3,r:0});
        const sw=mk('switch',190,96,{closed:false});
        const am=mk('ammeter',320,90,{range:3});
        const bl=mk('bulbt',500,90,{burned:false});
        const wire=(a,i,b,j)=>P.wires.push({a:a.id+':'+i,b:b.id+':'+j});
        wire(bat,1,sw,0); wire(sw,1,am,0); wire(am,1,bl,0); wire(bl,1,bat,0);
        P.sel=bl.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('电路里有一只"随温度变化灯泡"和量程 3 A 的电流表。闭合开关后请盯住电流表：电流会先大后小', true);
      },
      warns:[],
      steps:[
        { t:'先用欧姆挡或属性卡确认：<b>冷态灯丝电阻只有 10 Ω</b>', c:()=>{ const b=P.parts.find(p=>p.type==='bulbt'); return !!(b&&(b.props.heatT||0)<3); } },
        { t:'闭合开关，读刚通电一瞬间的电流：<b>约 0.30 A</b>（I = 3 V ÷ 10 Ω，冷态最大）', c:()=>{ const b=P.parts.find(p=>p.type==='bulbt'); const br=P.res&&P.res.branch&&b&&P.res.branch[b.id]; return !!(b&&(b.props.heatT||0)<10&&br&&Math.abs(br.I)>0.27); } },
        { t:'等灯丝热起来：温升超过 <b>60 K</b>，灯丝电阻已从 10 Ω 升到 12 Ω 以上', c:()=>{ const b=P.parts.find(p=>p.type==='bulbt'); return !!(b&&(b.props.heatT||0)>60); } },
        { t:'再看电流表：电流已降到 <b>0.20 A 以下</b>——电压没变，电阻变大，电流自然变小', c:()=>{ const b=P.parts.find(p=>p.type==='bulbt'); const br=P.res&&P.res.branch&&b&&P.res.branch[b.id]; return !!(b&&(b.props.heatT||0)>55&&br&&Math.abs(br.I)<0.2); } },
        { t:'断开开关让灯丝冷却，等温升回到 2 K 以内：电阻又回到冷态 10 Ω，下次通电瞬间电流仍是 0.30 A', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); const b=P.parts.find(p=>p.type==='bulbt'); return !!(sw&&!sw.props.closed&&b&&(b.props.heatT||0)<2); } }
      ]},
    { name:'用双掷开关控制两条支路', tag:'初中 · 电流和电路',
      desc:'双掷开关是<b>单刀双掷</b>：公共端（刀）只能同时接通上面两个静触点中的一个。把它接在两条支路的前面，就能在两条支路之间<b>切换</b>——任何时刻只有一条支路有电流。<br>生活里的<b>双联开关</b>（楼梯上下两处控制同一盏灯）就是用两个双掷开关组合而成的；改变电动机转向的<b>换向开关</b>也是同样的结构。',
      build(){
        P.parts=[]; P.wires=[]; P.sel=null; P.pending=null;
        energyReset();
        DT.rows=[];
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const wire=(a,i,b,j)=>P.wires.push({a:a.id+':'+i,b:b.id+':'+j});
        const bat=mk('battery',40,100,{voltage:3,r:0});
        const sd=mk('spdt',250,130,{pos:0});
        const r1=mk('resistor',470,100,{r:10});
        const r2=mk('resistor',470,260,{r:20});
        wire(sd,0,r1,0); wire(r1,1,bat,0);
        wire(sd,2,r2,0); wire(r2,1,bat,0);
        wire(sd,1,bat,1);
        P.sel=sd.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('双掷开关的公共端接电源正极，两个静触点各接一条支路（10 Ω / 20 Ω）。先看看现在接通的是哪一路', true);
      },
      warns:[],
      steps:[
        { t:'确认双掷开关当前扳在<b>第 1 掷</b>（公共端与左上触点接通）', c:()=>{ const s=P.parts.find(p=>p.type==='spdt'); return !!(s&&!s.props.pos); } },
        { t:'读出第 1 条支路有电流（3 V ÷ 10 Ω ≈ <b>0.30 A</b>），第 2 条支路电流为 0', c:()=>{ const a=P.parts.find(p=>p.type==='resistor'&&p.props.r===10), b=P.parts.find(p=>p.type==='resistor'&&p.props.r===20); const ia=Math.abs((P.res.branch[a.id]||{I:0}).I), ib=Math.abs((P.res.branch[b.id]||{I:0}).I); return ia>0.25&&ib<1e-6; } },
        { t:'把双掷开关<b>扳向第 2 掷</b>', c:()=>{ const s=P.parts.find(p=>p.type==='spdt'); return !!(s&&s.props.pos); } },
        { t:'第 2 条支路电流约 <b>0.15 A</b>（3 V ÷ 20 Ω），第 1 条支路变成 0——两路不会同时通', c:()=>{ const a=P.parts.find(p=>p.type==='resistor'&&p.props.r===10), b=P.parts.find(p=>p.type==='resistor'&&p.props.r===20); const ia=Math.abs((P.res.branch[a.id]||{I:0}).I), ib=Math.abs((P.res.branch[b.id]||{I:0}).I); return ib>0.12&&ia<1e-6; } },
        { t:'结论：把开关扳回第 1 掷，电流又回到 0.30 A——<b>同一时刻只有一条支路接通</b>，这就是双掷开关的"切换"用法', c:()=>{ const a=P.parts.find(p=>p.type==='resistor'&&p.props.r===10), s=P.parts.find(p=>p.type==='spdt'); return !!(s&&!s.props.pos&&Math.abs((P.res.branch[a.id]||{I:0}).I)>0.25); } }
      ]},
    { name:'电池组：串联改变电动势与内阻', tag:'高中 · 恒定电流',
      desc:'把几节干电池<b>串联</b>起来就是电池组：电动势相加（每节约 1.5 V），内阻也相加（每节约 0.3 Ω）。<br>于是路端电压 U = E − I·r：节数增加时 E 变大，但 r 也变大，<b>电流不会成比例增加</b>。这就是为什么手电筒里多塞一节电池并不会"亮一倍"，而短路时电池会明显发烫。',
      build(){
        P.parts=[]; P.wires=[]; P.sel=null; P.pending=null;
        energyReset();
        DT.rows=[];
        const mk=(type,x,y,props)=>{const d=PARTS[type];const p={id:P.next++,type,x,y,props:Object.assign({},d.def,props||{})};P.parts.push(p);return p;};
        const wire=(a,i,b,j)=>P.wires.push({a:a.id+':'+i,b:b.id+':'+j});
        const bt=mk('battery2',40,84,{cells:3,voltage:4.5,r:0.9});
        const sw=mk('switch',230,90,{closed:false});
        const am=mk('ammeter',360,84,{range:3});
        const rx=mk('resistor',520,88,{r:10});
        wire(bt,1,sw,0); wire(sw,1,am,2); wire(am,1,rx,0); wire(rx,1,bt,0);   /* 3 A 柱 */
        P.sel=bt.id;
        P.res=solveCircuit();
        renderPhy(); renderPhyInspector();
        setStatus2('电池组（3 节 = 4.5 V，内阻 0.9 Ω）接 10 Ω 电阻。闭合开关读电流，再改成 6 节看看电流变成几倍', true);
      },
      warns:[],
      steps:[
        { t:'闭合开关，读出电流约 <b>0.41 A</b>（4.5 V ÷ (0.9+0.1+10) Ω）', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); return !!(sw&&sw.props.closed&&P.res&&Math.abs(P.res.battI-0.409)<0.02); } },
        { t:'把电池组改成 <b>6 节</b>（E = 9.0 V、r = 1.8 Ω）', c:()=>{ const b=P.parts.find(p=>p.type==='battery2'); return !!(b&&b.props.cells===6); } },
        { t:'再看电流：只有约 <b>0.76 A</b>，不是 0.82 A 的两倍——多出来的电动势被多出来的内阻吃掉一部分', c:()=>{ const b=P.parts.find(p=>p.type==='battery2'); return !!(b&&b.props.cells===6&&P.res&&Math.abs(P.res.battI-0.756)<0.03); } },
        { t:'观察路端电压 U = E − Ir：6 节时 U 明显小于 9.0 V（约 <b>7.6 V</b>）', c:()=>{ const b=P.parts.find(p=>p.type==='battery2'); return !!(b&&b.props.cells===6&&P.res&&P.res.battU>7.2&&P.res.battU<8.0); } },
        { t:'改回 <b>3 节</b>验证：电流回到 0.41 A、路端电压回到约 4.1 V', c:()=>{ const b=P.parts.find(p=>p.type==='battery2'); return !!(b&&b.props.cells===3&&P.res&&Math.abs(P.res.battI-0.409)<0.02); } }
      ]},
    { name:'伏安法测未知电阻：5 组数据拟合求 R', tag:'九年级 · 欧姆定律',
      desc:'待测电阻约 10 Ω，用一个滑动变阻器让它的电压从 1 V 变到 4 V 左右，每调一次记一组 U、I。单看一组 R=U/I 只能算粗测；<b>把 5 组点画在 U–I 图上、连成一条过原点的直线，斜率才是 R</b>——这就是伏安法"多次测量取平均"的真正含义。',
      build(){
        preset('ohm5', true);
        DT.rows = [];
        P.res = solveCircuit();
        renderPhy(); renderPhyInspector(); dtRender();
        document.getElementById('phy-dtable').classList.add('on');
        setStatus2('滑片已在最大阻值端。闭合开关，读一组 U、I 记录；再把滑片往小阻值方向移一点，再记一组——共取 5 组', true);
      },
      warns:[
        { m:'闭合开关前滑片必须放在<b>阻值最大端</b>，否则电流过大可能烧表', w:()=>false },
        { m:'只测一组就写结果，误差可能很大；应取多组数据，用 U–I 图线的<b>斜率</b>求 R', w:()=>false }
      ],
      steps:[
        { t:'闭合开关，让电路通电（滑片在最大阻值端，电流约 0.15 A）', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); const rhe=P.parts.find(p=>p.type==='rheostat'); return !!(sw&&sw.props.closed&&rhe&&rhe.props.ratio>0.85&&P.res&&P.res.ok&&Math.abs(P.res.battI)>0.05); } },
        { t:'记录第 1 组数据（U 约 1.5 V）', c:()=>DT.rows.length>=1 },
        { t:'把滑片往小阻值方向移一点，记录第 2 组', c:()=>DT.rows.length>=2 },
        { t:'继续调节滑片，一共取满 <b>5 组</b>数据（U 从约 1.5 V 升到约 4 V）', c:()=>DT.rows.length>=5 },
        { t:'看拟合结果：R = 斜率 ≈ <b>10 Ω</b>，各组 R=U/I 也都在 10 Ω 附近', c:()=>{ const f=fitR(); return !!(f&&f.count>=5&&Math.abs(f.R-10)<0.6); } },
        { t:'点「填入画布表格」，把 5 组数据一次性写进画布上的表格', c:()=>TB.tables.some(t=>t.rows>=5&&t.cells.some(r=>(r[0]||'')!=='')) }
      ]},
    { name:'伏安法测电阻的操作规范：先断后接、滑片置最大', tag:'九年级 · 欧姆定律',
      desc:'同一个电路，换一种"操作顺序"就变成另一道考点题：连接电路时开关必须<b>断开</b>、滑动变阻器滑片必须放在<b>阻值最大端</b>、读数时视线与表盘垂直、测完先<b>断开开关</b>再拆电路。顺序错了，轻则读数不稳，重则烧表。',
      build(){
        preset('ohm5', true);
        DT.rows = [];
        const sw = P.parts.find(p => p.type === 'switch');
        if (sw) sw.props.closed = false;
        const rhe = P.parts.find(p => p.type === 'rheostat');
        if (rhe) rhe.props.ratio = 0.15;
        P.res = solveCircuit();
        renderPhy(); renderPhyInspector(); dtRender();
        document.getElementById('phy-dtable').classList.add('on');
        setStatus2('现在开关是断开的，但滑片被推到了小阻值端——按规范做一遍：先把滑片移到最大阻值端，再闭合开关', true);
      },
      warns:[
        { m:'滑片在小阻值端闭合开关，电流约 0.44 A，接近 0.6 A 量程上限，实际会烧表', w:()=>{ const sw=P.parts.find(p=>p.type==='switch'); const rhe=P.parts.find(p=>p.type==='rheostat'); return !!(sw&&sw.props.closed&&rhe&&rhe.props.ratio<0.25); } },
        { m:'读数时视线要与表盘垂直，否则会读偏', w:()=>false }
      ],
      steps:[
        { t:'把滑动变阻器滑片移到<b>最大阻值端</b>', c:()=>{ const r=P.parts.find(p=>p.type==='rheostat'); return !!(r&&r.props.ratio>0.85); } },
        { t:'确认开关仍断开，检查电压表是否并联在待测电阻两端', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); const vm=P.parts.find(p=>p.type==='voltmeter'); return !!(sw&&!sw.props.closed&&vm); } },
        { t:'闭合开关，读出 U 与 I', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); return !!(sw&&sw.props.closed&&P.res&&P.res.ok&&Math.abs(P.res.battI)>0.03); } },
        { t:'记录这一组读数', c:()=>DT.rows.length>=1 },
        { t:'测量结束：断开开关，再拆电路', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); return !!(sw&&!sw.props.closed&&DT.rows.length>=1); } }
      ]},
    { name:'小灯泡的 I–U 图线为什么是弯的', tag:'九年级 · 欧姆定律',
      desc:'把上一步的定值电阻换成<b>小灯泡</b>，同样的电路、同样的滑片动作，得到的数据却连不成直线：电压越高，灯泡越亮、灯丝越热，<b>钨丝的电阻随温度升高而变大</b>。<br>所以小灯泡的 I–U 图线是一条<b>向 I 轴弯曲的曲线</b>，各组 U/I 算出来的阻值一组比一组大。也正因如此，测小灯泡电阻<b>不能靠"多次测量求平均值"</b>——每次测量的灯丝温度都不同，它们压根不是同一个电阻。',
      build(){
        preset('bulb5', true);
        DT.rows = [];
        P.res = solveCircuit();
        renderPhy(); renderPhyInspector(); dtRender();
        document.getElementById('phy-dtable').classList.add('on');
        setStatus2('电路里换成了"随温度变化灯泡"（冷态 10 Ω）。滑片在最大端，闭合开关，逐次减小阻值取 5 组数据', true);
      },
      warns:[
        { m:'先把滑片放到阻值最大端再闭合开关，否则冷态灯丝电流过大容易烧断', w:()=>{ const sw=P.parts.find(p=>p.type==='switch'); const rhe=P.parts.find(p=>p.type==='rheostat'); const bl=P.parts.find(p=>p.type==='bulbt'); return !!(sw&&sw.props.closed&&rhe&&rhe.props.ratio<0.3&&bl&&(bl.props.heatT||0)<10); } },
        { m:'灯丝升温需要一两秒，刚调完滑片就记录会把电阻记偏；等示数稳定再记', w:()=>false }
      ],
      steps:[
        { t:'确认灯丝处于<b>冷态</b>：属性卡里的导体温升接近 0 ℃，电阻约 10 Ω', c:()=>{ const b=P.parts.find(p=>p.type==='bulbt'); return !!(b&&(b.props.heatT||0)<3); } },
        { t:'滑片置最大阻值端后闭合开关（此时电流约 0.15 A）', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); const rhe=P.parts.find(p=>p.type==='rheostat'); return !!(sw&&sw.props.closed&&rhe&&rhe.props.ratio>0.8&&P.res&&P.res.ok&&Math.abs(P.res.battI)>0.05); } },
        { t:'逐次减小滑片阻值，一共记录 <b>5 组</b> U、I（灯两端电压从约 1.5 V 升到约 2.9 V，别超过 2.5 V 额定值太多）', c:()=>DT.rows.length>=5 },
        { t:'对比第 1 组和最后一组的 R=U/I：后面那组明显更大——灯丝热了，电阻变大', c:()=>{ const rows=DT.rows.slice().sort((a,b)=>a.U-b.U); if(rows.length<3) return false; const r0=rows[0].U/rows[0].I, rn=rows[rows.length-1].U/rows[rows.length-1].I; return rn>r0*1.05; } },
        { t:'看数据面板的判定：出现「<b>I–U 图线是弯的</b>」提示，拟合 R² 明显小于 1', c:()=>{ const c=fitCurve(); return !!(c&&c.curve); } },
        { t:'点「填入画布表格」，把 5 组数据写进画布表格，留着和定值电阻那张表对照', c:()=>TB.tables.some(t=>t.rows>=5&&t.cells.some(r=>(r[0]||'')!=='')) }
      ]},
    { name:'小灯泡和定值电阻：通了电，电阻为什么会变', tag:'九年级 · 欧姆定律',
      desc:'两只"看起来一样"的元件：定值电阻上写着 10 Ω，小灯泡冷态也是 10 Ω。可是通上电、把灯泡点亮之后，<b>电流表的读数会一路往下掉</b>：电压在升，电流却涨得越来越慢，最后稳定下来时它的阻值已经比 10 Ω 大出一截。<br>这说明"电阻是导体本身的性质"成立，但<b>这个性质会随温度改变</b>：定值电阻用温度系数极小的材料做成，小灯泡的灯丝是钨，温度一高电阻就往上蹿。',
      build(){
        preset('bulb5', true);
        DT.rows = [];
        P.res = solveCircuit();
        renderPhy(); renderPhyInspector(); dtRender();
        document.getElementById('phy-dtable').classList.add('on');
        setStatus2('这只灯泡冷态 10 Ω。先在最安全的滑片位置闭合，看冷态电流；再把滑片调小把灯点亮，盯住电流表：读数会一路往下降', true);
      },
      warns:[
        { m:'灯泡的"额定电压"别超过，超过会烧断灯丝（本实验电源 4.5 V，靠滑变分压控制）', w:()=>false }
      ],
      steps:[
        { t:'把滑片调到<b>最大阻值端</b>，确认灯泡冷态（温升 < 3 ℃）', c:()=>{ const b=P.parts.find(p=>p.type==='bulbt'); const rhe=P.parts.find(p=>p.type==='rheostat'); return !!(b&&(b.props.heatT||0)<3&&rhe&&rhe.props.ratio>0.8); } },
        { t:'闭合开关，立刻读电流：<b>约 0.15 A</b>（冷态，和 10 Ω 定值电阻的表现一样）', c:()=>{ const b=P.parts.find(p=>p.type==='bulbt'); const br=P.res&&P.res.branch&&b&&P.res.branch[b.id]; return !!(b&&(b.props.heatT||0)<25&&br&&Math.abs(br.I)>0.12); } },
        { t:'把滑片往小阻值方向调，把灯泡<b>点亮</b>（灯两端电压升到 2.5 V 以上）', c:()=>{ const rhe=P.parts.find(p=>p.type==='rheostat'); const b=P.parts.find(p=>p.type==='bulbt'); const br=P.res&&P.res.branch&&b&&P.res.branch[b.id]; return !!(rhe&&rhe.props.ratio<0.5&&br&&Math.abs(br.U)>2.5); } },
        { t:'盯 2 秒：灯丝热起来，电阻变大，电流表读数<b>往下掉</b>、灯泡反而略暗一点', c:()=>{ const b=P.parts.find(p=>p.type==='bulbt'); return !!(b&&(b.props.heatT||0)>15); } },
        { t:'记录这时的一组 U、I，看 R=U/I 已经升到 <b>11 Ω 以上</b>——同样是这只灯泡，电阻变了', c:()=>{ const b=P.parts.find(p=>p.type==='bulbt'); const br=P.res&&P.res.branch&&b&&P.res.branch[b.id]; const row=DT.rows[DT.rows.length-1]; return !!(row&&br&&(row.U/row.I)>11); } },
        { t:'断开开关让灯丝冷却，温升回到 2 ℃ 以内：下次通电瞬间电流又回到小值——灯丝电阻回到 10 Ω', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); const b=P.parts.find(p=>p.type==='bulbt'); return !!(sw&&!sw.props.closed&&b&&(b.props.heatT||0)<2&&DT.rows.length>=1); } }
      ]},
    { name:'两挡加热：一个开关把 30 Ω 变成 10 Ω', tag:'九年级 · 电功率',
      desc:'电热毯、电饭锅、电吹风都有"高温挡 / 低温挡"，但电源电压一直是 220 V 不变的——那挡位是怎么换的？<br>答案在<b>接入电路的电阻个数</b>：把 R₁、R₂ <b>串联</b>起来，总电阻 30 Ω，电流小、发热少，是低温挡；用一个开关把 R₂ <b>短路</b>掉，电路里只剩 10 Ω，电流变大、发热变多，就是高温挡。<br>本实验的电源只有 6 V，但道理完全一样：<b>P = U²/R</b>，电压不变时，电阻减到 1/3，功率就涨到 3 倍。',
      build(){
        preset('heat2', true);
        DT.rows = [];
        P.res = solveCircuit();
        renderPhy(); renderPhyInspector(); dtRender();
        document.getElementById('phy-dtable').classList.add('on');
        setStatus2('6 V 电源 + R₁ 10 Ω + R₂ 20 Ω。S₂ 并联在 R₂ 两端，一闭合就把 R₂ 短路。先只闭合 S₁ 看低温挡', true);
      },
      warns:[
        { m:'先测一遍低温挡再换挡，否则不知道两个挡位到底差多少（先记一组数据再合 S₂）', w:()=>{ const ss=P.parts.filter(p=>p.type==='switch'); return !!(ss[1]&&ss[1].props.closed&&DT.rows.length===0); } }
      ],
      steps:[
        { t:'先确认 <b>S₁、S₂ 都断开</b>，看清 R₁ 和 R₂ 是串联的，S₂ 只跨在 R₂ 两端', c:()=>{ const ss=P.parts.filter(p=>p.type==='switch'); return !!(ss[0]&&!ss[0].props.closed&&ss[1]&&!ss[1].props.closed); } },
        { t:'只闭合 <b>S₁</b>：干路电流约 <b>0.20 A</b>，这就是低温挡（R₁+R₂ = 30 Ω）', c:()=>{ const ss=P.parts.filter(p=>p.type==='switch'); return !!(ss[0]&&ss[0].props.closed&&ss[1]&&!ss[1].props.closed&&P.res&&P.res.ok&&Math.abs(P.res.battI)>0.1&&Math.abs(P.res.battI)<0.3); } },
        { t:'电压表量的是 R₁ 两端：读出约 <b>2.0 V</b>，和电流一起记一组，算 R₁=U/I ≈ 10 Ω', c:()=>{ const row=DT.rows[0]; return !!(row&&row.U/row.I>8.5&&row.U/row.I<11.5); } },
        { t:'再闭合 <b>S₂</b>：R₂ 被短路，电流表跳到约 <b>0.59 A</b>，电压表升到约 5.9 V——换成高温挡了（只剩 10 Ω）', c:()=>{ const ss=P.parts.filter(p=>p.type==='switch'); return !!(ss[1]&&ss[1].props.closed&&P.res&&P.res.ok&&Math.abs(P.res.battI)>0.5); } },
        { t:'算总功率：低温挡 P = 6 V × 0.20 A ≈ <b>1.2 W</b>，高温挡 P = 6 V × 0.59 A ≈ <b>3.6 W</b>，正好 3 倍', c:()=>DT.rows.length>=2&&P.res&&Math.abs(P.res.battI)>0.5 },
        { t:'打开「资料 → <b>电路计算</b>」②栏核对：R₁ 10 Ω、R₂ 20 Ω、6 V → 低温 1.20 W、高温 3.60 W、<b>3.00 倍</b>', c:()=>{ const b=document.querySelector('#kb-tabs button[data-tab="gear"]'); return !!(GEAR.open&&b&&b.classList.contains('on')); } }
      ]},
    { name:'并联分流：干路电流等于两条支路之和', tag:'九年级 · 欧姆定律',
      desc:'并联电路里有两条（或多条）支路，<b>干路电流是所有支路电流之和</b>，而每条支路的电流由它自己的电阻决定：10 Ω 那条走 0.60 A，20 Ω 那条只走 0.30 A。<br>本实验里两只电流表分工不同：上面那只串在<b>干路</b>读总电流，下面那只只串在 10 Ω 支路上。看懂"表接在哪"，比记住公式更重要。',
      build(){
        preset('par2', true);
        DT.rows = [];
        P.res = solveCircuit();
        renderPhy(); renderPhyInspector(); dtRender();
        document.getElementById('phy-dtable').classList.add('on');
        setStatus2('6 V 电源，R₁ 10 Ω 与 R₂ 20 Ω 并联。上面是干路电流表，下面这只只读 10 Ω 支路', true);
      },
      warns:[
        { m:'并联支路电压相同（都是电源电压），别把干路电流当成某条支路的电流', w:()=>false }
      ],
      steps:[
        { t:'闭合开关，读<b>干路</b>电流表：约 <b>0.90 A</b>', c:()=>{ const sw=P.parts.find(p=>p.type==='switch'); return !!(sw&&sw.props.closed&&P.res&&P.res.ok&&Math.abs(P.res.battI)>0.75); } },
        { t:'读下方电流表（只接在 10 Ω 支路里）：约 <b>0.60 A</b>', c:()=>{ const r1=P.parts.find(p=>p.type==='resistor'&&p.props.r===10); const br=P.res&&P.res.branch&&r1&&P.res.branch[r1.id]; return !!(br&&Math.abs(br.I)>0.5&&Math.abs(br.I)<0.7); } },
        { t:'两支路相减：20 Ω 那条走 <b>0.30 A</b>——电流按电阻<b>反比</b>分配（0.60 : 0.30 = 20 : 10）', c:()=>{ const rs=P.parts.filter(p=>p.type==='resistor'); const b1=P.res&&P.res.branch&&P.res.branch[rs[0].id]; const b2=P.res&&P.res.branch&&P.res.branch[rs[1].id]; if(!b1||!b2) return false; const lo=Math.min(Math.abs(b1.I),Math.abs(b2.I)); return lo>0.2&&lo<0.4; } },
        { t:'打开「资料 → <b>电路计算</b>」①栏：10 Ω / 20 Ω / 6 V → 并联 <b>6.67 Ω</b>、干路 <b>0.90 A</b>、总功率 5.40 W，与读数对上', c:()=>{ const b=document.querySelector('#kb-tabs button[data-tab="gear"]'); return !!(GEAR.open&&b&&b.classList.contains('on')); } },
        { t:'对比串联：同样两只电阻串起来是 30 Ω，干路只有 0.20 A、总功率 1.20 W——并联的总电阻比<b>任一支路都小</b>', c:()=>{ const b=document.querySelector('#kb-tabs button[data-tab="gear"]'); return !!(GEAR.open&&b&&b.classList.contains('on')&&P.res&&Math.abs(P.res.battI)>0.75); } }
      ]}
  ],
  mech: [
    {
      name: '用弹簧测力计测重力', tag: '八年级下 · 力', desc: '给测力计调零，挂上 0.5 kg 砝码，读出拉力并和 G = mg 对照。',
      build() { mechPick('hook', { m: 0.5, stiff: 50 }); mechRender(); },
      warns: [{ m: '测力计没调零就读数，示数比真实重力大 0.2 N', w: () => !M.act.zero && !!M.act.hang }],
      steps: [
        { t: '先<b>调零</b>：不挂任何东西时把指针调到 0 刻度（右侧「调零」）', c: () => !!M.act.zero },
        { t: '挂上砝码（0.5 kg），弹簧被拉长，指针下移', c: () => !!M.act.hang },
        { t: '读出示数：G = mg = 0.5 × 10 = <b>5.00 N</b>，与示数一致', c: () => { const c = mechCalc(); return !!M.act.hang && c.shown > 4.9 && c.shown < 5.1; } },
        { t: '记录一组数据（右侧「记录读数」）', c: () => M.rows.length > 0 }
      ]
    },
    {
      name: '弹簧伸长与拉力的关系', tag: '八年级下 · 力', desc: '同一根弹簧，挂不同质量的砝码，看伸长量与拉力是否成正比（胡克定律）。',
      build() { mechPick('hook', { m: 0.3, stiff: 50 }); mechRender(); },
      warns: [{ m: '弹簧伸长超过了量程，实际测力计会损坏——换小一点的砝码', w: () => { const c = mechCalc(); return c.G > 5; } }],
      steps: [
        { t: '调零，先挂 <b>0.3 kg</b> 砝码，记下伸长量（G = 3 N）', c: () => { const c = mechCalc(); return !!M.act.hang && c.G > 2.9 && c.G < 3.1; } },
        { t: '把质量调到 <b>0.6 kg</b>（拉力加倍），看伸长量是否也加倍', c: () => { const c = mechCalc(); return !!M.act.hang && c.G > 5.9 && c.G < 6.1 && c.ext > 10; } },
        { t: '再调到 <b>0.9 kg</b>：x 与 F 成<b>正比</b>（x = F / k），推一下 0.9 kg 时 x 应约 18 cm', c: () => { const c = mechCalc(); return c.G > 8.9 && c.G < 9.1 && Math.abs(c.ext - 18) < 0.6; } },
        { t: '记录至少两组数据，比较 F / x 是否为同一常数', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '杠杆平衡条件：F₁L₁ = F₂L₂', tag: '八年级下 · 简单机械', desc: '左边 2 个钩码挂在第 3 格，右边 3 个钩码该挂第几格才平衡？',
      build() { mechPick('lever', { n1: 2, l1: 3, n2: 3, l2: 2 }); mechRender(); },
      warns: [{ m: '钩码挂得离支点太远，杠杆翻过去了——力臂要量到支点', w: () => (M.p.l1 > 6 || M.p.l2 > 6) && !!M.act.place }],
      steps: [
        { t: '把两侧钩码挂上去（右侧「挂上两侧钩码」）', c: () => !!M.act.place },
        { t: '点「判断是否平衡」：左 2×3 = 6、右 3×2 = 6，<b>F₁L₁ = F₂L₂</b> 平衡', c: () => !!M.act.judge && mechCalc().bal },
        { t: '把右臂改成 <b>第 6 格</b>（l₂ = 6）：要让 3 个钩码仍平衡，左边力臂该多大？——试出 1 个钩码挂第 2 格或 2 个挂第 1 格以外，验证 6 = 6', c: () => { const c = mechCalc(); return !!M.act.judge && c.bal && (M.p.l2 === 6 || M.p.l1 === 6); } },
        { t: '记录数据', c: () => M.rows.length > 0 }
      ]
    },
    {
      name: '定滑轮不省力但改变方向', tag: '八年级下 · 简单机械', desc: '1 段绳承重：拉力等于物重，但手可以把绳往下拉而把重物提上去。',
      build() { mechPick('pulley', { m: 1, n: 1 }); mechRender(); },
      steps: [
        { t: '绕好绳（右侧「绕好绳」）：这是<b>定滑轮</b>，只有 1 段绳承重', c: () => !!M.act.rig && M.p.n === 1 },
        { t: '缓慢提升重物 1 kg：拉力 F = G = <b>10 N</b>，一点没省', c: () => !!M.act.lift && Math.abs(mechCalc().F - 10) < 0.1 },
        { t: '记录拉力', c: () => M.rows.length > 0 }
      ]
    },
    {
      name: '动滑轮省一半力', tag: '八年级下 · 简单机械', desc: '把承重绳段数改成 2，同一重物的拉力减半，但绳端要多拉一倍距离。',
      build() { mechPick('pulley', { m: 1, n: 2 }); mechRender(); },
      steps: [
        { t: '把绳段数调到 <b>2</b>（动滑轮），重物 1 kg', c: () => M.p.n === 2 },
        { t: '提升：F = G / 2 = <b>5 N</b>，省一半力', c: () => !!M.act.lift && Math.abs(mechCalc().F - 5) < 0.1 },
        { t: '再加一段绳（n = 3）看拉力：F = 10/3 ≈ <b>3.33 N</b>，省力更多但绳要拉更长', c: () => M.p.n === 3 && !!M.act.lift },
        { t: '记录两组拉力做对比', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '称重法测浮力', tag: '八年级下 · 浮力', desc: '测力计挂 0.3 kg 物体，先读空气中的示数，再浸入水中读数变小，两者之差就是浮力。',
      build() { mechPick('buoy', { m: 0.3, vol: 200, rho: 1, sub: 50 }); mechRender(); },
      warns: [{ m: '物体还没挂上测力计就浸入液体，示数会是 0——先悬挂再浸入', w: () => !!M.act.in && !M.act.hang }],
      steps: [
        { t: '悬挂物体（右侧「悬挂物体」）：空气中示数 = G = <b>3 N</b>', c: () => !!M.act.hang && Math.abs(mechCalc().shown - 3) < 0.05 },
        { t: '记录空气中断示数', c: () => M.rows.length >= 1 },
        { t: '浸入液体（一半体积）：示数变小，说明受到竖直向上的浮力', c: () => !!M.act.in },
        { t: '再浸深一点（完全浸没）：F浮 = ρgV排 = 2 N，示数 = 3 − 2 = <b>1 N</b>', c: () => !!M.act.deep && Math.abs(mechCalc().shown - 1) < 0.05 },
        { t: '记录浸没时的示数：F浮 = G − F示 = 2 N', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '浮力与液体密度有关', tag: '八年级下 · 浮力', desc: '同一物体完全浸没，把液体密度从 1.0 调到 1.4 g/cm³，看浮力和示数怎么变。',
      build() { mechPick('buoy', { m: 0.4, vol: 200, rho: 1, sub: 100 }); mechRender(); },
      steps: [
        { t: '悬挂 0.4 kg 物体并完全浸入水中（ρ = 1.0），记下示数', c: () => !!M.act.deep && M.p.rho === 1 && mechCalc().shown > 1.9 && mechCalc().shown < 2.1 },
        { t: '把液体密度改成 <b>1.4 g/cm³</b>（浓盐水）：F浮 变大到 2.8 N', c: () => M.p.rho === 1.4 && !!M.act.deep && Math.abs(mechCalc().Ff - 2.8) < 0.05 },
        { t: '看示数：从 2 N 降到 <b>1.2 N</b>——同一物体，液体密度越大浮力越大', c: () => { const c = mechCalc(); return M.p.rho === 1.4 && Math.abs(c.shown - 1.2) < 0.05; } },
        { t: '记录两组数据对比', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '摩擦力与压力有关', tag: '八年级下 · 运动和力', desc: '水平匀速拉动木块，测力计示数就是滑动摩擦力；把质量加大，摩擦力跟着变大。',
      build() { mechPick('friction', { m: 0.5, mu: 0.3, F: 2 }); mechRender(); },
      warns: [{ m: '拉力小于摩擦力，木块根本没动——读数不等于滑动摩擦力', w: () => !!M.act.pull && mechCalc().F < mechCalc().f }],
      steps: [
        { t: '放上 0.5 kg 木块，μ = 0.3：f = μN = 0.3 × 5 = <b>1.5 N</b>', c: () => !!M.act.place && Math.abs(mechCalc().f - 1.5) < 0.02 },
        { t: '把拉力调到 <b>1.6 N</b> 并水平匀速拉动：示数 ≈ 摩擦力', c: () => !!M.act.pull && M.p.F >= 1.6 && mechCalc().moving },
        { t: '把质量加到 <b>1.0 kg</b>：压力翻倍，f 变成 <b>3.0 N</b>', c: () => M.p.m >= 1 && Math.abs(mechCalc().f - 3) < 0.02 },
        { t: '记录两组数据，说明"压力越大摩擦力越大"', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '摩擦力与接触面粗糙程度', tag: '八年级下 · 运动和力', desc: '压力不变，把动摩擦因数从 0.3 调到 0.6（换成粗糙表面），摩擦力翻倍。',
      build() { mechPick('friction', { m: 0.5, mu: 0.3, F: 2 }); mechRender(); },
      steps: [
        { t: '放上木块并匀速拉动（μ = 0.3），记下 f = <b>1.5 N</b>', c: () => !!M.act.pull && M.p.mu < 0.35 && Math.abs(mechCalc().f - 1.5) < 0.02 },
        { t: '把 μ 调到 <b>0.6</b>（更粗糙）：f = 0.6 × 5 = <b>3 N</b>', c: () => M.p.mu >= 0.55 && Math.abs(mechCalc().f - 3) < 0.02 },
        { t: '记录两组数据：压力不变时，接触面越粗糙摩擦力越大', c: () => M.rows.length >= 2 }
      ]
    },
    /* ---------- v5.85 力学第二批：斜面 / 压强 / 液体压强 ---------- */
    {
      name: '斜面省力但不省功', tag: '八年级下 · 简单机械', desc: '1 kg 物体、斜面高 0.4 m、长 1.2 m：不用斜面直接举高要 4 J，用斜面沿 1.2 m 拉上去总要 4.8 J——省了力，多做了功。',
      build() { mechPick('incline', { m: 1, h: 0.4, L: 1.2, F: 4 }); mechRender(); },
      warns: [{ m: 'incline', w: 'F < mg·h/L 时拉不动，先把拉力调大' }],
      steps: [
        { t: '看清装置：h = <b>0.4 m</b>、L = <b>1.2 m</b>，物体 G = mg = <b>10 N</b>', c: () => Math.abs(mechCalc().G - 10) < 0.01 && Math.abs(mechCalc().L - 1.2) < 0.01 },
        { t: '把物体放上斜面，用 <b>4 N</b> 的力沿斜面匀速拉上顶端', c: () => !!M.act.pull && mechCalc().pullable },
        { t: '算出 W有 = Gh = <b>4 J</b>，W总 = FL = <b>4.8 J</b>：斜面不省功', c: () => Math.abs(mechCalc().Wh - 4) < 0.05 && Math.abs(mechCalc().Wt - 4.8) < 0.05 },
        { t: '记录数据，体会"省力但费距离"', c: () => M.rows.length >= 1 }
      ]
    },
    {
      name: '斜面的机械效率', tag: '八年级下 · 简单机械', desc: '同一斜面、同一物体，拉力越大（摩擦越大）机械效率越低：η = W有/W总。',
      build() { mechPick('incline', { m: 1, h: 0.4, L: 1.2, F: 4 }); mechRender(); },
      warns: [{ m: 'incline', w: '拉力过小会拉不动，η 无意义' }],
      steps: [
        { t: '以 F = 4 N 拉上顶端，算出 η = <b>83.33%</b>', c: () => !!M.act.pull && Math.abs(mechCalc().eta - 83.33) < 0.6 },
        { t: '把拉力调到 <b>6 N</b>（摩擦更大）：W总变大、η 降到 <b>55.56%</b>', c: () => M.p.F >= 5.9 && Math.abs(mechCalc().eta - 55.56) < 0.8 },
        { t: '记录两组数据：额外功越多，机械效率越低', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '斜面倾斜程度对机械效率的影响', tag: '八年级下 · 简单机械', desc: '把斜面高度从 0.2 m 抬到 0.6 m（长度不变），倾斜程度变大，机械效率升高。',
      build() { mechPick('incline', { m: 1, h: 0.2, L: 1.2, F: 4 }); mechRender(); },
      steps: [
        { t: 'h = <b>0.2 m</b> 时拉上去：W有 = 2 J、W总 = 4.8 J、η = <b>41.67%</b>', c: () => !!M.act.pull && M.p.h <= 0.25 && Math.abs(mechCalc().eta - 41.67) < 0.8 },
        { t: '把 h 调到 <b>0.6 m</b> 并把拉力调到 <b>6 N</b>（否则拉不动）：η 升到 <b>83.33%</b>', c: () => M.p.h >= 0.55 && M.p.F >= 5.9 && Math.abs(mechCalc().eta - 83.33) < 0.8 },
        { t: '记录数据：斜面越陡，机械效率越高', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '压强与压力大小有关', tag: '八年级下 · 压强', desc: '受力面积都是 50 cm²，把质量从 2 kg 加到 4 kg，压力翻倍，压强从 4 kPa 变 8 kPa，压痕变深。',
      build() { mechPick('pressure', { m: 2, S: 50 }); mechRender(); },
      steps: [
        { t: '2 kg 物体放在 50 cm² 沙面上：p = 20 N / 0.005 m² = <b>4 kPa</b>', c: () => Math.abs(mechCalc().kPa - 4) < 0.05 },
        { t: '把质量加到 <b>4 kg</b>：p = <b>8 kPa</b>，压痕更深', c: () => M.p.m >= 3.9 && Math.abs(mechCalc().kPa - 8) < 0.1 },
        { t: '记录数据：受力面积不变，压力越大压强越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '压强与受力面积有关', tag: '八年级下 · 压强', desc: '同一 2 kg 物体，受力面积从 50 cm² 换成 200 cm²（平放），压强从 4 kPa 降到 1 kPa。',
      build() { mechPick('pressure', { m: 2, S: 50 }); mechRender(); },
      steps: [
        { t: '侧放：S = 50 cm²，p = <b>4 kPa</b>', c: () => Math.abs(mechCalc().kPa - 4) < 0.05 },
        { t: '平放：S 调到 <b>200 cm²</b>，p 降到 <b>1 kPa</b>', c: () => M.p.S >= 195 && Math.abs(mechCalc().kPa - 1) < 0.05 },
        { t: '记录数据：压力不变时，受力面积越大压强越小', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '液体压强与深度有关', tag: '八年级下 · 压强', desc: '水中探头从 0.1 m 下潜到 0.4 m，压强计液面差从 1 kPa 增到 4 kPa。',
      build() { mechPick('liquid', { rho: 1, h: 0.1 }); mechRender(); },
      steps: [
        { t: '探头放到 h = <b>0.1 m</b>：p = ρgh = <b>1 kPa</b>', c: () => !!M.act.lower && Math.abs(mechCalc().kPa - 1) < 0.05 },
        { t: '下潜到 h = <b>0.4 m</b>：p = <b>4 kPa</b>', c: () => M.p.h >= 0.35 && Math.abs(mechCalc().kPa - 4) < 0.15 },
        { t: '转动探头朝向，同一深度各方向压强相等', c: () => !!M.act.side },
        { t: '记录数据：同种液体，深度越大压强越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '液体压强与液体密度有关', tag: '八年级下 · 压强', desc: '深度都是 0.2 m，水（1.0 g/cm³）1.99 kPa，浓盐水（1.3 g/cm³）2.59 kPa。',
      build() { mechPick('liquid', { rho: 1, h: 0.2 }); mechRender(); },
      steps: [
        { t: '水中 h = 0.2 m：p ≈ <b>2 kPa</b>', c: () => !!M.act.lower && Math.abs(mechCalc().kPa - 2) < 0.1 },
        { t: 'ρ 调到 <b>1.3 g/cm³</b>：同一深度 p ≈ <b>2.6 kPa</b>', c: () => M.p.rho >= 1.25 && mechCalc().kPa > 2.4 },
        { t: '记录数据：深度相同时，液体密度越大压强越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '液体压强公式 p = ρgh 验证', tag: '八年级下 · 压强', desc: '取 ρ = 1.2 g/cm³、h = 0.3 m，理论 p = 3.6 kPa，与压强计读数比对，验证公式。',
      build() { mechPick('liquid', { rho: 1.2, h: 0.3 }); mechRender(); },
      steps: [
        { t: '把 ρ 设为 <b>1.2 g/cm³</b>、h 设为 <b>0.3 m</b>', c: () => M.p.rho >= 1.15 && M.p.h >= 0.25 },
        { t: '把探头放入液体，读出 p = <b>3.6 kPa</b>', c: () => !!M.act.lower && Math.abs(mechCalc().kPa - 3.6) < 0.1 },
        { t: '与理论值 ρgh 对比，误差为零，记录数据', c: () => M.rows.length >= 1 }
      ]
    },
    /* ---------- v5.86 力学第三批：功和功率 / 机械能 / 连通器 ---------- */
    {
      name: '功的计算 W = Gh', tag: '八年级下 · 功和机械能', desc: '5 kg 的物体被匀速提升 2 m：拉力等于重力，做功 W = Gh = 100 J。',
      build() { mechPick('work', { m: 5, h: 2, t: 4 }); mechRender(); },
      steps: [
        { t: '看清物重：G = mg = <b>50 N</b>', c: () => Math.abs(mechCalc().G - 50) < 0.01 },
        { t: '把物体匀速提升到 <b>2 m</b> 高处', c: () => !!M.act.lift && Math.abs(mechCalc().W - 100) < 0.05 },
        { t: '记录数据：W = Gh = 50 N × 2 m = <b>100 J</b>', c: () => M.rows.length >= 1 }
      ]
    },
    {
      name: '功率表示做功快慢', tag: '八年级下 · 功和机械能', desc: '同样做 100 J 的功，用 4 s 完成是 25 W，用 10 s 完成只有 10 W——功率比的是快慢。',
      build() { mechPick('work', { m: 5, h: 2, t: 4 }); mechRender(); },
      steps: [
        { t: '提升 2 m 用时 <b>4 s</b>：P = 100 J ÷ 4 s = <b>25 W</b>', c: () => !!M.act.lift && Math.abs(mechCalc().P - 25) < 0.1 },
        { t: '把时间调到 <b>10 s</b>：功率降到 <b>10 W</b>', c: () => M.p.t >= 9.9 && Math.abs(mechCalc().P - 10) < 0.1 },
        { t: '记录两组数据：做功相同，用时越短功率越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '动能与速度有关', tag: '八年级下 · 功和机械能', desc: '同一小球从 0.4 m 与 1.6 m 处滚下，到底速度 2.83 m/s 与 5.66 m/s，动能与 v² 成正比。',
      build() { mechPick('energy', { m: 1, h: 0.4, loss: 0 }); mechRender(); },
      steps: [
        { t: 'm = 1 kg、h = <b>0.4 m</b>：释放后 v = <b>2.83 m/s</b>', c: () => !!M.act.release && Math.abs(mechCalc().v - 2.83) < 0.02 },
        { t: '把起始高度调到 <b>1.6 m</b>：v 升到 <b>5.66 m/s</b>，Ek 从 4 J 变 16 J', c: () => M.p.h >= 1.55 && Math.abs(mechCalc().v - 5.66) < 0.03 },
        { t: '记录数据：质量不变时，速度越大动能越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '动能与质量有关', tag: '八年级下 · 功和机械能', desc: '同样从 0.8 m 高处滚下，质量从 1 kg 增到 3 kg，动能从 8 J 增到 24 J，到底速度不变。',
      build() { mechPick('energy', { m: 1, h: 0.8, loss: 0 }); mechRender(); },
      steps: [
        { t: '1 kg 小球：Ep = Ek = <b>8 J</b>，v = 4 m/s', c: () => !!M.act.release && Math.abs(mechCalc().Ek - 8) < 0.05 },
        { t: '把质量调到 <b>3 kg</b>：Ek = <b>24 J</b>，v 仍是 4 m/s', c: () => M.p.m >= 2.9 && Math.abs(mechCalc().Ek - 24) < 0.1 && Math.abs(mechCalc().v - 4) < 0.02 },
        { t: '记录数据：同一高度，质量越大动能越大', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '重力势能与高度有关', tag: '八年级下 · 功和机械能', desc: '同一小球，高度 0.4 m 时 Ep = 4 J，1.6 m 时 Ep = 16 J。',
      build() { mechPick('energy', { m: 1, h: 0.4, loss: 0 }); mechRender(); },
      steps: [
        { t: 'h = <b>0.4 m</b>：Ep = mgh = <b>4 J</b>', c: () => Math.abs(mechCalc().Ep - 4) < 0.05 },
        { t: '把高度调到 <b>1.6 m</b>：Ep = <b>16 J</b>', c: () => M.p.h >= 1.55 && Math.abs(mechCalc().Ep - 16) < 0.1 },
        { t: '记录数据：质量不变时，高度越高重力势能越大', c: () => M.rows.length >= 1 }
      ]
    },
    {
      name: '机械能守恒与阻力损失', tag: '八年级下 · 功和机械能', desc: '无阻力时 Ep 全部转成 Ek；设 30% 阻力损失后，Ep = 8 J 只剩 Ek = 5.6 J，速度从 4 m/s 降到 3.35 m/s。',
      build() { mechPick('energy', { m: 1, h: 0.8, loss: 0 }); mechRender(); },
      steps: [
        { t: '阻力损失 <b>0%</b>：Ep = Ek = 8 J，v = <b>4 m/s</b>（机械能守恒）', c: () => !!M.act.release && Math.abs(mechCalc().v - 4) < 0.02 },
        { t: '把阻力损失调到 <b>30%</b>：Ek 只剩 <b>5.6 J</b>，v = 3.35 m/s', c: () => M.p.loss >= 25 && Math.abs(mechCalc().Ek - 5.6) < 0.15 },
        { t: '记录数据：有摩擦或空气阻力时机械能减少', c: () => M.rows.length >= 2 }
      ]
    },
    {
      name: '连通器液面相平', tag: '八年级下 · 压强', desc: '粗细不同的三个容器底部连通，静止后液面总在同一水平面上。',
      build() { mechPick('connect', { rho: 1, h: 0.3 }); mechRender(); },
      steps: [
        { t: '向左侧容器倒水，看水在连通管里流动', c: () => !!M.act.pour },
        { t: '静置：三个容器液面<strong>相平</strong>（红色虚线）', c: () => !!M.act.settle },
        { t: '记录读数：各容器底部压强都是 ρgh = <b>3 kPa</b>', c: () => M.rows.length >= 1 }
      ]
    },
    {
      name: '连通器底部压强与液面高度', tag: '八年级下 · 压强', desc: '把液面从 0.1 m 抬到 0.4 m，底部压强从 1 kPa 增到 4 kPa，与容器粗细无关。',
      build() { mechPick('connect', { rho: 1, h: 0.1 }); mechRender(); },
      steps: [
        { t: '液面高 0.1 m：底部压强 <b>1 kPa</b>', c: () => !!M.act.settle && Math.abs(mechCalc().kPa - 1) < 0.05 },
        { t: '把液面抬到 <b>0.4 m</b>：压强 <b>4 kPa</b>', c: () => M.p.h >= 0.35 && Math.abs(mechCalc().kPa - 4) < 0.1 },
        { t: '记录数据：同一液体，底部压强只由液面高度决定', c: () => M.rows.length >= 2 }
      ]
    }
  ],
  opt: [
    {
      name: '探究光的反射规律', tag: '八年级上 · 光现象', desc: '改变入射角，量出对应的反射角：两条光线分居法线两侧，反射角始终等于入射角。',
      build() { optPick('reflect', { inc: 40 }); optRender(); },
      steps: [
        { t: '发出一条入射光线（右侧「发出一条入射光线」），入射角 40°', c: () => !!O.act.emit && O.p.inc > 35 && O.p.inc < 45 },
        { t: '读出反射角：也是 <b>40°</b>，反射角等于入射角', c: () => { const c = optCalc(); return !!O.act.emit && Math.abs(c.ref - 40) < 0.5; } },
        { t: '把入射角改成 <b>20°</b>：反射角同步变成 20°，两者一起变小', c: () => { const c = optCalc(); return O.p.inc <= 20 && Math.abs(c.ref - 20) < 0.5; } },
        { t: '再改成 <b>70°</b>：反射角仍与之相等，说明 r = i 是普遍规律', c: () => { const c = optCalc(); return O.p.inc >= 70 && Math.abs(c.ref - 70) < 0.5; } },
        { t: '记录至少两组数据', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '平面镜成像的特点', tag: '八年级上 · 光现象', desc: '蜡烛在镜前 0.5 m 处，镜后的像也在 0.5 m 处、大小一样，而且是正立的虚像。',
      build() { optPick('mirror', { d: 0.5, h: 0.3 }); optRender(); },
      warns: [{ m: '平面镜成的是虚像，拿光屏到镜后去接是接不到的', w: () => !!O.act.look && O.p.d > 1.2 }],
      steps: [
        { t: '把蜡烛立在镜前（右侧「把蜡烛立在镜前」），物距 0.5 m', c: () => !!O.act.place && O.p.d > 0.45 && O.p.d < 0.55 },
        { t: '从镜前观察虚像：像距 <b>0.5 m</b>，与物距相等', c: () => { const c = optCalc(); return !!O.act.look && Math.abs(c.dh - c.d) < 0.01; } },
        { t: '把物距改成 <b>1.0 m</b>：像距同步变 1.0 m，像的大小不变', c: () => { const c = optCalc(); return O.p.d >= 0.95 && Math.abs(c.dh - c.d) < 0.01; } },
        { t: '记录数据：物像等距、等大、正立虚像', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '光从空气斜射入水中', tag: '八年级上 · 光现象', desc: '光斜射到水面上，一部分反射、一部分折射进入水中，折射角比入射角小。',
      build() { optPick('refract', { inc: 45, n: 1.33 }); optRender(); },
      steps: [
        { t: '让光射到水面（入射角 45°），观察光线在水面 <b>偏折</b>', c: () => !!O.act.shine && Math.abs(O.p.inc - 45) < 0.5 },
        { t: '读出折射角：约 <b>32°</b>，比入射角小', c: () => { const c = optCalc(); return c.ref > 30 && c.ref < 34; } },
        { t: '把入射角减到 <b>0°</b>（垂直入射）：光不偏折，r = i = 0°', c: () => { const c = optCalc(); return O.p.inc === 0 && c.ref === 0; } },
        { t: '换玻璃（n = 1.5），入射角 45°：折射角更小，约 <b>28°</b>', c: () => { const c = optCalc(); return O.p.n >= 1.5 && O.p.inc >= 44 && c.ref > 27 && c.ref < 29; } },
        { t: '记录至少两组数据', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '小孔成像：像的形状与大小', tag: '八年级上 · 光现象', desc: '光沿直线传播，烛焰的光穿过小孔在光屏上成倒立的实像，像的大小由像距与物距之比决定。',
      build() { optPick('pinhole', { H: 4, u: 15, v: 15 }); optRender(); },
      steps: [
        { t: '点燃蜡烛并看光屏上的像：<b>倒立</b>的实像', c: () => !!O.act.light && !!O.act.observe },
        { t: '物距 = 像距 = 15 cm 时，像高等于物高 <b>4 cm</b>', c: () => { const c = optCalc(); return Math.abs(c.hi - 4) < 0.1; } },
        { t: '把光屏移远到 <b>30 cm</b>：像高变成 <b>8 cm</b>，像变大但仍倒立', c: () => { const c = optCalc(); return O.p.v >= 30 && Math.abs(c.hi - 8) < 0.2; } },
        { t: '把物距也拉到 30 cm（v = 30）：像高回到 4 cm，说明关键看 v/u 的比', c: () => { const c = optCalc(); return O.p.u >= 30 && Math.abs(c.ratio - 1) < 0.05; } },
        { t: '记录数据', c: () => O.rows.length >= 2 }
      ]
    },
    {
      name: '凸透镜成倒立缩小的实像（u > 2f）', tag: '八年级上 · 透镜及其应用', desc: 'f = 10 cm、物距 30 cm（u > 2f）：光屏上得到倒立缩小的实像，照相机就是这个原理。',
      build() { optPick('lens', { f: 10, u: 30 }); optRender(); },
      steps: [
        { t: '放好蜡烛、透镜与光屏（f = 10 cm，u = 30 cm）', c: () => !!O.act.place && O.p.u > 29 && O.p.u < 31 },
        { t: '移动光屏找到清晰的像：像距约 <b>15 cm</b>', c: () => { const c = optCalc(); return !!O.act.adjust && Math.abs(c.v - 15) < 0.5; } },
        { t: '看像的性质：<b>倒立、缩小的实像</b>（放大率 0.5）', c: () => { const c = optCalc(); return c.kind.indexOf('缩小') > -1 && Math.abs(c.mag - 0.5) < 0.02; } },
        { t: '记录数据', c: () => O.rows.length >= 1 }
      ]
    },
    {
      name: '凸透镜成倒立放大的实像（f < u < 2f）', tag: '八年级上 · 透镜及其应用', desc: '物距从 30 cm 移到 15 cm（f < u < 2f）：像变成倒立放大的实像，像距大于 2f。',
      build() { optPick('lens', { f: 10, u: 15 }); optRender(); },
      steps: [
        { t: '把物距调到 <b>15 cm</b>（f < u < 2f）', c: () => !!O.act.place && O.p.u > 14 && O.p.u < 16 },
        { t: '移动光屏找像：像距约 <b>30 cm</b>，比物距还大', c: () => { const c = optCalc(); return !!O.act.adjust && Math.abs(c.v - 30) < 1; } },
        { t: '像的性质：<b>倒立、放大</b>的实像（放大率 2 倍）——投影仪原理', c: () => { const c = optCalc(); return c.kind.indexOf('放大') > -1 && Math.abs(c.mag - 2) < 0.06; } },
        { t: '记录数据', c: () => O.rows.length >= 1 }
      ]
    },
    {
      name: '凸透镜成正立放大的虚像（u < f）', tag: '八年级上 · 透镜及其应用', desc: '物距 6 cm（u < f）：光屏上得不到像，从透镜另一侧看过去是正立放大的虚像，这就是放大镜。',
      build() { optPick('lens', { f: 10, u: 6 }); optRender(); },
      warns: [{ m: 'u < f 时折射光线不相交，光屏上永远接不到像——只能透过透镜看虚像', w: () => O.p.u < O.p.f && !!O.act.adjust }],
      steps: [
        { t: '把物距调到 <b>6 cm</b>（u < f）', c: () => !!O.act.place && O.p.u > 5 && O.p.u < 7 },
        { t: '看读数：像的性质是 <b>正立放大的虚像</b>，与物同侧', c: () => { const c = optCalc(); return c.kind.indexOf('虚像') > -1; } },
        { t: '把物距减到 <b>4 cm</b>：仍是正立放大的虚像，但放大率反而变小——<b>越靠近焦点像越大</b>', c: () => { const c = optCalc(); return O.p.u <= 4 && c.kind.indexOf('虚像') > -1 && c.mag < 1.8; } },
        { t: '记录数据', c: () => O.rows.length >= 1 }
      ]
    },
    {
      name: '凸透镜成像规律：物距变化时像怎么变', tag: '八年级上 · 透镜及其应用', desc: '把物距从 30 cm 一路调到 6 cm，看像距与像的大小怎么连续变化，把规律串成一条线。',
      build() { optPick('lens', { f: 10, u: 30 }); optRender(); },
      steps: [
        { t: 'f = 10 cm，u = 30 cm：倒立缩小的实像，v ≈ 15 cm', c: () => { const c = optCalc(); return Math.abs(c.u - 30) < 0.5 && Math.abs(c.v - 15) < 0.5 && c.real; } },
        { t: 'u 减到 <b>20 cm</b>（= 2f）：像距也是 20 cm，倒立等大的实像（放大率 1）', c: () => { const c = optCalc(); return Math.abs(c.u - 20) < 0.5 && Math.abs(c.mag - 1) < 0.03; } },
        { t: 'u 再减到 <b>15 cm</b>：倒立放大的实像，v = 30 cm', c: () => { const c = optCalc(); return Math.abs(c.u - 15) < 0.5 && Math.abs(c.v - 30) < 1; } },
        { t: 'u 减到 <b>10 cm</b>（= f）：折射光平行射出，<b>不成像</b>', c: () => { const c = optCalc(); return Math.abs(c.u - 10) < 0.5 && c.none; } },
        { t: 'u 减到 <b>6 cm</b>（< f）：变正立放大的虚像——一倍焦距分虚实', c: () => { const c = optCalc(); return O.p.u <= 6 && c.kind.indexOf('虚像') > -1; } },
        { t: '记录至少三组数据，把 u、v、像的性质列在一起', c: () => O.rows.length >= 3 }
      ]
    }
  ]
};


export { EXP, EXPS, anyV, ordOf };
