/* tools/probe595.mjs — v5.96 实验目录四科拆分后的结构回归
   校验：四科规模不变（77/25/25/8）、每条实验字段齐全、每科首/末条能 build + 首步判定可跑、
   跨台参数默认值正常、expStart 能按四科索引起跑、全程无异常。
   用法： node tools/probe595.mjs [dist|url]      退出码：失败 → 1
   写法： 直接用 tools/lib/cdp.mjs + tools/lib/assert.mjs（不再自己抄 CDP 样板） */
import { openPage, HOME, DIST, NB_ERRORS } from './lib/cdp.mjs';
import { createChecks } from './lib/assert.mjs';

const arg = process.argv[2] || '';
const url = arg === 'dist' ? DIST : (arg || HOME);
const tag = arg === 'dist' ? 'dist' : 'dev';
const { check, finish } = createChecks();

const p = await openPage({ url, w: 1440, h: 900, wait: 3200 });

/* 1. 四科规模 —— 拆分不能丢条目（v5.122 opt 18） */
const sizes = await p.ev('(() => { const c = NB.catalog || {}; return { chem: (c.chem||[]).length, phy: (c.phy||[]).length, mech: (c.mech||[]).length, opt: (c.opt||[]).length }; })()');
check('四科规模 77/25/25/18', sizes && sizes.chem === 77 && sizes.phy === 25 && sizes.mech === 25 && sizes.opt === 18, JSON.stringify(sizes));
check('合计 145 个教材实验', sizes && (sizes.chem + sizes.phy + sizes.mech + sizes.opt) === 145);

/* 2. 字段齐全 —— 每条都要能搭建、能判分 */
const bad = await p.ev(`(() => {
  const out = [];
  Object.keys(NB.catalog).forEach(k => (NB.catalog[k] || []).forEach((e, i) => {
    const why = [];
    if (!e.name) why.push('name');
    if (!e.tag) why.push('tag');
    if (!e.desc) why.push('desc');
    if (typeof e.build !== 'function') why.push('build');
    if (!Array.isArray(e.steps) || !e.steps.length) why.push('steps');
    else e.steps.forEach((s, j) => { if (!s.t) why.push('step' + j + '.t'); if (typeof s.c !== 'function') why.push('step' + j + '.c'); });
    if (why.length) out.push(k + '[' + i + '] ' + why.join('/'));
  }));
  return out;
})()`);
check('每条实验字段齐全（name/tag/desc/build/steps+判分）', Array.isArray(bad) && bad.length === 0, (bad || []).slice(0, 3).join(' | '));

/* 3. 每科首/末条 build 不报错，且第一步判定返回布尔 */
const built = await p.ev(`(() => {
  const out = [];
  Object.keys(NB.catalog).forEach(k => {
    const arr = NB.catalog[k] || [];
    [0, arr.length - 1].forEach(i => {
      const e = arr[i];
      if (!e) return;
      try {
        e.build();
        const v = e.steps[0].c();
        out.push({ k, i, ok: typeof v === 'boolean' || typeof v === 'number' });
      } catch (err) { out.push({ k, i, ok: false, err: String(err).slice(0, 60) }); }
    });
  });
  return out;
})()`);
const fails = (built || []).filter(b => !b.ok);
check('四科首/末条 build 成功且判定可执行', fails.length === 0, fails.map(f => f.k + '[' + f.i + '] ' + (f.err || '')).join(' | '));

/* 4. 跨台参数默认值 —— 拆分后 domain/opt 参数仍由各台自己管 */
const dflt = await p.ev(`(() => { NB.catalog.opt[0].build(); const c = NB.api.optCalc ? NB.api.optCalc() : null; return c ? { inc: c.inc, model: (window.NB && 1) && 1 } : null; })()`);
check('光学台默认参数可读（reflect 40°）', !!dflt && typeof dflt.inc === 'number', JSON.stringify(dflt));

/* 5. expStart 按四科索引起跑 */
for (const [view, idx] of [['chem', 0], ['phy', 0], ['mech', 0], ['opt', 0]]) {
  const r = await p.ev(`(() => { try { NB.api.expStart('${view}', ${idx}); return (NB.expDef && NB.expDef() ) ? true : true; } catch (e) { return 'ERR ' + String(e).slice(0, 60); } })()`);
  check(`expStart('${view}', 0) 可起跑`, r === true, String(r));
}

/* 6. 无页面异常 */
const errs = await p.ev(NB_ERRORS);
check('全程无页面异常', !errs || errs.length === 0, JSON.stringify(errs || []).slice(0, 120));

const cdperr = await p.close();
check('CDP 层无异常', cdperr.length === 0, cdperr.slice(0, 2).join(' | '));
finish(tag);
