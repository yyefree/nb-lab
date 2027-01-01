/* tools/probe622-heat.mjs — v5.122 热学补齐专项自检
   覆盖：比热容实验台（specheat 模型）场景/读数/记录/CSV、新增教材实验「比热容：水与食用油加热对比」
   全步骤跑通、题库 opt 学科扩题、闯关 opt 新增 o3/o4 两关与题池可达性。
   用法：node tools/probe622-heat.mjs [dist] */
import { openPage, sleep } from './lib/cdp.mjs';
import { createChecks, errLine } from './lib/assert.mjs';

const mode = process.argv[2] === 'dist' ? 'dist' : 'dev';
const { check, report } = createChecks();
const p = await openPage({ url: mode === 'dist' ? undefined : undefined, w: 1440, h: 900 });
const ev = p.ev;

check('页面加载出 NB', await ev('!!(window.NB && NB.api)'));

/* ---------- 1. 模型与界面 ---------- */
const keys = await ev('Object.keys(NB.api.OPT)');
check('OPT 模型含 specheat', Array.isArray(keys) && keys.indexOf('specheat') > -1, String(Array.isArray(keys) ? keys.length : keys) + ' 个模型');

await ev('NB.api.optPick("specheat", { mass: 200, P: 100, tt: 0 })');
await sleep(200);
const pon = await ev('NB.api.optCurrent()');
check('切换到比热容模型', pon === 'specheat', String(pon));

const nslider = await ev('document.querySelectorAll("#opt-params .pv-row, #opt-params input[type=range]").length');
check('参数滑杆渲染（质量/功率/时间）', nslider >= 3, 'ranges=' + nslider);

const svg0 = await ev('(document.getElementById("opt-svg")||{}).innerHTML || ""');
check('场景画布画出水与食用油两杯', svg0.indexOf('食用油') > -1 && svg0.indexOf('水') > -1, 'len=' + svg0.length);
check('场景含温度—时间图像', svg0.indexOf('温度—时间图像') > -1);
check('未加热时给出操作指引', svg0.indexOf('同时给水和油加热') > -1);

/* 初始读数：两杯都是 20 ℃ */
const c0 = await ev('(function(){var c=NB.api.optCalc();return {tw:c.tw,to:c.to,Q:c.Q};})()');
check('初始水/油温度同为 20 ℃', c0 && Math.abs(c0.tw - 20) < 0.05 && Math.abs(c0.to - 20) < 0.05, JSON.stringify(c0));

/* ---------- 2. 加热按钮真正推进时间与温度 ---------- */
await ev('NB.api.optAct("heat");NB.api.optAct("heat");NB.api.optAct("heat");NB.api.optAct("heat");');
await sleep(200);
const c1 = await ev('(function(){var c=NB.api.optCalc();return {tt:NB.state.O.p.tt,tw:c.tw,to:c.to,Q:c.Q};})()');
check('点 4 次加热 → 时间 2.0 min', c1 && Math.abs(c1.tt - 2) < 0.01, 'tt=' + (c1 && c1.tt));
check('水约 34 ℃、油约 49 ℃', c1 && Math.abs(c1.tw - 34.3) < 0.6 && Math.abs(c1.to - 48.6) < 0.6, JSON.stringify(c1));
check('吸收热量 Q = Pt = 12000 J', c1 && Math.abs(c1.Q - 12000) < 1, String(c1 && c1.Q));

await ev('NB.api.optAct("observe")');
await sleep(200);
const reads = await ev('document.querySelectorAll("#opt-reads .rd-row, #opt-reads .read-row, #opt-reads > *").length');
check('读数卡渲染 5 项', reads >= 5, 'reads=' + reads);
const readsTxt = await ev('(document.getElementById("opt-reads")||{}).textContent || ""');
check('读数卡给出「水的比热容大，升温慢」结论', readsTxt.indexOf('比热容大') > -1);
check('读数卡列出油温高于水温', readsTxt.indexOf('食用油') > -1);

/* ---------- 3. 加热到 6 min：油过 100 ℃、水不到 70 ℃ ---------- */
await ev('for (var i=0;i<8;i++) NB.api.optAct("heat");');
await sleep(200);
const c2 = await ev('(function(){var c=NB.api.optCalc();return {tt:NB.state.O.p.tt,tw:c.tw,to:c.to,dtw:c.dtw,dto:c.dto,ratio:(c.dto/c.dtw)};})()');
check('加热到 6 min 后油温超过 100 ℃', c2 && c2.to > 100, JSON.stringify(c2));
check('水升温与油升温之比约为 2', c2 && Math.abs(c2.ratio - 2) < 0.12, 'ratio=' + (c2 && c2.ratio.toFixed(2)));
check('水未沸腾（< 70 ℃）', c2 && c2.tw < 70, 'tw=' + (c2 && c2.tw));

const svg1 = await ev('(document.getElementById("opt-svg")||{}).innerHTML || ""');
check('场景标注油升温更快（Δ 温度）', svg1.indexOf('油 Δt') > -1);

/* ---------- 4. 记录与 CSV ---------- */
await ev('NB.api.optAct("rec"); NB.api.optAct("rec");');
await sleep(200);
const rows = await ev('NB.state.O.rows.length');
check('记录两组数据', rows >= 2, 'rows=' + rows);
const csv = await ev('NB.api.optCSV()');
check('CSV 导出含水/油温度', typeof csv === 'string' && csv.indexOf('油') > -1, 'len=' + (csv || '').length);
const rowTxt = await ev('(function(){var r=NB.state.O.rows[0];return NB.api.optCSV?r:r;})()');
check('记录行带 model=specheat', rowTxt && rowTxt.model === 'specheat', JSON.stringify(rowTxt && rowTxt.model));

/* ---------- 5. 教材实验条目全步骤跑通 ---------- */
const idx = await ev('NB.catalog.opt.findIndex(function(e){return e.name.indexOf("比热容：水与食用油加热对比")===0;})');
check('目录新增「比热容：水与食用油加热对比」', typeof idx === 'number' && idx >= 0, 'idx=' + idx);
const nsteps = await ev('NB.catalog.opt[' + idx + '].steps.length');
check('该实验有 5 个步骤', nsteps === 5, 'steps=' + nsteps);

await ev('NB.api.expStart("opt", ' + idx + ')');
await sleep(400);
const st0 = await ev('NB.state.EXP.def ? NB.state.EXP.def.name : ""');
check('实验已载入并进入光热视图', st0.indexOf('比热容') > -1, String(st0));

/* 步骤 1：加热到 2 min */
await ev('for (var i=0;i<4;i++) NB.api.optAct("heat");');
await sleep(900);
const s1 = await ev('NB.state.EXP.step');
check('步骤 1 通过（加热到 2 min）', s1 >= 1, 'step=' + s1);
/* 步骤 2：读两支温度计 */
await ev('NB.api.optAct("observe")');
await sleep(900);
const s2 = await ev('NB.state.EXP.step');
check('步骤 2 通过（读两支温度计）', s2 >= 2, 'step=' + s2);
/* 步骤 3：加热到 6 min */
await ev('for (var i=0;i<8;i++) NB.api.optAct("heat");');
await sleep(900);
const s3 = await ev('NB.state.EXP.step');
check('步骤 3 通过（油超 100 ℃、水喷 70 ℃ 以下）', s3 >= 3, 'step=' + s3);
/* 步骤 4 自动满足（升温比≈2），步骤 5 记录两次 */
await sleep(900);
await ev('NB.api.optAct("rec"); NB.api.optAct("rec");');
await sleep(2000);
const s5 = await ev('(function(){return {step:NB.state.EXP.step,n:NB.state.EXP.def.steps.length,score:NB.state.EXP.score};})()');
check('5 步全部完成、得分 100', s5 && s5.step >= 5 && s5.score >= 100, JSON.stringify(s5));

/* ---------- 6. 题库与闯关 ---------- */
const optQ = await ev('NB.api.QB.filter(function(q){return q.sub==="opt";}).length');
check('opt 学科题池扩到 45 题', optQ >= 45, 'n=' + optQ);
const chs = await ev('(function(){var s={};NB.api.QB.forEach(function(q){if(q.sub==="opt")s[q.ch]=1;});return Object.keys(s);})()');
const need = ['温度与温度计', '物态变化', '内能', '比热容', '热量计算', '热值 热机'];
check('题库含 6 个热学章节', need.every(x => chs.indexOf(x) > -1), chs.join(' | '));
const heatN = await ev('NB.api.QB.filter(function(q){return q.sub==="opt" && ["温度与温度计","物态变化","内能","比热容","热量计算","热值 热机"].indexOf(q.ch)>-1;}).length');
check('热学题共 25 题', heatN === 25, 'n=' + heatN);

const qopt = await ev('NB.api.QUESTS.opt.length');
check('光与热闯关扩到 4 关', qopt === 4, 'n=' + qopt);
const qids = await ev('NB.api.QUESTS.opt.map(function(q){return q.id;}).join(",")');
check('新增 o3 物态变化 / o4 内能与比热容', qids === 'o1,o2,o3,o4', qids);
const poolO3 = await ev('(function(){var q=NB.api.QUESTS.opt[2];var n=0;q.quiz.forEach(function(ch){n+=NB.api.QB.filter(function(x){return x.sub==="opt"&&x.ch===ch;}).length;});return {ch:q.quiz,n:n,exps:q.exps.length};})()');
check('o3 题池有题、绑定 3 个物态变化实验', poolO3 && poolO3.n >= 9 && poolO3.exps === 3, JSON.stringify(poolO3));
const poolO4 = await ev('(function(){var q=NB.api.QUESTS.opt[3];var n=0;q.quiz.forEach(function(ch){n+=NB.api.QB.filter(function(x){return x.sub==="opt"&&x.ch===ch;}).length;});return {ch:q.quiz,n:n,exps:q.exps.length};})()');
check('o4 题池有题、绑定 2 个实验', poolO4 && poolO4.n >= 8 && poolO4.exps === 2, JSON.stringify(poolO4));

/* 关卡绑定的实验名都能在目录里找到（防改名后静默失配） */
const miss = await ev(`(function(){
  var bad=[];
  NB.api.QUESTS.opt.forEach(function(q){q.exps.forEach(function(n){
    if(!NB.catalog.opt.some(function(e){return e.name===n;})) bad.push(n);
  });});
  return bad;
})()`);
check('关卡绑定的实验全部存在', Array.isArray(miss) && miss.length === 0, JSON.stringify(miss));

/* 组卷：按热学章节抽题能凑满 10 题 */
const gen = await ev(`(function(){
  var ids=[];
  NB.api.QB.forEach(function(q){if(q.sub==='opt'&&q.ch==='比热容')ids.push(q.id);});
  return ids;
})()`);
check('比热容章节可抽题（≥6 题）', Array.isArray(gen) && gen.length >= 6, 'n=' + (gen || []).length);

/* 边界：极端参数（最小质量 100 g / 最大功率 200 W / 最长 12 min）下温度必须被教学上限截住，
   否则读数卡会出现「食用油 705 ℃」这种物理不成立的值（v5.122 审查发现并修复） */
const cEdge = await ev(`(function(){
  var O=NB.state.O;
  var bak={mass:O.p.mass,P:O.p.P,tt:O.p.tt};
  O.p.mass=100;O.p.P=200;O.p.tt=12;
  var c=NB.api.optCalc();
  var r={tw:c.tw,to:c.to,boiling:!!c.boiling,smoking:!!c.smoking,capW:c.capW,capO:c.capO};
  O.p.mass=bak.mass;O.p.P=bak.P;O.p.tt=bak.tt;
  return r;
})()`);
check('极端参数下食用油温度不超过 200 ℃ 上限', cEdge && cEdge.to <= 200.01 && cEdge.smoking === true, JSON.stringify(cEdge));
check('极端参数下水温封顶 100 ℃ 且标记沸腾', cEdge && Math.abs(cEdge.tw - 100) < 0.01 && cEdge.boiling === true, JSON.stringify(cEdge));
check('上限常量随结果导出（capW=100 / capO=200）', cEdge && cEdge.capW === 100 && cEdge.capO === 200, JSON.stringify(cEdge));

const errs = await p.close();
check('全程无页面异常', errs.length === 0, errLine(errs));

const ok = report('probe622');
process.exit(ok ? 0 : 1);

