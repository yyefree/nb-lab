/* exp/console.js —— 文件控制台（NB 的"文件控制台"）
   三个分区：精品资源（教材同步实验全集）/ 我的实验（本地保存）/ 回收站（可还原）。
   我的实验与回收站持久化在 localStorage（键 nbConsole.v1）。 */
import { EXPS } from './catalog/index.js';
import { expStart } from './runner.js';
import { C } from '../chem/engine.js';
import { renderChem } from '../chem/view.js';
import { P, TB, renderPhy, solveCircuit, syncTbLayer } from '../phy/core.js';
import { renderPhyInspector } from '../phy/ui.js';
import { docTitleGet, docTitleSet, escHTML, toast } from '../core/util.js';

const CF_KEY = 'nbConsole.v1';
const CONSOLE = { mine: [], trash: [], fav: [], tab: 'res', subject: 'all', grade: 'all', q: '' };

function load() {
  try {
    const raw = localStorage.getItem(CF_KEY);
    if (!raw) return;
    const o = JSON.parse(raw);
    CONSOLE.mine = Array.isArray(o.mine) ? o.mine : [];
    CONSOLE.trash = Array.isArray(o.trash) ? o.trash : [];
    CONSOLE.fav = Array.isArray(o.fav) ? o.fav : [];
  } catch (e) { /* 隐私模式等：降级为内存态 */ }
}
function save() {
  try { localStorage.setItem(CF_KEY, JSON.stringify({ mine: CONSOLE.mine, trash: CONSOLE.trash, fav: CONSOLE.fav })); } catch (e) {}
}
const cfClone = o => JSON.parse(JSON.stringify(o));
const cfQ = s => document.querySelector(s);
const cfPad = n => String(n).padStart(2, '0');
function cfStamp(ts) {
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${cfPad(d.getHours())}:${cfPad(d.getMinutes())}`;
}
/* 学段：从 tag 推（"九年级/初中" → 初中；"高中/选修" → 高中） */
function cfGrade(tag) {
  if (/高中|选修|必修/.test(tag)) return '高中';
  return '初中';
}
function cfPhysList() {
  return EXPS.phy.map((e, i) => ({ i, name: e.name, tag: e.tag, desc: e.desc, steps: (e.steps || []).length }));
}
function cfChemList() {
  return EXPS.chem.map((e, i) => ({ i, name: e.name, tag: e.tag, desc: e.desc, steps: (e.steps || []).length }));
}

/* ---------- 当前实验的快照 / 还原 ---------- */
function snapshot() {
  const view = cfExpView();
  if (view === 'phy') {
    return {
      kind: 'phy', mode: P.mode,
      parts: cfClone(P.parts), wires: cfClone(P.wires), next: P.next, groups: cfClone(P.groups), gid: P.gid,
      tb: cfClone(TB.tables), tbn: TB.next
    };
  }
  const items = C.items.map(v => {
    const o = {};
    for (const k in v) if (!['temp', 'heating', 'boiling', 'fired', 'gas', 'gasType', 'o2'].includes(k)) {
      try { o[k] = cfClone(v[k]); } catch (e) { o[k] = v[k]; }
    }
    return o;
  });
  return { kind: 'chem', items, next: C.next };
}
function cfExpView() {
  const tab = document.querySelector('.tab[data-view="phy"]');
  return tab && tab.classList.contains('active') ? 'phy' : 'chem';
}
function applySnapshot(s) {
  if (!s) return;
  if (s.kind === 'phy') {
    document.querySelector('.tab[data-view="phy"]').click();
    P.parts = cfClone(s.parts || []);
    P.wires = cfClone(s.wires || []);
    P.groups = cfClone(s.groups || []); P.gid = s.gid || 1;
    P.next = s.next || 1;
    P.sel = null; P.selWire = null; P.pending = null;
    TB.tables = cfClone(s.tb || []); TB.next = s.tbn || 1; TB.sel = null;
    if (s.mode) P.mode = s.mode;
    P.res = solveCircuit();
    renderPhy(); renderPhyInspector(); syncTbLayer();
  } else {
    document.querySelector('.tab[data-view="chem"]').click();
    C.items = cfClone(s.items || []).map(v => ({
      ...v, vol: v.vol || 0, solutes: v.solutes || {}, solids: v.solids || {},
      precip: v.precip || {}, order: v.order || [], fired: {},
      temp: 22, heating: false, boiling: false
    }));
    C.next = s.next || 1; C.sel = null; C.pick = null; C.pour = null;
    renderChem();
  }
}

/* ---------- 渲染 ---------- */
function cardRes(subject, e) {
  const fav = CONSOLE.fav.includes(subject + ':' + e.i);
  return `<div class="cf-card" data-res="${subject}:${e.i}">
    <div class="cf-thumb"><span class="cf-badge">${subject === 'phy' ? '物理' : '化学'}</span>
      <span class="cf-g">${cfGrade(e.tag)}</span>
      <div class="cf-glyph">${subject === 'phy' ? '⚡' : '🧪'}</div>
    </div>
    <div class="cf-body">
      <h4>${e.name}</h4>
      <p>${e.tag}</p>
      <div class="cf-meta"><span>${e.steps} 步</span><span class="cf-fav ${fav ? 'on' : ''}" data-fav="${subject}:${e.i}" title="收藏">★</span></div>
    </div>
    <div class="cf-acts"><button data-open="${subject}:${e.i}">打开</button></div>
  </div>`;
}
function cardMine(m) {
  return `<div class="cf-card" data-mine="${m.id}">
    <div class="cf-thumb"><span class="cf-badge">${m.data.kind === 'phy' ? '物理' : '化学'}</span>
      <div class="cf-glyph">${m.data.kind === 'phy' ? '⚡' : '🧪'}</div>
    </div>
    <div class="cf-body">
      <h4>${escHTML(m.name)}</h4>
      <p>${cfStamp(m.ts)}</p>
      <div class="cf-meta"><span>${m.data.kind === 'phy' ? (m.data.parts || []).length + ' 个元件' : (m.data.items || []).length + ' 个器材'}</span></div>
    </div>
    <div class="cf-acts">
      <button data-mopen="${m.id}">打开</button>
      <button data-mren="${m.id}" class="ghost">重命名</button>
      <button data-mdel="${m.id}" class="danger">删除</button>
    </div>
  </div>`;
}
function cardTrash(m) {
  return `<div class="cf-card trash" data-trash="${m.id}">
    <div class="cf-thumb"><span class="cf-badge">已删除</span>
      <div class="cf-glyph">${m.data.kind === 'phy' ? '⚡' : '🧪'}</div>
    </div>
    <div class="cf-body"><h4>${escHTML(m.name)}</h4><p>${cfStamp(m.ts)}</p></div>
    <div class="cf-acts">
      <button data-trestore="${m.id}">还原</button>
      <button data-tdel="${m.id}" class="danger">彻底删除</button>
    </div>
  </div>`;
}

function cfRender() {
  const body = cfQ('#cf-body');
  if (!body) return;
  document.querySelectorAll('#cf-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === CONSOLE.tab));
  document.querySelectorAll('#cf-subj button').forEach(b => b.classList.toggle('on', b.dataset.subj === CONSOLE.subject));
  document.querySelectorAll('#cf-grade button').forEach(b => b.classList.toggle('on', b.dataset.grade === CONSOLE.grade));
  const q = CONSOLE.q.trim().toLowerCase();
  const hit = e => !q || (e.name + e.tag + (e.desc || '')).toLowerCase().includes(q);

  if (CONSOLE.tab === 'res') {
    let list = [];
    if (CONSOLE.subject !== 'chem') list = list.concat(cfPhysList().map(e => ['phy', e]));
    if (CONSOLE.subject !== 'phy') list = list.concat(cfChemList().map(e => ['chem', e]));
    list = list.filter(([, e]) => (CONSOLE.grade === 'all' || cfGrade(e.tag) === CONSOLE.grade) && hit(e));
    const nP = list.filter(([s]) => s === 'phy').length, nC = list.length - nP;
    body.innerHTML = `<div class="cf-count">共 ${list.length} 个精品资源（物理 ${nP} · 化学 ${nC}）</div>
      <div class="cf-grid">${list.map(([s, e]) => cardRes(s, e)).join('') || '<div class="cf-empty">没有匹配的资源，换个关键词或学段试试</div>'}</div>`;
  } else if (CONSOLE.tab === 'mine') {
    body.innerHTML = `<div class="cf-count">我的实验 ${CONSOLE.mine.length} 个 · 存在本机浏览器里（清缓存会丢）</div>
      <div class="cf-grid">${CONSOLE.mine.map(cardMine).join('') || '<div class="cf-empty">还没有保存的实验。做好一个装置后点右上角「保存当前实验」。</div>'}</div>`;
  } else {
    body.innerHTML = `<div class="cf-count">回收站 ${CONSOLE.trash.length} 个${CONSOLE.trash.length ? ' · <button class="cf-link" id="cf-empty-trash">清空回收站</button>' : ''}</div>
      <div class="cf-grid">${CONSOLE.trash.map(cardTrash).join('') || '<div class="cf-empty">回收站是空的</div>'}</div>`;
    const eb = cfQ('#cf-empty-trash');
    if (eb) eb.onclick = () => { CONSOLE.trash = []; save(); cfRender(); toast('回收站已清空'); };
  }
  cfBindCards();
}

function cfBindCards() {
  /* 只在文件控制台自己的卡片里找 [data-open]，否则会劫持顶栏「试卷」等按钮
     （顶栏用的是 data-open="quiz" 没有下标，交给 main.js 的监听器处理） */
  document.querySelectorAll('#cf-body [data-open]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const [s, i] = String(b.dataset.open || '').split(':');
    const n = Number(i);
    if (!EXPS[s] || !Number.isFinite(n) || n < 0 || n >= EXPS[s].length) return;
    expStart(s, n);
    closeConsole();
    toast('已打开精品资源：' + EXPS[s][n].name);
  });
  document.querySelectorAll('#cf-body [data-fav]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const k = b.dataset.fav, at = CONSOLE.fav.indexOf(k);
    if (at >= 0) CONSOLE.fav.splice(at, 1); else CONSOLE.fav.push(k);
    save(); cfRender();
  });
  document.querySelectorAll('[data-mine]').forEach(el => {
    const id = +el.dataset.mine, m = CONSOLE.mine.find(x => x.id === id);
    if (!m) return;
    el.querySelector('[data-mopen]').onclick = e => {
      e.stopPropagation();
      applySnapshot(m.data);
      docTitleSet(m.name);
      closeConsole();
      toast('已打开《' + m.name + '》');
    };
    el.querySelector('[data-mren]').onclick = e => {
      e.stopPropagation();
      const n = prompt('重命名实验：', m.name);
      if (n && n.trim()) { m.name = n.trim(); save(); cfRender(); }
    };
    el.querySelector('[data-mdel]').onclick = e => {
      e.stopPropagation();
      CONSOLE.mine = CONSOLE.mine.filter(x => x.id !== id);
      CONSOLE.trash.unshift({ ...m, deletedAt: Date.now() });
      save(); cfRender();
      toast('已移入回收站，可随时还原');
    };
  });
  document.querySelectorAll('#cf-body [data-trestore]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const id = +b.dataset.trestore, m = CONSOLE.trash.find(x => x.id === id);
    if (!m) return;
    CONSOLE.trash = CONSOLE.trash.filter(x => x.id !== id);
    CONSOLE.mine.unshift(m);
    save(); cfRender();
    toast('已还原《' + m.name + '》');
  });
  document.querySelectorAll('#cf-body [data-tdel]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const id = +b.dataset.tdel;
    CONSOLE.trash = CONSOLE.trash.filter(x => x.id !== id);
    save(); cfRender();
  });
}

/* ---------- 打开 / 关闭 ---------- */
function openConsole(tab) {
  if (tab) CONSOLE.tab = tab;
  const mask = cfQ('#cf-mask');
  mask.classList.add('on');
  /* v5.116：控制台里也能改实验名（手机上顶栏那只名字是隐藏的） */
  const nip = cfQ('#cf-name-inp');
  if (nip) nip.value = docTitleGet() || '';
  cfRender();
}
function closeConsole() {
  cfQ('#cf-mask').classList.remove('on');
}

function initConsole() {
  load();
  const btn = cfQ('#open-console');
  if (btn) btn.addEventListener('click', () => openConsole('res'));
  const mask = cfQ('#cf-mask');
  mask.addEventListener('click', e => { if (e.target === mask) closeConsole(); });
  cfQ('#cf-close').addEventListener('click', closeConsole);
  document.querySelectorAll('#cf-tabs button').forEach(b => b.onclick = () => { CONSOLE.tab = b.dataset.tab; cfRender(); });
  document.querySelectorAll('#cf-subj button').forEach(b => b.onclick = () => { CONSOLE.subject = b.dataset.subj; cfRender(); });
  document.querySelectorAll('#cf-grade button').forEach(b => b.onclick = () => { CONSOLE.grade = b.dataset.grade; cfRender(); });
  cfQ('#cf-search').addEventListener('input', e => { CONSOLE.q = e.target.value; cfRender(); });
  /* v5.116：控制台内改名（手机 / 平板唯一入口），改完按「手工名」记住，不再被自动同步覆盖 */
  const nameInp = cfQ('#cf-name-inp'), nameSave = cfQ('#cf-name-save');
  if (nameInp && nameSave) {
    const commit = () => {
      const v = String(nameInp.value || '').trim();
      if (!v) { toast('实验名不能为空'); nameInp.focus(); return; }
      const t = docTitleSet(v, true);
      nameInp.value = t;
      toast('实验名已改为「' + t + '」');
    };
    nameSave.addEventListener('click', commit);
    nameInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
  }
  cfQ('#cf-save').addEventListener('click', () => {
    const name = (cfQ('#doc-title').textContent || '未命名实验').trim() || '未命名实验';
    const snap = snapshot();
    CONSOLE.mine.unshift({ id: Date.now(), name, ts: Date.now(), data: snap });
    save(); CONSOLE.tab = 'mine'; cfRender();
    toast('已保存到「我的实验」：' + name);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && cfQ('#cf-mask').classList.contains('on')) closeConsole();
  });
}

export { closeConsole, initConsole, openConsole, snapshot, applySnapshot, CONSOLE };
