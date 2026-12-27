/* exp/catalog/phy.js — 物理电学 25 个教材实验
   v5.95 从 exp/catalog.js 拆出（原样搬移，条目与判定条件一字未改）。
   这里只放数据：每条 { name, tag, desc, build(), steps[], check() }，判分逻辑仍在条目自己的 check 里。 */
import { DT, P, PARTS, TB, key, renderPhy, solveCircuit } from '../../phy/core.js';
import { EN, energyOf, energyReset } from '../../phy/energy.js';
import { dtRender, fitCurve, fitEMF, fitR, preset, renderPhyInspector, setStatus2 } from '../../phy/ui.js';
import { GEAR } from '../../domain/gear.js';
import { $ } from '../../core/util.js';
import { rmOf } from './shared.js';

export const PHY_EXPS = [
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
];
