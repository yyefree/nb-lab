/* tools/lib/assert.mjs — 自检脚本共用的判定与汇总（v5.95 抽出）
   统一 PASS/FAIL 打印、计数与退出码，避免每个 probe 自己写 ok/bad 两个数组。 */

export function createChecks({ quiet = false } = {}) {
  const pass = [];
  const fail = [];
  const check = (name, cond, detail = '') => {
    const ok = !!cond;
    (ok ? pass : fail).push(name + (detail !== '' && detail !== undefined ? ' · ' + detail : ''));
    if (!quiet) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== '' && detail !== undefined ? ' · ' + detail : ''}`);
    return ok;
  };
  const skip = name => { if (!quiet) console.log(`SKIP  ${name}`); };
  /* 收尾：打印失败项与合计，返回是否全过 */
  const report = (tag = '') => {
    if (fail.length) { console.log('--- 失败项 ---'); fail.forEach(f => console.log('  ✗ ' + f)); }
    const total = pass.length + fail.length;
    console.log(`[${tag}] 合计 ${total} 项，失败 ${fail.length} 项`);
    return fail.length === 0;
  };
  const finish = (tag = '') => {
    const ok = report(tag);
    process.exit(ok ? 0 : 1);
  };
  return { check, skip, report, finish, pass, fail };
}

/* 把页面异常数组收成一行，探针收尾统一打印 */
export const errLine = errs => (errs && errs.length ? errs.slice(0, 3).join(' | ') : '[]');
