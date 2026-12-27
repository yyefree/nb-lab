/* exp/catalog/shared.js — 实验运行状态与判定小工具（v5.95 从 exp/catalog.js 拆出）
   四科条目共用这一份：EXP 是「当前正在跑哪个实验、第几步、得几分」的唯一状态；
   anyV(fn)       画布上任意一件器材满足条件（C.items 是化学台面的器材数组）
   everHad(v,id)  该器材「曾经」加过某药品（看 order 历史 + 当前成分）
   ordOf(v,id)    药品在该器材里的加入顺序，用于「先加 A 后加 B」这类判断
   rmOf()         伏安法当前读数（R测 = U/I），器材没接好时返回 null
   界面与打包都从这里取，别再各自存一份。 */
import { C, has } from '../../chem/engine.js';
import { P } from '../../phy/core.js';

const EXP = { def: null, step: 0, score: 0, view: 'chem', timer: null, drawerView: 'chem', warned: {} };
const anyV = fn => C.items.some(v => fn(v));
const everHad = (v, id) => ((v.order || []).indexOf(id) >= 0) || has(v, id);
/* 伏安法读数：电流表电流 iam、电阻电流 ir、电压表读数 U → R测 = U/I */
function rmOf() {
  const am = P.parts.find(p => p.type === 'ammeter');
  const vm = P.parts.find(p => p.type === 'voltmeter');
  const rx = P.parts.find(p => p.type === 'resistor');
  if (!am || !vm || !rx || !P.res || !P.res.ok) return null;
  const ba = P.res.branch[am.id], bv = P.res.branch[vm.id], br = P.res.branch[rx.id];
  if (!ba || !bv || !br) return null;
  const iam = Math.abs(ba.I), ir = Math.abs(br.I), U = Math.abs(bv.U);
  if (iam < 1e-6) return null;
  return { iam, ir, U, r: U / iam };
}
const ordOf = (v, id) => (v.order || []).indexOf(id);

export { EXP, anyV, everHad, ordOf, rmOf };
