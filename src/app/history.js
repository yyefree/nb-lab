/* app/history.js — 撤销 / 重做（Ctrl+Z / Ctrl+Y）
   v5.94 从 core/ 移到 app/：它天生要读写化学与物理两套状态（C、P、TB）并触发两边重绘，
   属于「应用编排」而不是「通用工具」，放 core/ 里会让核心层反向依赖各学科层（audit613 一直在报）。
   判定是否变化用轻量签名（结构 + 试剂类别），入栈保存完整快照（含体积、沉淀），
   瞬时量（温度 / 加热中 / 气泡 / 气体）不入栈，避免加热循环把栈刷满。 */
import { C } from '../chem/engine.js';
import { P, TB, renderPhy, solveCircuit, syncTbLayer } from '../phy/core.js';
import { renderChem, renderInspector } from '../chem/view.js';
import { renderPhyInspector } from '../phy/ui.js';
import { toast } from '../core/util.js';

const LIMIT = 80;
const MERGE_MS = 600;
const DROP = ['temp', 'heating', 'boiling', 'gas', 'gasType', 'fired', 'bubbles'];
const H = { undo: [], redo: [], sig: '', cur: null, lock: false };

const keyOf = m => (m ? Object.keys(m).sort().join(',') : '');
/* 元件 props 里会随时间漂移的瞬时量（灯丝温升等）不入签名，否则通电后历史栈被刷屏、撤销失效 */
const PROPS_DROP = ['heatT'];
const propsKey = (o, p) => JSON.stringify(Object.keys(o || {}).filter(k => PROPS_DROP.indexOf(k) < 0).sort().map(k => [k, o[k]]));

/* --- 判重签名 --- */
function sig() {
  return JSON.stringify({
    c: C.items.map(v => [v.id, v.kind, v.x, v.y, v.rot, v.conc, v.host, v.a, v.b, v.turns,
      keyOf(v.solutes), keyOf(v.solids), (v.order || []).join(',')]),
    cn: C.next,
    p: P.parts.map(p => [p.id, p.type, p.x, p.y, p.rot, p.scale, p.mirror, p.gid, propsKey(p.props, p)]),
    g: P.groups.map(g => [g.id, g.name, g.parent || 0]),
    pn: P.next,
    /* 交叉处谁鼓包：键是「小序号>大序号」，值 1 表示改成序号大的那条鼓 */
    hf: P.hopFlip ? Object.keys(P.hopFlip).sort().join(',') : '',
    w: P.wires.map(w => [w.a, w.b, w.ja, w.jb, w.route || 0, w.corner == null ? -1 : w.corner, w.lock ? 1 : 0, w.hopR == null ? -1 : w.hopR, w.hopSide == null ? 1 : (w.hopSide ? 1 : 0), w.hopSideAt ? Object.keys(w.hopSideAt).sort().map(k => k + ":" + w.hopSideAt[k]).join(",") : "", w.corners ? Object.keys(w.corners).sort((p, q) => p - q).map(k => k + ":" + w.corners[k]).join(",") : "", w.pts ? w.pts.map(q => (q.t != null
      ? ['t', q.t, Math.round(q.dx * 10) / 10, Math.round(q.dy * 10) / 10]
      : ['a', Math.round(q.x), Math.round(q.y)])) : 0]),
    /* 画布表格：位置 / 行列 / 列名 / 单元格文字（rev 只是结构版本，单元格内容单列出来才判得出改动） */
    tb: TB.tables.map(t => [t.id, t.x, t.y, t.cols, t.rows, t.head ? 1 : 0, t.rev,
      (t.names || []).join('\u0001'), t.cells.map(r => (r || []).join('\u0001')).join('\u0002')])
  });
}

/* --- 完整快照 --- */
function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
function snap() {
  return {
    c: C.items.map(v => {
      const o = {};
      for (const k in v) if (DROP.indexOf(k) < 0) o[k] = clone(v[k]);
      return o;
    }),
    cn: C.next,
    parts: clone(P.parts),
    wires: clone(P.wires),
    pn: P.next,
    groups: clone(P.groups),
    gid: P.gid,
    tb: clone(TB.tables),
    tbn: TB.next,
    hf: clone(P.hopFlip || null)
  };
}

function apply(s) {
  H.lock = true;
  C.items = clone(s.c).map(v => ({
    ...v,
    vol: v.vol || 0, solutes: v.solutes || {}, solids: v.solids || {},
    precip: v.precip || {}, order: v.order || [], fired: {},
    temp: 22, heating: false, boiling: false
  }));
  C.next = s.cn; C.sel = null; C.pick = null; C.pour = null; C.linkEnd = null; C.linkHose = null;
  P.parts = clone(s.parts); P.wires = clone(s.wires); P.next = s.pn;
  P.groups = clone(s.groups || []); P.gid = s.gid || 1;
  TB.tables = clone(s.tb || []); TB.next = s.tbn || 1; TB.sel = null;
  P.hopFlip = clone(s.hf || null);
  P.sel = null; P.selMulti = []; P.pending = null; P.drag = null; syncTbLayer();
  try { P.res = solveCircuit(); } catch (e) {}
  renderChem(); renderInspector();
  renderPhy(); renderPhyInspector();
  H.sig = sig();
  H.cur = snap();
  H.lock = false;
}

/* 手动/连续操作判定：拖拽、倒液、连线中途视为「连续变化」，入栈要合并；
   其余（点按钮加件、删件、切实验）视为离散操作，立即入栈，保证按完就能撤销 */
function busy() {
  try {
    return !!(P.drag || P.pending || C.pick || C.pour || C.linkEnd || C.linkHose);
  } catch (e) { return false; }
}

/* 把「已发生但还没入栈」的变化补记一步；撤销/重做前先调它，
   否则操作后 250ms 内按 Ctrl+Z 会因为采样还没跑到而完全失效 */
function flush() {
  if (H.lock) return;
  const s = sig();
  if (s === H.sig) return;
  H.undo.push(H.cur);
  if (H.undo.length > LIMIT) H.undo.shift();
  H.redo.length = 0;
  H.cur = snap();
  H.sig = s;
}

export function undo() {
  flush();
  if (!H.undo.length) { toast('没有可撤销的操作'); return; }
  H.redo.push(snap());
  apply(H.undo.pop());
  toast('已撤销');
}
export function redo() {
  flush();
  if (!H.redo.length) { toast('没有可重做的操作'); return; }
  H.undo.push(snap());
  apply(H.redo.pop());
  toast('已重做');
}

let histWatching = false;
export function initHistory() {
  if (histWatching) return;   /* 幂等：只挂一个历史采样循环 */
  histWatching = true;
  H.sig = sig();
  H.cur = snap();
  let last = 0;
  setInterval(() => {
    if (H.lock) return;
    const s = sig();
    if (s === H.sig) return;
    const now = Date.now();
    /* 连续操作（拖拽中）每 600ms 合并一步；离散操作立即入栈 */
    const gate = busy() ? MERGE_MS : -1;
    if (now - last > gate) {
      H.undo.push(H.cur);
      if (H.undo.length > LIMIT) H.undo.shift();
      H.redo.length = 0;
      last = now;
    }
    H.cur = snap();
    H.sig = s;
  }, 250);
  window.addEventListener('keydown', e => {
    const t = e.target;
    if (t && (/^(INPUT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable)) return;
    const meta = e.ctrlKey || e.metaKey;
    if (!meta) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
  });
}
