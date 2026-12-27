/* ui/dragsheet.js — 手机竖屏把「属性面板」变成可拖拽的底部抽屉（v5.93）
   原来 ≤560px 时 #chem-inspector / #phy-inspector 固定贴底、最高 72%，
   只要选中器材就盖住半个画布，而且收不起来。现在：
   · 顶部 22px 把手（真实 DOM 节点，面板重绘后自动补回）上下拖，高度连续可调
   · 轻点把手在「收起」与「中段」之间切换
   · 高度按视图记住（只存内存，不写 localStorage）

   高度上限按「卡片所在的画布容器」算，而不是按视口算：手机竖屏画布是 4:3，
   只有约 290px 高，按 72% 视口算会顶到画布外被 overflow 裁掉，把手也一起被裁。

   实现注意（踩过的坑）：拖拽全程不给卡片增删 class、不调 preventDefault、不用
   setPointerCapture，只改内联 style.height —— 卡片上挂着 MutationObserver（用于
   重绘后补回把手），拖拽中频繁改 class 会反复触发观察回调，移动端触摸模拟下会把
   渲染进程拖死（CDP 目标直接失联）。把手上的 pointerdown / click 都要
   stopPropagation，否则会冒泡到画布，被当成「点空白」把面板关掉。 */
import { $ } from '../core/util.js';

const DS = { on: false, h: { chem: 0, phy: 0 }, MIN: 96 };
const SELECTORS = ['#chem-inspector', '#phy-inspector'];
const narrow = () => window.matchMedia('(max-width: 560px)').matches;

function cardKey(el) { return el.id === 'phy-inspector' ? 'phy' : 'chem'; }

/* 卡片所在容器的可用高度（画布区），拿不到就退回视口 */
function boxH(el) {
  const p = el.parentElement;
  const h = p ? p.clientHeight : 0;
  return h > 120 ? h : Math.round(window.innerHeight * 0.9);
}
function minH(el) { return Math.min(DS.MIN, Math.max(64, Math.round(boxH(el) * 0.3))); }
function maxH(el) { return Math.max(minH(el) + 32, Math.min(Math.round(window.innerHeight * 0.72), boxH(el) - 6)); }

function setH(el, px, animate) {
  const h = Math.max(minH(el), Math.min(maxH(el), Math.round(px)));
  el.style.transition = animate ? '' : 'none';
  el.style.height = h + 'px';
  el.style.maxHeight = h + 'px';
  DS.h[cardKey(el)] = h;
  if (animate) el.style.transition = '';
  return h;
}

function clearH(el) {
  el.style.height = '';
  el.style.maxHeight = '';
  el.style.transition = '';
}

function makeGrip(el) {
  const g = document.createElement('div');
  g.className = 'ins-grip';
  g.setAttribute('role', 'slider');
  g.setAttribute('aria-label', '拖动调整属性面板高度');
  /* 把手上的事件都不许冒泡到画布（画布把「点空白」当取消选中） */
  g.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (!narrow()) return;
    const h0 = el.getBoundingClientRect().height;
    const y0 = e.clientY;
    let moved = 0;
    const move = (ev) => {
      const dy = y0 - ev.clientY;                 /* 往上拖 → 变高 */
      moved = Math.max(moved, Math.abs(dy));
      setH(el, h0 + dy, false);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.style.transition = '';
      if (moved >= 5) return;
      /* 轻点把手：高的 → 收起；矮的 → 中段 */
      const mid = Math.round(Math.min(boxH(el) * 0.7, window.innerHeight * 0.42));
      setH(el, h0 > minH(el) + 40 ? minH(el) : mid, true);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });
  g.addEventListener('click', (e) => e.stopPropagation());
  return g;
}

function ensureGrip(el) {
  const old = el.querySelector(':scope > .ins-grip');
  if (old) return old;
  const g = makeGrip(el);
  el.insertBefore(g, el.firstChild);
  return g;
}

function bindCard(el) {
  ensureGrip(el);
  /* 面板内容每次重绘都会换掉子节点：把把手补回来，并按记住的高度还原 */
  const mo = new MutationObserver(() => {
    ensureGrip(el);
    const saved = DS.h[cardKey(el)];
    if (saved && narrow() && el.classList.contains('on') && !el.style.height) setH(el, saved, false);
  });
  mo.observe(el, { childList: true });
  const saved = DS.h[cardKey(el)];
  if (saved && narrow()) setH(el, saved, false);
}

export function initDragSheet() {
  if (DS.on) return;
  DS.on = true;
  SELECTORS.forEach((sel) => { const el = $(sel); if (el) bindCard(el); });
  /* 转屏 / 改窗口大小：宽屏撤掉内联高度，窄屏把高度夹回合法范围 */
  const clampAll = () => {
    SELECTORS.forEach((sel) => {
      const el = $(sel);
      if (!el) return;
      if (!narrow()) { clearH(el); return; }
      const cur = parseFloat(el.style.height);
      if (cur) setH(el, cur, false);
    });
  };
  window.addEventListener('resize', clampAll);
  window.addEventListener('orientationchange', () => setTimeout(clampAll, 80));
}

export { DS as dragSheetState };
