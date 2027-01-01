/* exp/catalog/index.js — 教材同步实验目录（四科合并）
   v5.95 起目录按学科分文件：
     chem.js  化学 77 个 · phy.js 物理电学 25 个 · mech.js 力学 25 个 · opt.js 光与热 18 个
     shared.js 运行状态 EXP + 判定小工具
   本文件只做「拼装 + 对外导出」，外部仍然只认 { EXP, EXPS }。 */
import { EXP } from './shared.js';
import { CHEM_EXPS } from './chem.js';
import { PHY_EXPS } from './phy.js';
import { MECH_EXPS } from './mech.js';
import { OPT_EXPS } from './opt.js';

const EXPS = {
  chem: CHEM_EXPS,
  phy: PHY_EXPS,
  mech: MECH_EXPS,
  opt: OPT_EXPS,
};

export { EXP, EXPS };
