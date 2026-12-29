/* core/util.js — DOM 与数值通用工具 */
/* ===================== 通用 ===================== */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d = 1) => (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toString();
const fmtI = v => (v === 0 ? '0.000' : (Math.abs(v) < 0.001 ? v.toExponential(1) : v.toFixed(3)));
let _toastT;
/* 全局时钟开关：暂停时所有"时间流动"的东西（电能累积、灯丝温升、化学加热、速率采样、
   教材实验判定、电流流动动画）一起停住，便于观察某一瞬间的读数 */
const CLOCK = { paused: false };
/* 把用户输入（实验名 / 组名 / 学生名）安全地放进 innerHTML 模板 */
const escHTML = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function toast(t) {
  const el = $('#toast');
  el.textContent = t;
  el.classList.add('on');
  clearTimeout(_toastT);
  _toastT = setTimeout(() => el.classList.remove('on'), 2200);
}
/* 实验名：顶栏那只可双击改名，并持久化到本机（刷新后仍是你起的名字） */
const DOC_TITLE_KEY = 'nbDocTitle.v1';
const DOC_TITLE_MANUAL_KEY = 'nbDocTitleManual.v1';
const DOC_TITLE_DEF = '未命名实验';
function docTitleGet() {
  try { return localStorage.getItem(DOC_TITLE_KEY) || ''; } catch (e) { return ''; }
}
/* manual=true 表示这个名字是用户双击亲手改的，之后就让位给自动同步 */
function docTitleSet(name, manual) {
  const t = String(name == null ? '' : name).trim() || DOC_TITLE_DEF;
  const el = document.getElementById('doc-title');
  if (el) el.textContent = t;
  try { localStorage.setItem(DOC_TITLE_KEY, t); } catch (e) { }
  if (manual === true) { try { localStorage.setItem(DOC_TITLE_MANUAL_KEY, '1'); } catch (e) { } }
  return t;
}
function docTitleIsManual() {
  try { return localStorage.getItem(DOC_TITLE_MANUAL_KEY) === '1'; } catch (e) { return false; }
}
/* v5.100：顶栏实验名跟着当前实验走（原来只在跑引导实验时写过一次，
   在力学 / 光热台里切模型后还挂着上一个实验的名字，像「弹簧测力计」台顶着「光的色散」）。
   用户双击改过名就不再自动覆盖。 */
function docTitleAuto(name) {
  if (docTitleIsManual()) return docTitleGet();
  return docTitleSet(name, false);
}


export { $, $$, clamp, escHTML, fmtI, num, toast, CLOCK, docTitleGet, docTitleSet, docTitleIsManual, docTitleAuto };
