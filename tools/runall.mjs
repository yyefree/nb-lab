/* tools/runall.mjs — 全套自检一次跑完（v5.95 新增）
   以前按顺序手工敲 16 条命令、串行约 20 分钟；这里并行 3 路跑，失败即停，末尾打汇总表。

   用法：
     node tools/runall.mjs             # 全套，默认 3 路并行
     node tools/runall.mjs --jobs=1    # 串行（排查用）
     node tools/runall.mjs --only=598  # 只跑名字里含 598 的
     node tools/runall.mjs --skip-dist # 不跑 dist 那几项
   前提：本地服务已在跑（node tools/serve.mjs 5199）、Chrome 开着 9222。
   判定：退出码非 0，或输出里出现 FAIL / ✗ / 「失败 1..」/「问题 1.. 条」即视为失败。
*/
import { spawn } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const argOf = k => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const flag = k => argv.includes('--' + k);
const JOBS = Math.max(1, +(argOf('jobs') || 3));
const ONLY = argOf('only');

/* probe613 只认完整 URL（dev/dist 都传网址），不能像 probe594 那样传关键字 'dist' */
const DIST_URL = 'http://127.0.0.1:5199/dist/%E7%89%A9%E5%8C%96%E5%AE%9E%E9%AA%8C%E5%AE%A4.html';

const SUITE = [
  { key: 'audit613', title: '架构体检（分层/环/重复/未用导出）', cmd: 'tools/audit613.mjs' },
  { key: 'audit610', title: '静态卫生（console/TODO/大文件）', cmd: 'tools/audit610.mjs' },
  { key: 'audit612', title: '静态 4 类 + 运行时 10 项（含监听计数）', cmd: 'tools/audit612.mjs', serial: true },
  { key: 'probe594dev', title: '端口链路/四台视图/撤销（dev）', cmd: 'tools/probe594.mjs' },
  { key: 'probe603', title: '知识闯关 + 实验报告', cmd: 'tools/probe603.mjs' },
  { key: 'probe604', title: '实验库/抽屉/步骤推进', cmd: 'tools/probe604.mjs' },
  { key: 'probe605', title: '化学批次回归', cmd: 'tools/probe605.mjs' },
  { key: 'probe606', title: '物理电学批次回归', cmd: 'tools/probe606.mjs' },
  { key: 'probe607', title: '力学 + 光学批次回归', cmd: 'tools/probe607.mjs' },
  { key: 'probe608', title: '资料面板八页 + 手机/平板布局', cmd: 'tools/probe608.mjs', serial: true },
  { key: 'probe609', title: '班级/试卷/成绩 + 平板尺寸', cmd: 'tools/probe609.mjs', serial: true },
  { key: 'audit598', title: '135 步教材实验全流程', cmd: 'tools/audit598.mjs' },
  { key: 'audit602', title: '六视口溢出', cmd: 'tools/audit602.mjs', serial: true },
  { key: 'probe107', title: '手机/平板触控细化（52 项）', cmd: 'tools/probe107-ui.mjs', serial: true },
  { key: 'probe108', title: '其它学科/浮层适配（29 项）', cmd: 'tools/probe108-ui.mjs', serial: true },
  { key: 'probe109', title: '库位置 tokens 断言（34 项）', cmd: 'tools/probe109-tokens.mjs', serial: true },
  { key: 'probe110', title: '顶栏两行/提示条不压按钮（62 项）', cmd: 'tools/probe110-header.mjs', serial: true },
  { key: 'probe618', title: '全面审查（结构/排版/交互异常/脏存储）', cmd: 'tools/probe618-review.mjs', serial: true },
  { key: 'probe619dev', title: '边界审查（键盘/极端输入/配额/帧率/缩放/改名，64 项）', cmd: 'tools/probe619-fuzz.mjs', serial: true },
  { key: 'probe621dev', title: '排版审查（字号下限/浮层钉底/横向溢出/顶栏基线，55 项）', cmd: 'tools/probe621-typography.mjs', serial: true },
  { key: 'audit604', title: '五视口布局', cmd: 'tools/audit604.mjs', serial: true },
  { key: 'audit611', title: '168 次点击巡检', cmd: 'tools/audit611.mjs' },
  { key: 'probe595dev', title: '实验目录四科结构（dev）', cmd: 'tools/probe595.mjs' },
  { key: 'probe594dist', title: '端口链路（dist 单文件）', cmd: 'tools/probe594.mjs', args: ['dist'] },
  { key: 'probe595dist', title: '实验目录四科结构（dist）', cmd: 'tools/probe595.mjs', args: ['dist'], opt: 'dist' },
  { key: 'probe597dev', title: '光与热 13 模型 / 17 实验（dev）', cmd: 'tools/probe597.mjs' },
  { key: 'probe597dist', title: '光与热 13 模型 / 17 实验（dist）', cmd: 'tools/probe597.mjs', args: ['dist'], opt: 'dist' },
  { key: 'probe613dist', title: '属性面板拖拽/诊断页（dist）', cmd: 'tools/probe613.mjs', args: [DIST_URL], opt: 'dist' },
  { key: 'probe614dev', title: '平板档 1280dp（顶栏不裁切/加热推进/调零）', cmd: 'tools/probe614.mjs', serial: true },
  { key: 'probe614dist', title: '平板档 1280dp（dist）', cmd: 'tools/probe614.mjs', args: ['dist'], opt: 'dist', serial: true },
  { key: 'probe615dev', title: '顶栏实验名同步（dev）', cmd: 'tools/probe615.mjs', serial: true },
  { key: 'probe615dist', title: '顶栏实验名同步（dist）', cmd: 'tools/probe615.mjs', args: ['dist'], opt: 'dist', serial: true },
  { key: 'probe616dev', title: '返回键层级退出 + 光热报告数据（dev）', cmd: 'tools/probe616.mjs', serial: true },
  { key: 'probe616dist', title: '返回键层级退出 + 光热报告数据（dist）', cmd: 'tools/probe616.mjs', args: ['dist'], opt: 'dist', serial: true },
  { key: 'probe617dev', title: '报告跨台锚定（dev）', cmd: 'tools/probe617.mjs', serial: true },
  { key: 'probe617dist', title: '报告跨台锚定（dist）', cmd: 'tools/probe617.mjs', args: ['dist'], opt: 'dist', serial: true },
  { key: 'probe622dev', title: '热学补齐专项（比热容/热学题库/闯关，41 项）', cmd: 'tools/probe622-heat.mjs', serial: true },
  /* 纯静态、不碰浏览器：鸿蒙外壳工程的配置与引用自查（不含 ArkTS 编译） */
  { key: 'harmonyLint', title: '鸿蒙 NEXT 外壳静态自查（45 项）', cmd: 'tools/harmony-lint.mjs' },
];

const list = SUITE.filter(s => (!ONLY || s.key.includes(ONLY)) && !(flag('skip-dist') && s.opt === 'dist'));
/* 视口敏感的几项（手机/平板/多视口量尺寸）必须独占窗口：多标签并行时 Chrome 只渲染当前可见标签，
   非活动页的 innerWidth/clientHeight 会失真（probe608 曾因此报「器材库 53px」假失败）。 */
const par = list.filter(s => !s.serial);
const ser = list.filter(s => s.serial);

const BAD = /(^|\n)\s*FAIL|✗|失败 [1-9]|问题 [1-9]\d* 条|RESULT=FAIL|SyntaxError|ENOENT/;

function run(item) {
  return new Promise(resolve => {
    const t0 = Date.now();
    const p = spawn(process.execPath, [item.cmd, ...(item.args || [])], { cwd: ROOT });
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { out += d; });
    p.on('close', code => {
      const lines = out.split(/\r?\n/).filter(l => l.trim());
      const last = lines.slice(-1)[0] || '';
      const ms = Date.now() - t0;
      const ok = code === 0 && !BAD.test(out);
      resolve({ ...item, ok, code, ms, last, out });
    });
  });
}

console.log(`全套自检 ${list.length} 项（并行 ${par.length} + 独占 ${ser.length}），并行 ${JOBS} 路\n`);
const results = [];
let stop = false;
const one = async item => {
  const r = await run(item);
  results.push(r);
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.key.padEnd(12)} ${(r.ms / 1000).toFixed(1).padStart(6)}s  ${r.last.slice(0, 80)}`);
  if (!r.ok) stop = true;
  return r.ok;
};
async function bank() {
  while (par.length && !stop) await one(par.shift());
}
await Promise.all(Array.from({ length: JOBS }, bank));
if (ser.length && !stop) {
  console.log('\n— 视口敏感项，逐项独占跑 —');
  for (const item of ser) { if (!(await one(item))) break; }
}

const bad = results.filter(r => !r.ok);
console.log('\n=== 汇总 ===');
console.log('项'.padEnd(14) + '结果   耗时');
results.forEach(r => console.log(r.key.padEnd(14) + (r.ok ? 'PASS' : 'FAIL').padEnd(7) + (r.ms / 1000).toFixed(1) + ' s'));
const total = results.reduce((a, r) => a + r.ms, 0) / 1000;
console.log(`\n共跑 ${results.length} 项，失败 ${bad.length} 项，墙钟约 ${(total / Math.min(JOBS, results.length)).toFixed(0)} 秒（串行合计 ${total.toFixed(0)} 秒）`);
if (bad.length) { console.log('\n--- 失败输出 ---'); bad.forEach(r => console.log(`### ${r.key}\n${r.out.split(/\r?\n/).filter(l => BAD.test(l)).slice(0, 6).join('\n')}`)); }
process.exit(bad.length ? 1 : 0);
