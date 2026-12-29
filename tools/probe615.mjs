/* tools/probe615.mjs — v5.100 顶栏实验名与当前实验同步（1280×800 视口）
   校验四件事：
     ① 进力学台并选「弹簧测力计」→ 顶栏实验名跟着变成「弹簧测力计」（原来一直挂着上一个实验名）；
     ② 切到光热台并选「光的反射」→ 顶栏跟着变「光的反射」；
     ③ 用户双击改过名（manual）后，再换模型不会被自动覆盖；
     ④ 清掉 manual 标记后，切页签又恢复自动同步。
   用法： node tools/probe615.mjs [dist|url]      退出码：失败 → 1 */
import { openPage, HOME, DIST, NB_ERRORS } from './lib/cdp.mjs';
import { createChecks } from './lib/assert.mjs';

const arg = process.argv[2] || '';
const url = arg === 'dist' ? DIST : (arg || HOME);
const tag = arg === 'dist' ? 'dist' : 'dev';
const { check, finish } = createChecks();

const p = await openPage({ url, w: 1280, h: 800, wait: 3200 });

const titleNow = () => p.ev(`(document.querySelector('#doc-title')||{}).textContent`);

/* ① 力学台：选模型 → 顶栏同步 */
const mech = await p.ev(`(() => {
  document.querySelector('.tab[data-view="mech"]').click();
  NB.api.mechPick('hook', {});
  return { title: (document.querySelector('#doc-title')||{}).textContent, expect: NB.api.MECH['hook'].name };
})()`);
check('力学台：顶栏实验名 = 当前模型名（弹簧测力计）', mech && mech.title === mech.expect && /弹簧测力计/.test(mech.title), JSON.stringify(mech));

/* ② 光热台：换模型 → 顶栏同步 */
const opt = await p.ev(`(() => {
  document.querySelector('.tab[data-view="opt"]').click();
  NB.api.optPick('reflect', {});
  return { title: (document.querySelector('#doc-title')||{}).textContent, expect: NB.api.OPT['reflect'].name };
})()`);
check('光热台：顶栏实验名 = 当前模型名（光的反射）', opt && opt.title === opt.expect && /反射/.test(opt.title), JSON.stringify(opt));

/* ③ 手动改名保护 */
const manual = await p.ev(`(() => {
  const el = document.querySelector('#doc-title');
  el.textContent = '皇上的实验 A';
  el.dispatchEvent(new Event('blur'));
  NB.api.mechPick('lever', {});
  NB.api.optPick('mirror', {});
  return { title: el.textContent, manual: NB.api.docTitleIsManual(), stored: NB.api.docTitleGet() };
})()`);
check('双击改名后换模型不被自动覆盖', manual && manual.title === '皇上的实验 A' && manual.manual === true && manual.stored === '皇上的实验 A', JSON.stringify(manual));

/* ④ 清标记后恢复自动同步 */
const auto = await p.ev(`(() => {
  localStorage.removeItem('nbDocTitleManual.v1');
  document.querySelector('.tab[data-view="mech"]').click();
  const t1 = (document.querySelector('#doc-title')||{}).textContent;
  NB.api.optPick('lens', {});
  const tabs = document.querySelectorAll('.tab');
  tabs[3].click();
  const t2 = (document.querySelector('#doc-title')||{}).textContent;
  return { t1, t2, manual: NB.api.docTitleIsManual() };
})()`);
check('清掉手动标记后切页签恢复自动同步', auto && /杠杆|平衡/.test(auto.t1) && /凸透镜/.test(auto.t2) && auto.manual === false, JSON.stringify(auto));

/* ⑤ 化学 / 物理电学台：没有“实验模型名”，落到各自的台名，不带别的台的名字 */
const seats = await p.ev(`(() => {
  localStorage.removeItem('nbDocTitleManual.v1');
  NB.api.optPick('disperse', {});
  const tabs = document.querySelectorAll('.tab');
  tabs[0].click();
  const chem = (document.querySelector('#doc-title')||{}).textContent;
  tabs[1].click();
  const phy = (document.querySelector('#doc-title')||{}).textContent;
  return { chem, phy };
})()`);
check('化学台 / 物理电学台顶栏落到各自台名', seats && seats.chem === '化学实验台' && seats.phy === '物理电学实验台', JSON.stringify(seats));

const errs = await p.ev(NB_ERRORS);
check('全程无运行时异常', Array.isArray(errs) && errs.length === 0, JSON.stringify((errs || []).slice(0, 2)));
await p.close();
finish(tag);
