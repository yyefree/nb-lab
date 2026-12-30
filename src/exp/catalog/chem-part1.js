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


const PART1 = [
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
];

export { PART1 };