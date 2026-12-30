/* tools/license.mjs — 授权码命令行（发码 / 验码 / 列表 / 吊销 / 公钥导出）
 *
 * 用法：
 *   node tools/license.mjs init [--force]                    生成密钥对（私钥落 keys/，公钥打印）
 *   node tools/license.mjs pub                              打印前端需要内嵌的公钥
 *   node tools/license.mjs issue --plan=tea --days=365 --order=张三-初三2班 --dev=* [--feats=rep,cls] [--who=微信昵称]
 *   node tools/license.mjs verify <授权码>
 *   node tools/license.mjs list
 *   node tools/license.mjs revoke <授权号>    /  unrevoke <授权号>
 */
import { initKeys, pubKey, issue, verifyCode, listIssued, revoke, unrevoke, revokedList, PLAN_NAMES } from './license-core.mjs';

const argv = process.argv.slice(2);
const cmd = argv[0] || 'help';
const opt = {};
for (const a of argv.slice(1)) {
  const m = a.match(/^--([\w-]+)(?:=(.*))?$/);
  if (m) opt[m[1]] = m[2] === undefined ? true : m[2];
}
const rest = argv.slice(1).filter((a) => !a.startsWith('--'));

function help() {
  console.log(`物化实验室 · 授权码工具
  init [--force]        生成 RSA-2048 密钥对（私钥只在 keys/ 下，不入库）
  pub                   打印要内嵌到网页的公钥
  issue --plan=std|tea|sch|trial --days=365 --order=备注 [--dev=设备码|*] [--feats=rep,cls] [--who=谁]
  verify <码>           校验一把码（含有效期、吊销）
  list                  列出已签发的码
  revoke <授权号>       吊销（下次发版内置到黑名单）
  unrevoke <授权号>     撤销吊销`);
}

if (cmd === 'init') {
  const r = initKeys(!!opt.force);
  console.log(r.created ? '已生成新的密钥对。' : '密钥已存在（加 --force 覆盖，会让旧码全部失效）。');
  console.log('公钥：' + JSON.stringify(pubKey()));
} else if (cmd === 'pub') {
  console.log(JSON.stringify(pubKey()));
} else if (cmd === 'issue') {
  const r = issue({
    plan: opt.plan || 'std',
    days: opt.days || 365,
    id: opt.order || opt.id,
    dev: opt.dev || '*',
    feats: opt.feats ? String(opt.feats).split(',').map((s) => s.trim()).filter(Boolean) : null,
    who: opt.who || '',
    mx: opt.mx
  });
  console.log('授权号：' + r.payload.id);
  console.log('套餐：' + r.planName + '  到期：' + r.payload.exp + '  功能：' + r.payload.fn.join(',') + '  设备：' + r.payload.dev);
  console.log('授权码：');
  console.log(r.code);
} else if (cmd === 'verify') {
  const r = verifyCode(rest[0] || '');
  console.log(JSON.stringify(r, null, 2));
} else if (cmd === 'list') {
  const list = listIssued();
  if (!list.length) console.log('还没有签发过。');
  for (const x of list) {
    console.log(`${x.id}  ${PLAN_NAMES[x.p] || x.p}  到期 ${x.exp}  设备 ${x.dev}  功能 ${(x.fn || []).join(',')}  ${x.who || ''}`);
  }
  const rv = revokedList();
  if (rv.length) console.log('已吊销：' + rv.join(', '));
} else if (cmd === 'revoke') {
  console.log('已吊销：' + revoke(rest[0]).join(', '));
} else if (cmd === 'unrevoke') {
  console.log('剩余吊销：' + unrevoke(rest[0]).join(', '));
} else {
  help();
}
