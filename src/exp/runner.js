/* exp/runner.js — 实验引导运行器（步骤判定/评分/抽屉） */
import { C } from '../chem/engine.js';
import { refreshPickUI } from '../chem/library.js';
import { logIt, renderLog } from '../chem/view.js';
import { $, CLOCK, docTitleSet, toast } from '../core/util.js';
import { EXP, EXPS } from './catalog.js';
import { DT } from '../phy/core.js';
import { dtRender } from '../phy/ui.js';
import { mechClearRows } from '../mech/core.js';
import { optClearRows } from '../opt/core.js';

/* 当前显示分：步骤得分减去错误操作扣分（每次扣 10 分，最低 0 分） */
function expShown() {
  return Math.max(0, Math.min(100, Math.round((EXP.score || 0) - (EXP.pen || 0))));
}

function goView(v){
  const t = document.querySelector('.tab[data-view="' + v + '"]');
  if (t) t.click();
}
/* 步骤卡在平板上会压住电源/开关/变阻器：平板与矮窗口默认收成一行（只留实验名·步骤·分数），
   点行尾的小箭头展开完整提示；用户手动展开/收起后本次会话按用户的来 */
let stSlim = null;
function stWantSlim() {
  if (stSlim !== null) return stSlim;
  return window.innerWidth < 1400 || window.innerHeight < 700;
}
document.addEventListener('click', (e) => {
  const t = e.target;
  if (!t || !t.closest) return;
  const b = t.closest('.st-tog');
  if (!b) return;
  const box = b.closest('.steps');
  stSlim = !(box && box.classList.contains('slim'));
  renderSteps();
});

function renderSteps(){
  const ids = { chem: '#chem-steps', phy: '#phy-steps', mech: '#mech-steps', opt: '#opt-steps' };
  const box = $(ids[EXP.view] || '#chem-steps');
  if (!box) return;
  ['#chem-steps', '#phy-steps', '#mech-steps', '#opt-steps'].forEach(id => {
    if (id === ids[EXP.view]) return;
    const other = $(id);
    if (other) { other.classList.remove('on'); other.innerHTML = ''; }
  });
  if (!EXP.def) { box.classList.remove('on'); box.innerHTML = ''; return; }
  const d = EXP.def, n = d.steps.length, cur = d.steps[EXP.step];
  box.classList.add('on');
  box.innerHTML =
    '<div class="st-top"><b>' + d.name + '</b><span>&nbsp;·&nbsp;步骤 ' +
      (cur ? (EXP.step + 1) : n) + '/' + n + '</span><span class="sc">' + expShown() + ' 分</span>' +
      '<button class="st-tog" type="button" aria-label="展开或收起实验提示">' +
      (stWantSlim() ? '▾' : '▴') + '</button></div>' +
    '<div class="st-txt">' + (cur ? cur.t : '<span class="ok">✓ 实验完成，全部操作正确</span>') + '</div>' +
    '<div class="st-dots">' + d.steps.map((s, i) =>
      '<i class="' + (i < EXP.step ? 'done' : (i === EXP.step ? 'cur' : '')) + '"></i>').join('') + '</div>';
  box.classList.toggle('slim', stWantSlim());
}
function expCheckWarn(){
  if (!EXP.def || !EXP.def.warns) return;
  const ws = EXP.def.warns;
  for (let i = 0; i < ws.length; i++) {
    if (EXP.warned[i]) continue;
    let hit = false;
    try { hit = !!ws[i].w(); } catch (e) { hit = false; }
    if (!hit) continue;
    EXP.warned[i] = true;
    EXP.pen = (EXP.pen || 0) + 10;
    logIt('hot', '⚠ 操作提示：' + ws[i].m);
    toast('⚠ ' + ws[i].m);
    renderSteps();
  }
}
function expTick(){
  if (!EXP.def) return;
  expCheckWarn();
  const st = EXP.def.steps[EXP.step];
  if (!st) { clearInterval(EXP.timer); return; }
  let ok = false;
  try { ok = !!st.c(); } catch (e) { ok = false; }
  if (!ok) return;
  /* 每步拿满分的 1/n，浮点累加；扣分单独记在 EXP.pen，完成时不会被"补满 100"抹掉 */
  EXP.score = Math.min(100, (EXP.score || 0) + 100 / EXP.def.steps.length);
  EXP.step++;
  renderSteps();
  if (EXP.step >= EXP.def.steps.length) {
    EXP.score = 100;
    clearInterval(EXP.timer);
    renderSteps();
    const got = expShown();
    logIt('ok', '<b>' + EXP.def.name + '</b> 实验步骤全部完成，得分 <b>' + got + '</b> 分', '');
    toast('实验完成！得分 ' + got + ' 分' + (got >= 100 ? ' ★' : (got > 0 ? '' : '（错误操作扣分已结清）')));
    /* 完成回调：知识闯关据此打勾（v5.83） */
    try { if (typeof EXP.onDone === 'function') EXP.onDone(EXP.def); } catch (e) { console.error(e); }
  } else {
    toast('步骤完成：' + String(st.t).replace(/<[^>]+>/g, ''));
  }
}
function expStart(view, i){
  /* 参数防御：视图名或下标不合法时直接忽略，不让 undefined 抛异常打断点击流程 */
  const list = EXPS[view];
  const idx = Number(i);
  if (!list || !Number.isFinite(idx) || idx < 0 || idx >= list.length) return false;
  const d = list[idx];
  if (!d) return false;
  if (view === 'chem') {
    C.items = []; C.log = []; C.series = []; C.sel = null; C.pick = null; C.pour = null; C.t0 = Date.now();
    renderLog(); refreshPickUI();
  } else if (view === 'phy') {
    DT.rows = []; try { dtRender(); } catch (e) {}
  } else if (view === 'mech') {
    try { mechClearRows(); } catch (e) {}
  } else if (view === 'opt') {
    try { optClearRows(); } catch (e) {}
  }
  EXP.def = d; EXP.view = view; EXP.step = 0; EXP.score = 0; EXP.pen = 0; EXP.warned = {};
  goView(view);
  try { docTitleSet(d.name); } catch (e) { }
  try { d.build(); } catch (e) { console.error(e); toast('这个实验的器材自动搭建失败，可手动拖入器材继续'); }
  renderSteps();
  clearInterval(EXP.timer);
  EXP.timer = setInterval(() => { if (CLOCK.paused) return; expTick(); }, 700);
  closeDrawer();
  logIt('ok', '载入教材实验：<b>' + d.name + '</b>', '');
  toast('已载入《' + d.name + '》，按提示操作即可');
  return true;
}

/* 实验库抽屉 */
function openDrawer(view){
  EXP.drawerView = view;
  $('#drawer-title').textContent = view === 'chem' ? '实验库 · 初中化学教材同步'
    : view === 'mech' ? '实验库 · 初中物理力学'
    : view === 'opt' ? '实验库 · 初中物理光学' : '实验库 · 初中物理电学';
  const list = EXPS[view] || [], groups = [];
  list.forEach((e, i) => {
    let g = groups.find(x => x.tag === e.tag);
    if (!g) { g = { tag: e.tag, items: [] }; groups.push(g); }
    g.items.push(i);
  });
  $('#drawer-body').innerHTML = groups.map(g =>
    '<div class="exp-group">' + g.tag + '</div>' +
    g.items.map(i => {
      const e = list[i];
      return '<div class="exp-item" data-i="' + i + '"><h4>' + e.name + '</h4><p>' + e.desc + '</p>' +
        '<div class="meta"><span class="tag">' + e.steps.length + ' 个步骤</span>' +
        '<span class="tag g">一键搭建</span></div></div>';
    }).join('')).join('');
  $('#drawer').classList.add('on');
  $('#drawer-mask').classList.add('on');
  Array.prototype.forEach.call($('#drawer-body').querySelectorAll('.exp-item'), el => {
    el.addEventListener('click', () => expStart(EXP.drawerView, +el.dataset.i));
  });
}
function closeDrawer(){
  $('#drawer').classList.remove('on');
  $('#drawer-mask').classList.remove('on');
}


export { closeDrawer, expCheckWarn, expStart, expTick, goView, openDrawer, renderSteps };
