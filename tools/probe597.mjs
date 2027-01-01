/* tools/probe597.mjs — v5.97「光与热」批次回归
   校验：OPT 模型 14 个（新增 9）、光与热实验条目 18 个（新增 10）、每个模型都能
   画图 / 出读数 / 有记录操作、每条新实验 build 后场景非空且每步判定可求值、
   典型动作链能走通并落一条数据、关键数值符合教学口径、expStart 可起跑、无异常。
   用法： node tools/probe597.mjs [dist|url]      退出码：失败 → 1 */
import { openPage, HOME, DIST, NB_ERRORS } from './lib/cdp.mjs';
import { createChecks } from './lib/assert.mjs';

const arg = process.argv[2] || '';
const url = arg === 'dist' ? DIST : (arg || HOME);
const tag = arg === 'dist' ? 'dist' : 'dev';
const { check, finish } = createChecks();

const p = await openPage({ url, w: 1440, h: 900, wait: 3200 });

/* 1. 模型与条目规模 */
const size = await p.ev('(() => ({ models: Object.keys(NB.api.OPT || {}).length, opt: (NB.catalog.opt || []).length, total: Object.keys(NB.catalog).reduce((n, k) => n + NB.catalog[k].length, 0) }))()');
check('OPT 模型 14 个（v5.122 起）', size && size.models === 14, JSON.stringify(size));
check('光与热实验 18 个，四科合计 145', size && size.opt === 18 && size.total === 145, JSON.stringify(size));

/* 2. 每个模型：场景非空 + 读数卡 ≥3 + 至少两个操作且含记录 */
const perModel = await p.ev(`(() => {
  const out = [];
  Object.keys(NB.api.OPT).forEach(m => {
    const why = [];
    try {
      NB.api.optPick(m, {});
      NB.api.optRender();
      const svg = (document.querySelector('#opt-svg') || {}).innerHTML || '';
      if (svg.length < 400) why.push('svg ' + svg.length);
      const reads = document.querySelectorAll('#opt-reads .mch-read').length;
      if (reads < 3) why.push('reads ' + reads);
      const spec = NB.api.OPT[m];
      if (!spec.ops || spec.ops.length < 2) why.push('ops');
      if (!spec.ops.some(o => o.rec)) why.push('no-rec');
      const ops = document.querySelectorAll('#opt-ops [data-oop]').length;
      if (ops !== (spec.ops || []).length) why.push('ops-dom ' + ops);
    } catch (e) { why.push('throw ' + String(e).slice(0, 50)); }
    if (why.length) out.push(m + ': ' + why.join('/'));
  });
  return out;
})()`);
check('每个模型都能作图 / 出读数 / 有记录操作', Array.isArray(perModel) && perModel.length === 0, (perModel || []).slice(0, 3).join(' | '));

/* 3. 新增实验：build 后场景非空、每一步判定可求值 */
const stepRun = await p.ev(`(() => {
  const out = [];
  NB.catalog.opt.forEach((e, i) => {
    if (i < 8) return;
    const why = [];
    try {
      e.build();
      const svg = (document.querySelector('#opt-svg') || {}).innerHTML || '';
      if (svg.length < 400) why.push('svg ' + svg.length);
      e.steps.forEach((s, j) => {
        try { const v = s.c(); if (typeof v !== 'boolean') why.push('step' + j + ':' + typeof v); }
        catch (err) { why.push('step' + j + ' throw ' + String(err).slice(0, 40)); }
      });
    } catch (err) { why.push('build throw ' + String(err).slice(0, 40)); }
    if (why.length) out.push('opt[' + i + '] ' + e.name + ' → ' + why.join(' ; '));
  });
  return out;
})()`);
check('9 条新实验 build 可跑、每步判定可求值', Array.isArray(stepRun) && stepRun.length === 0, (stepRun || []).slice(0, 2).join(' | '));

/* 4. 典型动作链：点操作 + 改参数 + 记录，末条数据能出文本 */
const flow = await p.ev(`(() => {
  const bad = [];
  const walk = (model, patch, acts) => {
    try {
      NB.api.optPick(model, patch);
      acts.forEach(id => NB.api.optAct(id));
      const rows = NB.state.O.rows.length;
      if (!rows) bad.push(model + ' 未记录');
      const txt = NB.api.optCSV();
      if (!txt || txt.indexOf(model === 'shadow' ? '影长' : '') < 0 && model === 'shadow') bad.push('shadow csv 缺影长');
      const svg = (document.querySelector('#opt-svg') || {}).innerHTML || '';
      if (svg.length < 400) bad.push(model + ' svg ' + svg.length);
    } catch (e) { bad.push(model + ' throw ' + String(e).slice(0, 40)); }
  };
  walk('shadow', { u: 10 }, ['light', 'screen', 'rec']);
  walk('disperse', { inc: 50 }, ['shine', 'screen', 'rec']);
  walk('concave', { f: 10, u: 20 }, ['place', 'look', 'rec']);
  walk('totrefl', { inc: 45, n: 1.5 }, ['shine', 'rec']);
  walk('thermo', { t: 80 }, ['insert', 'read', 'rec']);
  walk('melt', { tt: 4 }, ['heat', 'observe', 'rec']);
  walk('boil', { tt: 10, p: 1 }, ['heat', 'observe', 'rec']);
  walk('heatmix', { m1: 100, t1: 80, m2: 100, t2: 20 }, ['mix', 'read', 'rec']);
  NB.api.optClearRows();
  return bad;
})()`);
check('8 个新模型的典型动作链可跑并记录', Array.isArray(flow) && flow.length === 0, (flow || []).slice(0, 3).join(' | '));

/* 5. 关键数值（教学口径） */
const nums = await p.ev(`(() => {
  const r = {}, C = () => NB.api.optCalc();
  NB.api.optPick('shadow', { H: 4, u: 20, v: 20 }); r.L = C().L;
  NB.api.optPick('totrefl', { inc: 30, n: 1.5 }); r.C = C().crit; r.tot1 = C().tot;
  NB.api.optPick('totrefl', { inc: 45, n: 1.5 }); r.tot2 = C().tot;
  NB.api.optPick('concave', { f: 10, u: 20 }); r.v = C().v; r.mag = C().mag;
  NB.api.optPick('disperse', { inc: 50 }); r.spread = C().spread;
  NB.api.optPick('melt', { tt: 4 }); r.mt = C().t; r.plat = C().plateau;
  NB.api.optPick('boil', { tt: 10, p: 1 }); r.bt = C().t; r.boil = C().boiling;
  NB.api.optPick('heatmix', { m1: 100, t1: 80, m2: 100, t2: 20 }); r.tmix = C().tmix; r.qeq = Math.abs(C().qout - C().qin) < 0.01;
  return r;
})()`);
const okNums = nums && nums.L === 8 && Math.abs(nums.C - 41.81) < 0.5 && nums.tot1 === false && nums.tot2 === true
  && Math.abs(nums.v - 6.67) < 0.1 && Math.abs(nums.mag - 0.33) < 0.02 && nums.spread > 0.2
  && nums.mt === 48 && nums.plat === true && nums.bt === 100 && nums.boil === true && nums.tmix === 50 && nums.qeq === true;
check('关键数值：L=8 / C≈41.8（45°全反射）/ 凹透镜 v≈6.67 / 熔化 48 / 沸腾 100 / 末温 50、Q放=Q吸', okNums, JSON.stringify(nums));

/* 6. expStart 起跑 9 条新实验 */
const starts = await p.ev(`(() => {
  const bad = [];
  for (let i = 8; i < NB.catalog.opt.length; i++) {
    try { NB.api.expStart('opt', i); } catch (e) { bad.push(i + ' ' + String(e).slice(0, 40)); }
  }
  return bad;
})()`);
check('expStart 可起跑 9 条新实验', Array.isArray(starts) && starts.length === 0, (starts || []).slice(0, 3).join(' | '));

/* 7. 界面文案：tab / 搜索 / 目录入口都切到「光与热」 */
const ui = await p.ev(`(() => ({
  tab: (document.querySelector('.tab[data-view="opt"]') || {}).textContent || '',
  cats: document.querySelectorAll('#opt-cats .lib-cat').length,
  search: (document.querySelector('#opt-search') || {}).placeholder || ''
}))()`);
check('tab/搜索/目录文案已切到「光热」，目录 14 个模型（v5.122）', ui && /光.*热/.test(ui.tab) && ui.cats === 14 && /光与热/.test(ui.search), JSON.stringify(ui));

/* 8. 无异常 */
const errs = await p.ev(NB_ERRORS);
check('全程无页面异常', !errs || errs.length === 0, JSON.stringify(errs || []).slice(0, 120));
const cdperr = await p.close();
check('CDP 层无异常', cdperr.length === 0, cdperr.slice(0, 2).join(' | '));
finish(tag);
