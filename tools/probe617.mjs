/* tools/probe617.mjs — v5.103 报告跨台锚定（1280×800 视口）
   校验四件事：
     ① 化学台载入教材实验后，化学台自己的报告仍给教材实验（步骤表非空）；
     ② 切到光热台打开报告，不再套用化学实验的步骤/标题（改为该台自己的数据）；
     ③ 光热台报告第四节能看到光与热数据（记录后出现，且无 undefined）；
     ④ 切回化学台，报告仍恢复化学教材实验（进度没丢）。
   用法： node tools/probe617.mjs [dist|url]      退出码：失败 → 1 */
import { openPage, HOME, DIST, NB_ERRORS } from './lib/cdp.mjs';
import { createChecks } from './lib/assert.mjs';

const arg = process.argv[2] || '';
const url = arg === 'dist' ? DIST : (arg || HOME);
const tag = arg === 'dist' ? 'dist' : 'dev';
const { check, finish } = createChecks();

const p = await openPage({ url, w: 1280, h: 800, wait: 3200 });

/* ① 化学台载入教材实验 */
const chem = await p.ev(`(() => {
  NB.api.expStart('chem', 0);
  const d = NB.api.rpData('chem');
  return { hasDef: !!d.def, name: d.name, view: d.view, steps: d.steps.length, tag: d.tag };
})()`);
check('化学台报告锚定教材实验（步骤表非空）', chem && chem.hasDef && chem.steps > 0 && chem.view === 'chem', JSON.stringify(chem));

/* ② 切到光热台：报告不再套化学步骤 */
const opt = await p.ev(`(() => {
  NB.api.optPick('boil', {});
  NB.api.optParam('tt', 1);
  NB.api.optRecord();
  NB.api.rpOpen('opt');
  const d = NB.api.rpData('opt');
  const name = (document.querySelector('#rp-name') || {}).textContent || '';
  const body = (document.querySelector('#rp-body') || {}).textContent || '';
  return { hasDef: !!d.def, view: d.view, steps: d.steps.length, name, bodyHasChemStep: /铁生锈|三支试管/.test(body) };
})()`);
check('光热台报告不串化学实验步骤', opt && opt.view === 'opt' && opt.hasDef === false && opt.steps === 0 && opt.bodyHasChemStep === false && !/化学/.test(opt.name), JSON.stringify({ view: opt && opt.view, steps: opt && opt.steps, name: opt && opt.name }));

/* ③ 光热数据出现在第四节 */
const rows = await p.ev(`(() => {
  const d = NB.api.rpData('opt');
  const body = (document.querySelector('#rp-body') || {}).textContent || '';
  const rs = d.optRows.map(r => (r.ps || '') + ' | ' + (r.rs || ''));
  return { n: d.optRows.length, bad: rs.filter(s => /undefined|NaN/.test(s)), bodyHasBoil: /沸点|沸腾/.test(body) };
})()`);
check('光热台报告第四节含光与热数据、无 undefined', rows && rows.n >= 1 && rows.bad.length === 0 && rows.bodyHasBoil === true, JSON.stringify(rows));
await p.ev(`(() => { NB.api.rpClose(); return true; })()`);

/* ④ 切回化学台：报告仍是化学教材实验 */
const back = await p.ev(`(() => {
  const d = NB.api.rpData('chem');
  NB.api.rpOpen('chem');
  const name = (document.querySelector('#rp-name') || {}).textContent || '';
  const body = (document.querySelector('#rp-body') || {}).textContent || '';
  NB.api.rpClose();
  return { hasDef: !!d.def, view: d.view, steps: d.steps.length, name, bodyHasStep: /三支试管|铁生锈/.test(body) };
})()`);
check('切回化学台报告仍恢复教材实验', back && back.hasDef && back.view === 'chem' && back.steps > 0 && back.bodyHasStep === true, JSON.stringify({ steps: back && back.steps }));

/* ⑤ 无异常 */
const errs = await p.ev(NB_ERRORS);
check('全程无运行时异常', Array.isArray(errs) && errs.length === 0, JSON.stringify((errs || []).slice(0, 2)));
await p.close();
finish(tag);
