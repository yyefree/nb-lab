/* tools/probe616.mjs — v5.102 返回键层级退出 + 光热报告数据（1280×800 视口）
   校验六件事：
     ① 首屏压了哨兵记录（history.state.nbBack = 0），外壳才肯把返回键交给网页；
     ② 打开实验报告 → history 深度 +1，history.back() 只关报告，页面不退；
     ③ 实验库抽屉 / 试卷 / 资料卡 同样一按即关；
     ④ 报告 + 控制台同时开着时，返回只关最上面一层，下层还在；
     ⑤ 光热热学实验记录后，报告里不再出现 undefined（旧版把热学行套光学字段）；
     ⑥ 全程无运行时异常。
   用法： node tools/probe616.mjs [dist|url]      退出码：失败 → 1 */
import { openPage, HOME, DIST, NB_ERRORS } from './lib/cdp.mjs';
import { createChecks } from './lib/assert.mjs';

const arg = process.argv[2] || '';
const url = arg === 'dist' ? DIST : (arg || HOME);
const tag = arg === 'dist' ? 'dist' : 'dev';
const { check, finish } = createChecks();

const p = await openPage({ url, w: 1280, h: 800, wait: 3200 });

const depth = () => p.ev(`(history.state && history.state.nbBack) || 0`);
const on = sel => p.ev(`!!(document.querySelector('${sel}')||{}).classList && document.querySelector('${sel}').classList.contains('on')`);
const back = () => p.ev(`new Promise(r => { history.back(); setTimeout(() => r((history.state && history.state.nbBack) || 0), 420); })`);

/* ① 哨兵 */
const sentinel = await p.ev(`({ d: (history.state && history.state.nbBack) || 0, len: history.length })`);
check('首屏压哨兵记录（nbBack = 0，history 可后退）', sentinel && sentinel.d === 0 && sentinel.len >= 2, JSON.stringify(sentinel));

/* ② 报告：一按即关，不整页退出 */
const rp = await p.ev(`(() => { NB.api.rpOpen('opt'); return !!document.querySelector('#rp-mask').classList.contains('on'); })()`);
const rpDepth = await p.ev(`new Promise(r => setTimeout(() => r((history.state && history.state.nbBack) || 0), 200))`);
const rpAfter = await back();
const rpOpenNow = await on('#rp-mask');
check('打开报告压一层 history 记录', rp === true && rpDepth === 1, JSON.stringify({ rp, rpDepth }));
check('返回键只关实验报告（页面不退出）', rpOpenNow === false && rpAfter === 0, JSON.stringify({ rpOpenNow, rpAfter }));

/* ③ 抽屉 / 试卷 / 资料卡 */
const drawer = await p.ev(`(() => { NB.api.openDrawer('mech'); return !!document.querySelector('#drawer').classList.contains('on'); })()`);
const drawerAfter = await on('#drawer');
const drawerBack = await back();
const drawerNow = await on('#drawer');
check('返回键关掉实验库抽屉', drawer === true && drawerAfter === true && drawerNow === false && drawerBack === 0, JSON.stringify({ drawerNow, drawerBack }));

const quiz = await p.ev(`(() => { NB.api.qzOpen(); return !!document.querySelector('#qz-mask').classList.contains('on'); })()`);
const quizBack = await back();
const quizNow = await on('#qz-mask');
check('返回键关掉试卷浮层', quiz === true && quizNow === false && quizBack === 0, JSON.stringify({ quizNow, quizBack }));

const kb = await p.ev(`(() => { NB.api.kbShow('ar'); document.querySelector('#kb-modal').classList.add('on'); return !!document.querySelector('#kb-modal').classList.contains('on'); })()`);
const kbBack = await back();
const kbNow = await on('#kb-modal');
check('返回键关掉实验资料卡', kb === true && kbNow === false && kbBack === 0, JSON.stringify({ kbNow, kbBack }));

/* ④ 两层叠开：只关最上面一层 */
const two = await p.ev(`(() => {
  NB.api.openConsole();
  NB.api.rpOpen('phy');
  return new Promise(r => setTimeout(() => r({
    d: (history.state && history.state.nbBack) || 0,
    cf: !!document.querySelector('#cf-mask').classList.contains('on'),
    rp: !!document.querySelector('#rp-mask').classList.contains('on')
  }), 250));
})()`);
const twoBack = await back();
const twoNow = await p.ev(`({ cf: !!document.querySelector('#cf-mask').classList.contains('on'), rp: !!document.querySelector('#rp-mask').classList.contains('on'), d: (history.state && history.state.nbBack) || 0 })`);
check('两层叠开时返回只关最上层（报告关、控制台留）', two && two.d === 2 && two.cf && two.rp && twoNow.rp === false && twoNow.cf === true && twoNow.d === 1, JSON.stringify({ two, twoNow }));
await p.ev(`(() => { NB.api.closeConsole(); return true; })()`);
await back();

/* ④b v5.119：内联折叠面板（实验记录 / 电表读数）也占一层返回 */
const logOpen = await p.ev(`(() => { const e = document.querySelector('#chem-loghead'); e.click(); return new Promise(r => setTimeout(() => r(!document.querySelector('#chem-logwrap').classList.contains('collapsed')), 200)); })()`);
const logDepth = await p.ev(`new Promise(r => setTimeout(() => r((history.state && history.state.nbBack) || 0), 200))`);
const logBack = await back();
const logNow = await p.ev(`!(document.querySelector('#chem-logwrap').classList.contains('collapsed'))`);
check('展开实验记录后压一层 history', logOpen === true && logDepth === 1, JSON.stringify({ logOpen, logDepth }));
check('返回键先收起实验记录（页面不退出）', logNow === false && logBack === 0, JSON.stringify({ logNow, logBack }));

const meter = await p.ev(`(() => {
  document.querySelector('#tabs button[data-view="phy"]').click();
  return new Promise(r => setTimeout(() => {
    /* 电表读数在物理页默认展开，但历史会话可能把它收起来过：先确保展开再测 */
    const wrap = document.querySelector('#phy-meterswrap');
    if (wrap.classList.contains('collapsed')) document.querySelector('#phy-mhead').click();
    setTimeout(() => r({
      shown: wrap.getClientRects().length > 0,
      open: !wrap.classList.contains('collapsed'),
      d: (history.state && history.state.nbBack) || 0
    }), 250);
  }, 400));
})()`);
await back();
const meterNow = await p.ev(`new Promise(r => setTimeout(() => r({
  open: !document.querySelector('#phy-meterswrap').classList.contains('collapsed'),
  d: (history.state && history.state.nbBack) || 0
}), 420))`);
check('物理页默认展开的电表读数也能被返回收起', meter && meter.shown && meter.open && meterNow.open === false && meterNow.d === 0, JSON.stringify({ meter, meterNow }));
await p.ev(`(() => { document.querySelector('#tabs button[data-view="chem"]').click(); return true; })()`);

/* ⑤ 光热热学记录 → 报告里不出现 undefined */
const rep = await p.ev(`(() => {
  NB.api.optPick('boil', {});
  NB.api.optParam('tt', 2);
  NB.api.optRecord();
  NB.api.optPick('melt', {});
  NB.api.optParam('tt', 5);
  NB.api.optRecord();
  const d = NB.api.rpData();
  const rows = d.optRows.map(r => (r.ps || '') + ' | ' + (r.rs || ''));
  return { n: d.optRows.length, rows, bad: rows.filter(s => /undefined|NaN/.test(s)) };
})()`);
check('光热热学数据进报告且无 undefined', rep && rep.n >= 2 && rep.bad.length === 0 && rep.rows.some(s => /沸点|沸腾/.test(s)) && rep.rows.some(s => /熔化|固液/.test(s)), JSON.stringify(rep));

/* ⑥ 无异常 */
const errs = await p.ev(NB_ERRORS);
check('全程无运行时异常', Array.isArray(errs) && errs.length === 0, JSON.stringify((errs || []).slice(0, 2)));
await p.close();
finish(tag);
