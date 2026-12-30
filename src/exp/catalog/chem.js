/* exp/catalog/chem.js — 化学教材实验目录（v5.120 按条目对半拆成 chem-part1/chem-part2）
   条目内容与判定条件一字未改，这里只做拼接，对外仍是同一个 CHEM_EXPS。 */

import { PART1 } from './chem-part1.js';
import { PART2 } from './chem-part2.js';

export const CHEM_EXPS = [...PART1, ...PART2];