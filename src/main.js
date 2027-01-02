/* main.js — 应用入口：绑定视图切换/快捷键，装配两个实验室并启动加热节拍 */
import { $, $$, CLOCK, docTitleAuto, docTitleGet, docTitleIsManual, docTitleSet, toast } from './core/util.js';
import { C, DROP_V, addItem, addReagent, balanceReading, benchMass, buretteDrop, buretteFill, buretteRead, doFilter, drawLower, drip, dropAll, flaskConc, flaskEye, flaskFill, flaskShake, igniteAir, layerSummary, liquidStyle, omegaOf, satInfo, phOf, phPaper, pipDeliver, pipFill, pourUpper, settleLayers, shakeExtract, stir, suck } from './chem/engine.js';
import { refreshPickUI, renderChemLib } from './chem/library.js';
import { cylRead, lampPlace, logIt, renderChem, renderInspector, renderLog, setStatus } from './chem/view.js';
/* 属性卡交互绑定：副作用注册，须在 view.js 之后加载 */
import './chem/inspbind.js';
import { bindChemStage, buildChemUI, pourInto } from './chem/interact.js';
import { startHeatLoop } from './chem/heat.js';
import { DT, P, TB, partSize, MEAS, key, wireAB, groupOf, groupParts, groupAllParts, groupChildren, groupParentOf, groupDesc, groupDepth, groupLevel, groupPath, groupNew, groupJoin, groupDisband, groupLeave, groupRotate, groupMirror, groupScale, groupRename, groupMerge, groupNest, groupUnnest, groupFromParts, partsInBox, wireInsertPoint, wireMovePoint, wireSnapPoint, wireDelPoint, wireClearPoints, wireAutoRoute, wireAutoRouteAll, wireBranchAt, wireDrop, wireEndPos, isJKey, jMake, jParse, wireCurrentOf, wireLenOf, wireAnchors, wireLock, wireCornerAt, wireSetCornerAt, wireHopList, wireHopKey, wireHopSpotKey, wireHopOwner, wireHopToggle, wireHopPairs, wireCrossList, wireHopR, wireHopSide, wirePathRich, wirePathHops, wirePathMix, wireSameNet, wireSegX, selList, selBox, selRotate, selMirror, selDelete, addTable, measClear, measPush, measSetMode, measSnap, measValue, ohmMeasure, renderPhy, setPhyView, setPhyZoom, solveCircuit, syncTbLayer } from './phy/core.js';
import { addPart, bindPhyStage, buildPhyUI, dtExport, dtRecord, dtRender, duplicateAll, duplicateGroup, duplicatePart, fitCurve, fitEMF, fitR, paintCtlPanel, preset, renderPhyInspector, setStatus2 } from './phy/ui.js';
import { CTL, CTL_TOOLS, ctlSetTool, ctlToggle, ctlIsPinned, ctlClearAll, ctlUndoPath, ctlStep, ctlSummary } from './phy/ctl.js';
import { EN, energyOf, energyReset } from './phy/energy.js';
import { closeDrawer, expStart, expTick, openDrawer } from './exp/runner.js';
import { EXP, EXPS } from './exp/catalog/index.js';
import { CONSOLE, applySnapshot, closeConsole, initConsole, openConsole, snapshot } from './exp/console.js';
import { QB, QZ, QZ_TYPE, QZ_LV, qzAnsText, qzAnswer, qzPool, qzCount, qzChapters, qzScoreRate, qzOk, qzGenerate, qzGrade, qzSubmit, qzSavePaper, qzLoadPaper, qzDelPaper, clsAdd, clsAddStudents, clsAssign, clsRecord, clsStats, clsCSV, clsXLS, clsDist, qzReset } from './exp/quiz.js';
import { bindQuiz, qzOpen, qzClose, qzRender } from './exp/quizui.js';
import { QUESTS, QS, initQuest, qsCleared, qsClose, qsDraw, qsOnDone, qsOpen, qsProgress, qsRender, qsState } from './exp/quest.js';
import { RP, initReport, rpClose, rpCopy, rpData, rpExport, rpMarkdown, rpOpen, rpRender } from './exp/report.js';
import { M, MECH, mechAct, mechCalc, mechClearRows, mechCSV, mechParam, mechRecord, mechReset, mechSet } from './mech/core.js';
import { buildMechUI, mechCurrent, mechPick, mechRender, mechStatus } from './mech/ui.js';
import { O, OPT, optAct, optCalc, optClearRows, optCSV, optParam, optRecord, optReset, optSet } from './opt/core.js';
import { buildOptUI, optCurrent, optPick, optRender, optStatus } from './opt/ui.js';
import { BAL, BALQ, balAnswer, balCheck, balClose, balDoCheck, balFormula, balGcd, balHint, balJump, balNext, balOpen, balPrev, bindBalance } from './exp/balance.js';
import { kbShow } from './ui/ref.js';
import { initActionMore } from './ui/actionmore.js';
import { initLibToggles } from './ui/libcollapse.js';
import { initDragSheet } from './ui/dragsheet.js';
import { SU, suAt, suFrac, suSetTemp } from './domain/solub.js';
import { MF, mfCalcA, mfCalcB, mfCalcC, mfWire, wPct } from './domain/massfrac.js';
import { initHistory, redo, undo } from './app/history.js';
import { LC, lcAllow, lcBoot, lcClear, lcDeviceCode, lcGate, lcOpenPanel, lcPanelHTML, lcRefreshUI, lcStatus, lcActivate, lcWire } from './license/license.js';
import { initBackKey } from './app/backkey.js';
import { weighClose, weighOpen } from './chem/weigh.js';
import { eqK, KIN, curveToggle, exportCurveCSV, recRun, renderCurve, resetKinetics, startKinetics, tFactor } from './chem/kinetics.js';
import { p3matProbe, p3labelProbe, p3shadeProbe, p3projProbe, p3groundProbe, p3poseProbe, p3endProbe, p3termProbe, p3newProbe, p3ptProbe, p3setOn, p3isOn, p3resetCam, p3orbit, p3zoom, p3play, p3handPose, p3handIdle, p3handState, p3camState, p3stats, p3setHook, P3 } from './phy3d/scene3d.js';
import { electrodesOf, electrolyze, electrolyzeStop, galvanicEmf, galvanicSetup, galvanicStop, galvanize, platesOf, waterEly, waterElyStop, waterGasTest } from './chem/electro.js';
import { ionReport } from './chem/iontest.js';

/* ---------------- 视图切换 ---------------- */
$$('.tab').forEach(t => t.addEventListener('click', () => {
  $$('.tab').forEach(x => x.classList.toggle('active', x === t));
  const v = t.dataset.view;
  $$('.view').forEach(sec => sec.classList.toggle('active', sec.id === 'view-' + v));
  $$('.top-actions .grp').forEach(g => g.classList.toggle('on', g.dataset.grp === v));
  if (v === 'phy') { P.res = solveCircuit(); renderPhy(); renderPhyInspector(); docTitleAuto('物理电学实验台'); }
  else if (v === 'mech') { mechRender(); docTitleAuto(MECH[mechCurrent()] && MECH[mechCurrent()].name); }
  else if (v === 'opt') { optRender(); docTitleAuto(OPT[optCurrent()] && OPT[optCurrent()].name); }
  else { renderChem(); renderInspector(); docTitleAuto('化学实验台'); }
}));

/* ---------------- 实验名称就地编辑（改名结果记到本机，刷新不丢） ---------------- */
const docTitle = $('#doc-title');
const savedDocTitle = docTitleGet();
if (savedDocTitle) docTitle.textContent = savedDocTitle;
docTitle.addEventListener('dblclick', () => {
  docTitle.contentEditable = 'true';
  docTitle.focus();
  const sel = document.getSelection();
  if (sel) sel.selectAllChildren(docTitle);
});
docTitle.addEventListener('blur', () => {
  docTitle.contentEditable = 'false';
  docTitleSet(docTitle.textContent, true);
});
docTitle.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); docTitle.blur(); } });

/* ---------------- Esc：按层级逐层退出 ---------------- */
function escLab(e) {
  if (e.key !== 'Escape') return false;
  if (weighOpen()) { weighClose(); return true; }
  if (document.body.classList.contains('present')) { document.body.classList.remove('present'); return true; }
  if (C.pick || C.pour) { C.pick = null; C.pour = null; refreshPickUI(); renderChemLib(); setStatus('已取消当前操作'); return true; }
  if (C.linkEnd) { C.linkEnd = null; C.linkHose = null; renderInspector(); setStatus('已取消导管连接'); return true; }
  if (P.pending) { P.pending = null; renderPhy(); return true; }
  if (C.sel !== null) { C.sel = null; renderChem(); renderInspector(); return true; }
  if (P.sel !== null) { P.sel = null; renderPhy(); renderPhyInspector(); return true; }
  return false;
}
function escOverlay(e) {
  if (e.key !== 'Escape') return false;
  if ($('#bal-modal') && $('#bal-modal').classList.contains('on')) { balClose(); return true; }
  if ($('#qs-mask') && $('#qs-mask').classList.contains('on')) { qsClose(); return true; }
  if ($('#rp-mask') && $('#rp-mask').classList.contains('on')) { rpClose(); return true; }
  if ($('#kb-modal').classList.contains('on')) { $('#kb-modal').classList.remove('on'); return true; }
  if ($('#drawer').classList.contains('on')) { closeDrawer(); return true; }
  return false;
}
document.addEventListener('keydown', e => { if (escLab(e)) return; escOverlay(e); });

/* ---------------- v5.102 返回键层级退出 ----------------
   外壳里 BACK 只在 web.canGoBack() 时才 goBack()，网页原先不入 history，
   结果浮层开着按返回键直接退应用。压哨兵 + 浮层开合同步 history 深度，见 app/backkey.js。*/
initBackKey([
  ['#bal-modal', () => balClose()],
  ['#kb-modal', () => $('#kb-modal').classList.remove('on')],
  ['#rp-mask', () => rpClose()],
  ['#qz-mask', () => qzClose()],
  ['#qs-mask', () => qsClose()],
  ['#cf-mask', () => closeConsole()],
  ['#drawer', () => closeDrawer()],
  /* v5.124 属性面板也算一层（鸿蒙/安卓真机都复现过：面板开着按返回直接弹「再按一次退出」，
     面板还留在屏幕上）。关闭路径与面板右上 ✕ 完全一致：清选中 → 重画 → 重绘面板。 */
  ['#chem-inspector', () => { C.sel = null; renderChem(); renderInspector(); }],
  ['#phy-inspector', () => {
    P.sel = null; P.selWire = null; P.selPt = null; P.selMulti = [];
    renderPhy(); renderPhyInspector();
  }],
  /* v5.119 内联折叠面板也算一层：先收起，再谈退出。
     第三项是各自的「是否展开」判定（实验记录/电表读数用 collapsed 反向语义）。 */
  ['#mch-dtable', () => $('#mch-dtable').classList.remove('on')],
  ['#opt-dtable', () => $('#opt-dtable').classList.remove('on')],
  ['#chem-logwrap', () => $('#chem-logwrap').classList.add('collapsed'),
    el => !el.classList.contains('collapsed')],
  ['#phy-meterswrap', () => $('#phy-meterswrap').classList.add('collapsed'),
    el => !el.classList.contains('collapsed')]
]);

/* ---------------- 抽屉与资料面板入口 ---------------- */
$('#chem-exps').addEventListener('click', () => openDrawer('chem'));
$('#phy-exps').addEventListener('click', () => openDrawer('phy'));
$('#drawer-close').addEventListener('click', closeDrawer);
$('#drawer-mask').addEventListener('click', closeDrawer);
$('#chem-kb').addEventListener('click', () => { $('#kb-modal').classList.add('on'); kbShow('ar'); });
$('#chem-curve').addEventListener('click', () => curveToggle());
$('#chem-help').addEventListener('click', () => { $('#kb-modal').classList.add('on'); kbShow('rule'); });
/* v5.83 知识闯关 / 实验报告入口 */
$('#chem-quest').addEventListener('click', () => qsOpen('chem'));
$('#phy-quest').addEventListener('click', () => qsOpen('phy'));
$('#mech-quest').addEventListener('click', () => qsOpen('mech'));
$('#opt-quest').addEventListener('click', () => qsOpen('opt'));
$('#chem-report').addEventListener('click', () => rpOpen('chem'));
$('#phy-report').addEventListener('click', () => rpOpen('phy'));
$('#mech-report').addEventListener('click', () => rpOpen('mech'));
$('#opt-report').addEventListener('click', () => rpOpen('opt'));
/* 力学实验台入口 */
$('#mech-exps').addEventListener('click', () => openDrawer('mech'));
$('#mech-reset').addEventListener('click', () => { mechReset(mechCurrent()); toast('力学台已重置'); });
$('#mech-table').addEventListener('click', () => { const el = $('#mch-dtable'); if (el) el.classList.toggle('on'); });
/* 光学实验台入口 */
$('#opt-exps').addEventListener('click', () => openDrawer('opt'));
$('#opt-reset').addEventListener('click', () => { optReset(optCurrent()); toast('光与热台已重置'); });
$('#opt-table').addEventListener('click', () => { const el = $('#opt-dtable'); if (el) el.classList.toggle('on'); });
$('#kb-close').addEventListener('click', () => $('#kb-modal').classList.remove('on'));
$('#kb-modal').addEventListener('click', e => { if (e.target.id === 'kb-modal') $('#kb-modal').classList.remove('on'); });
Array.prototype.forEach.call($('#kb-tabs').children, b =>
  b.addEventListener('click', () => kbShow(b.dataset.tab)));

/* 安卓外壳里才有的更新入口（window.NBAndroid 由 MainActivity 注入） */
(function bindUpdateEntry() {
  const bridge = window.NBAndroid;
  const btn = $('#kb-upd');
  if (!btn) return;
  if (!bridge || typeof bridge.checkUpdate !== 'function') return;
  let tag = '';
  try { tag = bridge.version ? ' · ' + bridge.version() : ''; } catch (e) { tag = ''; }
  btn.textContent = '检查更新' + tag;
  btn.style.display = '';
  btn.addEventListener('click', () => bridge.checkUpdate());
})();

/* ---------------- 装配与首屏 ---------------- */
buildChemUI();
bindChemStage();
renderChem();
renderInspector();
renderLog();
buildPhyUI();
bindPhyStage();
buildMechUI();
buildOptUI();
bindQuiz();
bindBalance();
Array.prototype.forEach.call(document.querySelectorAll('[data-open="quiz"]'), b => b.addEventListener('click', () => qzOpen()));
preset('series', true);
renderPhyInspector();

/* ---------------- v5.21 3D 实物视图 ---------------- */
p3setHook(() => { renderPhy(); renderPhyInspector(); });
const p3btn = $('#phy-mode3d');
if (p3btn) p3btn.addEventListener('click', () => {
  const on = p3setOn(!p3isOn());
  if (on) { toast3d('已切到 3D 实物视图：拖动旋转、滚轮缩放，点开关会出手操作'); }
  else toast3d('已回到二维实物图');
});
function toast3d(msg) { const el = $('#phy-3dhint') || $('#phy-status'); if (el) el.textContent = msg; }
const p3demoTimers = [];
function p3demoRun(kind) {
  p3demoTimers.forEach(t => clearTimeout(t)); p3demoTimers.length = 0;
  if (!p3isOn()) p3setOn(true);
  const sw = P.parts.find(p => p.type === 'switch');
  const rh = P.parts.find(p => p.type === 'rheostat');
  if (kind === 'slider') {
    if (!rh) { toast3d('当前电路里没有滑动变阻器：先从左下器材库拖一个「滑动变阻器」进来'); return false; }
    p3play(rh.id, 'press');
    p3demoTimers.push(setTimeout(() => p3play(rh.id, 'press'), 1500));
    p3demoTimers.push(setTimeout(() => p3play(rh.id, 'press'), 3000));
    toast3d('演出：手去推滑动变阻器的滑片（三次）');
    return true;
  }
  if (!sw) { toast3d('当前电路里没有开关：先拖一个开关进来，或点「串联电路」预设'); return false; }
  if (!sw.props.closed) p3play(sw.id, 'press');            /* 合闸 */
  p3demoTimers.push(setTimeout(() => { if (sw.props.closed) p3play(sw.id, 'press'); }, 1700)); /* 断闸 */
  p3demoTimers.push(setTimeout(() => { if (!sw.props.closed) p3play(sw.id, 'press'); }, 3400)); /* 再合闸 */
  toast3d('演出：手去合闸 → 电流走动 → 手去断闸 → 再合闸');
  return true;
}
if ($('#phy-3dreset')) $('#phy-3dreset').addEventListener('click', () => { p3resetCam(); toast3d('视角已复位'); });
if ($('#phy-3ddemo')) $('#phy-3ddemo').addEventListener('click', () => p3demoRun('switch'));
if ($('#phy-3dslider')) $('#phy-3dslider').addEventListener('click', () => p3demoRun('slider'));
if ($('#phy-3dhand')) $('#phy-3dhand').addEventListener('click', e => {
  const on = p3handIdle(!P3.hand.idle);
  e.currentTarget.classList.toggle('on', on);
  toast3d(on ? '手已放到场边（示意比例）· 再点一次收起' : '手已收起');
});
/* 全局错误兜底：任何模块抛出的未捕获异常记一条（最多留 8 条）+ 最多提示 3 次，
   避免「点了没反应」式的静默失效（历史上化学分类失效就是这样被藏了很久） */
const NB_ERRORS = [];
function installErrorGuard() {
  let shown = 0;
  const push = (kind, msg) => {
    const t = String(msg || '').split('\n')[0].slice(0, 160);
    if (!t) return;
    if (NB_ERRORS.some((e) => e.msg === t)) return;
    NB_ERRORS.push({ kind, msg: t, at: Date.now() });
    if (NB_ERRORS.length > 8) NB_ERRORS.shift();
    console.warn('[NB] ' + kind + '：' + t);
    if (shown < 3) { shown++; try { toast('有个功能出错了（已记录）：' + t); } catch (e) { } }
  };
  window.addEventListener('error', (e) => push('error', (e.error && e.error.message) || e.message));
  window.addEventListener('unhandledrejection', (e) => push('promise', (e.reason && e.reason.message) || e.reason));
}
installErrorGuard();
lcBoot();
startHeatLoop();
startKinetics();
initHistory();
initConsole();
initQuest();
initReport();
/* 实验完成 → 知识闯关打勾 */
EXP.onDone = qsOnDone;

/* 手机竖屏 / 手机横屏 / 平板：电表读数面板默认收起，把画布让给电路本身（点标题条随时展开）
   窗口从宽变窄（旋转 / 分屏 / 缩放）时也收一次，避免浮层压在读数条和电路上 */
function adoptNarrowMeters() {
  if (window.innerWidth > 1200 && window.innerHeight > 480) return;
  const mw = $('#phy-meterswrap');
  if (mw && !mw.classList.contains('collapsed')) mw.classList.add('collapsed');
}
adoptNarrowMeters();
let adamT = 0;
window.addEventListener('resize', () => {
  clearTimeout(adamT);
  adamT = setTimeout(adoptNarrowMeters, 200);
});

/* 真机可见高度兜底：部分平板浏览器 / Android WebView 把 100vh、100dvh 算得比实际可见区高，
   顶部照常显示、底部（实验台、变阻器、读数芯片）被顶出屏幕，表现为「画布大片空白 + 器材只剩一截」。
   这里按布局视口实时写 --appvh，旋转、地址栏收放、分屏都会重算。 */
function applyAppVH() {
  const d = document.documentElement;
  const h = Math.round(d.clientHeight || window.innerHeight || 0);
  if (h > 0) d.style.setProperty('--appvh', h + 'px');
}
applyAppVH();
window.addEventListener('resize', applyAppVH);
window.addEventListener('orientationchange', () => setTimeout(applyAppVH, 60));
if (window.visualViewport) window.visualViewport.addEventListener('resize', applyAppVH);

/* 窄屏顶栏动作行：放不下的按钮收进「⋯ 更多」面板（v5.89） */
initActionMore();

/* 手机竖屏：属性面板改成可拖拽抽屉（v5.93） */
initDragSheet();

/* 四个学科的器材库都可收成窄轨（v5.107，修「一收就点不回来」的死路） */
initLibToggles();

/* ---------------- 对外挂载：便于脚本驱动、二次开发与自动化测试 ---------------- */
window.NB = {
  version: 'v20270102-125026',
  errors: NB_ERRORS,
  license: { status: lcStatus, allow: lcAllow, activate: lcActivate, clear: lcClear, gate: lcGate, deviceCode: lcDeviceCode, open: lcOpenPanel, panel: lcPanelHTML, refresh: lcRefreshUI, LC },
  state: { C, P, DT, EXP, TB, CONSOLE, M, O },
  catalog: EXPS,
  api: {
    addItem, addReagent, balanceReading, benchMass, doFilter, drip, dropAll, igniteAir, lampPlace, shakeExtract, settleLayers, drawLower, pourUpper, layerSummary, buretteFill, buretteDrop, buretteRead, flaskConc, flaskFill, flaskEye, flaskShake, pipFill, pipDeliver, ionReport, electrodesOf, electrolyze, electrolyzeStop, platesOf, galvanicSetup, galvanize, galvanicStop, galvanicEmf, waterEly, waterElyStop, waterGasTest, liquidStyle, phOf, phPaper, stir, suck, DROP_V, pourInto, cylRead, preset, expStart, addPart, duplicatePart, duplicateAll, addTable, syncTbLayer,
    solveCircuit, ohmMeasure, renderChem, renderPhy, renderInspector, renderPhyInspector,
    logIt, setStatus, kbShow, setPhyZoom, setPhyView, undo, redo,
    SU, suAt, suFrac, suSetTemp,
    MF, mfCalcA, mfCalcB, mfCalcC, mfWire, wPct, omegaOf, satInfo,
    KIN, curveToggle, renderCurve, resetKinetics, exportCurveCSV, recRun, tFactor, eqK,
    EN, energyOf, energyReset,
    dtRecord, dtExport, dtRender, fitCurve, fitEMF, fitR, setStatus2,
    openConsole, closeConsole, snapshot, applySnapshot,
  QB, QZ, qzOpen, qzClose, qzRender, qzAnswer, qzPool, qzCount, qzGenerate, qzGrade, qzSubmit, qzSavePaper, qzLoadPaper, qzDelPaper,
  clsAdd, clsAddStudents, clsAssign, clsRecord, clsStats, clsCSV, clsXLS, clsDist, qzReset, qzAnsText, QZ_TYPE, QZ_LV, qzChapters, qzScoreRate, qzOk,
  BAL, BALQ, balOpen, balClose, balDoCheck, balAnswer, balHint, balNext, balPrev, balJump, balCheck, balFormula, balGcd,
  QUESTS, QS, qsOpen, qsClose, qsRender, qsProgress, qsState, qsCleared, qsOnDone, qsDraw, openDrawer,
  M, MECH, mechCalc, mechSet, mechParam, mechRecord, mechClearRows, mechCSV, mechReset, mechRender, mechPick, mechStatus, mechCurrent, mechAct, buildMechUI, EXPS, EXP, expTick,
  O, OPT, optCalc, optSet, optParam, optRecord, optClearRows, optCSV, optReset, optRender, optPick, optStatus, optCurrent, optAct, buildOptUI,
  RP, rpOpen, rpClose, rpRender, rpExport, rpCopy, rpMarkdown, rpData,
  docTitleGet, docTitleSet, docTitleAuto, docTitleIsManual,
    MEAS, CLOCK, measSetMode, measPush, measSnap, measClear, measValue,
    groupOf, groupParts, groupNew, groupJoin, groupDisband, groupLeave, groupRotate, groupMirror, groupScale,
  groupRename, groupMerge, groupNest, groupUnnest, groupAllParts, groupChildren, groupParentOf, groupDesc, groupDepth, groupLevel, groupPath, groupFromParts, partsInBox, wireInsertPoint, wireMovePoint, wireSnapPoint, wireDelPoint, wireClearPoints, wireAutoRoute, wireAutoRouteAll, wireBranchAt, wireDrop, wireEndPos, isJKey, jMake, jParse, wireAB, key, wireCurrentOf, wireLenOf, wireAnchors, wireLock, wireCornerAt, wireSetCornerAt, wireHopList, wireHopKey, wireHopSpotKey, wireHopOwner, wireHopToggle, wireHopPairs, wireCrossList, wireHopR, wireHopSide, wirePathRich, wirePathHops, wirePathMix, wireSameNet, wireSegX, selList, selBox, selRotate, selMirror, selDelete, duplicateGroup,
  CTL, CTL_TOOLS, ctlSetTool, ctlIsPinned, ctlClearAll, ctlUndoPath, ctlSummary, paintCtlPanel,
  ctlToggle: (pid, kind, part, parts) => ctlToggle(pid, kind, part, parts || P.parts, partSize),
  ctlStep: (parts, dt) => ctlStep(parts || P.parts, dt || 0.033, partSize),
    phy3d: { on: p3setOn, isOn: p3isOn, mat: p3matProbe, label: p3labelProbe, shade: p3shadeProbe, proj: p3projProbe, ground: p3groundProbe, ppose: p3poseProbe, ends: p3endProbe, terms: p3termProbe, news: p3newProbe, pts: p3ptProbe, resetCam: p3resetCam, orbit: p3orbit, zoom: p3zoom, play: p3play, handIdle: p3handIdle, pose: p3handPose, handState: p3handState, cam: p3camState, stats: p3stats, demo: p3demoRun, P3 }
  }
};
