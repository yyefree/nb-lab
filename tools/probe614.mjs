/* tools/probe614.mjs — v5.98 平板档回归（1280×800 视口）
   校验三件事：
     ① 顶栏动作按钮在 1280dp 下不被压缩裁切（文字完整，放不下就进「⋯ 更多」）；
     ② 熔化/沸腾的「加热」按钮真正推进加热时间 t（连点 4 次 → t=2min、40℃；点到沸点后温度停住）；
     ③ 弹簧测力计把「未调零 → 示数偏大 0.2 N」写进状态条与读数卡，调零后示数回到 G。
   用法： node tools/probe614.mjs [dist|url]      退出码：失败 → 1 */
import { openPage, HOME, DIST, NB_ERRORS } from './lib/cdp.mjs';
import { createChecks } from './lib/assert.mjs';

const arg = process.argv[2] || '';
const url = arg === 'dist' ? DIST : (arg || HOME);
const tag = arg === 'dist' ? 'dist' : 'dev';
const { check, finish } = createChecks();

const p = await openPage({ url, w: 1280, h: 800, wait: 3200 });

/* ① 顶栏不裁切 */
const bar = await p.ev(`(() => {
  const bar = document.querySelector('.top-actions');
  const more = document.querySelector('#act-more');
  const grp = bar && bar.querySelector('.grp.on');
  if (!bar || !grp) return { err: 'no-bar' };
  const clipped = [];
  Array.prototype.forEach.call(grp.children, el => {
    if (!el.offsetWidth) return;
    if (el.scrollWidth > el.clientWidth + 1) clipped.push((el.textContent || '').trim().slice(0, 8));
  });
  return {
    clipped,
    scrollW: bar.scrollWidth, clientW: bar.clientWidth,
    moreShown: !!(more && !more.hidden),
    moreOn: document.body.classList.contains('act-more-on')
  };
})()`);
check('1280dp 动作按钮文字不被裁切', bar && Array.isArray(bar.clipped) && bar.clipped.length === 0, JSON.stringify(bar));
check('放不下时「⋯ 更多」可用（溢出交给面板）', bar && (bar.moreShown || bar.scrollW <= bar.clientW + 1), JSON.stringify(bar));

/* ② 加热按钮推进时间：沸腾 */
const boil = await p.ev(`(() => {
  NB.api.optPick('boil', {});
  const btn = document.querySelector('#opt-ops [data-oop="heat"]');
  if (!btn) return { err: 'no-heat-btn' };
  for (let i = 0; i < 4; i++) btn.click();
  NB.api.optRender();
  const r1 = NB.api.optCalc();
  for (let i = 0; i < 30; i++) btn.click();
  NB.api.optRender();
  const r2 = NB.api.optCalc();
  const reads = Array.prototype.map.call(document.querySelectorAll('#opt-reads .mch-read'), e => e.textContent.replace(/\\s+/g, ''));
  return { t1: r1.tt, temp1: r1.t, t2: r2.tt, temp2: r2.t, boiling2: r2.boiling, bp: r2.bp, reads };
})()`);
check('沸腾：连点「给水加热」4 次 → t=2min / 40℃', boil && boil.t1 === 2 && boil.temp1 === 40, JSON.stringify(boil));
check('沸腾：继续加热到沸点后温度停在 100℃ 不变', boil && boil.boiling2 === true && boil.temp2 === boil.bp, JSON.stringify(boil));

/* ② 熔化：同一套推进逻辑 */
const melt = await p.ev(`(() => {
  NB.api.optPick('melt', {});
  const btn = document.querySelector('#opt-ops [data-oop="heat"]');
  for (let i = 0; i < 4; i++) btn.click();
  NB.api.optRender();
  const r = NB.api.optCalc();
  return { t: r.tt, temp: r.t, plateau: r.plateau };
})()`);
check('熔化：连点 4 次「开始加热」→ t=2min、进入 48℃ 平台', melt && melt.t === 2 && melt.temp === 48 && melt.plateau === true, JSON.stringify(melt));

/* ③ 弹簧测力计：未调零提示 + 调零后读数 */
const hook = await p.ev(`(() => {
  NB.api.mechPick('hook', {});
  const btn = id => document.querySelector('#mech-ops [data-mop="' + id + '"]');
  btn('hang').click();
  const c1 = NB.api.mechCalc();
  const status1 = (document.querySelector('#mech-status') || {}).textContent || '';
  const reads1 = Array.prototype.map.call(document.querySelectorAll('#mech-reads .mch-read'), e => e.textContent.replace(/\\s+/g, ''));
  btn('zero').click();
  const c2 = NB.api.mechCalc();
  const status2 = (document.querySelector('#mech-status') || {}).textContent || '';
  const reads2 = Array.prototype.map.call(document.querySelectorAll('#mech-reads .mch-read'), e => e.textContent.replace(/\\s+/g, ''));
  return {
    shown1: c1.shown, G: c1.G, status1: status1.slice(0, 40), reads1,
    shown2: c2.shown, status2: status2.slice(0, 40), reads2
  };
})()`);
check('测力计：未调零时示数偏大且状态条/读数卡明确提示', hook && hook.shown1 === hook.G + 0.2 &&
  /未调零/.test(hook.status1) && hook.reads1.some(s => /调零状态/.test(s) && /未调零/.test(s)), JSON.stringify(hook));
check('测力计：点「调零」后示数 = G', hook && hook.shown2 === hook.G && /已调零/.test(hook.reads2.join('')), JSON.stringify(hook));

const errs = await p.ev(NB_ERRORS);
check('全程无运行时异常', Array.isArray(errs) && errs.length === 0, JSON.stringify((errs || []).slice(0, 2)));
await p.close();
finish(tag);
