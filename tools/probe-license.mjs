/* tools/probe-license.mjs — 授权码自检（不开浏览器：把 src/license/license.js 放进 vm 沙箱跑真实逻辑）
 * 覆盖：签名正确性 / 套餐功能位 / 篡改 / 过期 / 设备绑定 / 吊销（Node 侧） / 真实签发后浏览器侧解析
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { issue, initKeys, verifyCode, revoke, unrevoke } from './license-core.mjs';

const root = path.resolve(import.meta.dirname, '..');
const srcFile = path.join(root, 'src', 'license', 'license.js');
const raw = fs.readFileSync(srcFile, 'utf8');

const stripped = raw.split(/\r?\n/)
  .filter((l) => !/^\s*import\s/.test(l))
  .filter((l) => !/^\s*export\s*\{/.test(l))
  .map((l) => l.replace(/^export\s+/, ''))
  .join('\n');

const store = new Map();
const sandbox = {
  console,
  Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Error, Uint8Array, Uint32Array, BigInt,
  atob, TextDecoder, TextEncoder,
  navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 12; MuMu) probe-UA' },
  crypto: globalThis.crypto,
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  },
  document: { querySelector: () => null },
  $: () => null,
  toast: (m) => { sandbox.__toast = m; }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(stripped + `
;globalThis.__api = { lcStatus, lcAllow, lcActivate, lcClear, lcDeviceCode, lcParse };
`, sandbox, { filename: 'license.js' });

const api = sandbox.__api;
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  → ' + JSON.stringify(extra) : '')); }
}

initKeys(false);
const dev = api.lcDeviceCode();
console.log('本机（沙箱）设备码：' + dev);

console.log('\n[1] 学生版签发 → 浏览器侧解析');
const c1 = issue({ plan: 'std', days: 365, id: 'PROBE-STD' });
const r1 = api.lcActivate(c1.code);
ok('激活成功', r1.ok === true, r1);
ok('状态为已授权', api.lcStatus().ok === true, api.lcStatus());
ok('rep 解锁', api.lcAllow('rep') === true);
ok('cls 未解锁', api.lcAllow('cls') === false);
ok('剩余天数 ≈ 365', Math.abs(api.lcStatus().daysLeft - 365) <= 1, api.lcStatus().daysLeft);

console.log('\n[2] 教师版 → 班级管理解锁');
const c2 = issue({ plan: 'tea', days: 365, id: 'PROBE-TEA' });
api.lcActivate(c2.code);
ok('cls 解锁', api.lcAllow('cls') === true);
ok('planName = 教师版', api.lcStatus().planName === '教师版', api.lcStatus().planName);

console.log('\n[3] 篡改：改内容段一个字符');
const bad = c2.code.split('.');
const tampered = bad[0] + '.' + bad[1].slice(0, -2) + (bad[1].slice(-2) === 'AA' ? 'BB' : 'AA') + '.' + bad[2];
const rt = api.lcActivate(tampered);
ok('篡改被拒', rt.ok === false && /签名/.test(rt.error), rt);

console.log('\n[4] 过期码');
const c3 = issue({ plan: 'tea', days: 1, id: 'PROBE-EXP', exp: '2020-01-01' });
const r3 = api.lcActivate(c3.code);
ok('过期被拒', r3.ok === false && /过期/.test(r3.error), r3);

console.log('\n[5] 设备绑定');
const c4 = issue({ plan: 'std', days: 30, id: 'PROBE-DEV', dev: dev });
ok('绑定本机 → 通过', api.lcActivate(c4.code).ok === true);
const c5 = issue({ plan: 'std', days: 30, id: 'PROBE-DEV2', dev: 'DEADBEEF' });
const r5 = api.lcActivate(c5.code);
ok('绑定他机 → 拒绝', r5.ok === false && /设备/.test(r5.error), r5);

console.log('\n[6] 吊销（Node 侧校验 + 浏览器内建黑名单机制）');
const c6 = issue({ plan: 'tea', days: 365, id: 'PROBE-REVOKE' });
ok('吊销前可通过', verifyCode(c6.code).ok === true);
revoke('PROBE-REVOKE');
ok('吊销后拒绝', verifyCode(c6.code).ok === false, verifyCode(c6.code));
unrevoke('PROBE-REVOKE');

console.log('\n[7] 清除授权回到免费版');
api.lcActivate(c1.code);
api.lcClear();
ok('清除后免费版', api.lcStatus().ok === false && api.lcStatus().planName === '免费版');

console.log('\n[8] 空码 / 乱码');
ok('空码提示', api.lcParse('').error === '请先粘贴授权码');
ok('乱码被拒', api.lcParse('hello.world.abc').ok === false);

console.log(`\n结果：${pass} 通过，${fail} 失败`);
process.exit(fail ? 1 : 0);
