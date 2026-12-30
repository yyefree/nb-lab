/* phy/state.js — 物理台共享状态（器材 / 导线 / 分组 / 记录行）
   抽出目的：core / model / draw / wire 四个模块读写同一份 P，
   把状态单独放一层，四层都只向下依赖它，避免 core↔wire 互相 import。 */
const P = { parts: [], wires: [], next: 1, groups: [], gid: 1, sel: null, selWire: null, selPt: null, selMulti: [], pending: null, drag: null, res: null, mode: 'real', showCurrent: false, hopFlip: null };
const DT = { rows: [] };
const key = (id, t) => id + ':' + t;
export { P, DT, key };
