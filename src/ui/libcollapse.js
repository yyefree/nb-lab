/* libcollapse.js — 器材库「收成窄轨」的收起/展开（v5.107）
 *
 * 旧实现的死路：直接把 .library 设成 display:none，而切换按钮就在这个库里，
 * 一按下去整个库连同按钮一起消失，再也点不回来（手机端真机反馈）。
 * 现在只给 .view 挂 .lib-collapsed，由 CSS 把库收成 52–54px 的窄轨，
 * 按钮始终留在窄轨上，点一下原路展开。 */
function viewOf(lib) { return lib ? lib.closest('.view') : null; }

/* 库在下方还是右侧，不能只看屏宽：手机横屏/平板竖屏的判定不同（v5.108 批 2 起
   统一口径：竖屏且宽 ≤880 → 库在底），直接问 CSS 算出来的网格轨道最稳
   （库在下方时只有 1 列、至少 2 行）。 */
function isBottomLayout(view) {
  const v = view || document.querySelector('.view.active');
  if (!v) return window.matchMedia('(max-aspect-ratio:1/1) and (max-width:640px)').matches;
  const cs = getComputedStyle(v);
  const cols = (cs.gridTemplateColumns || '').trim().split(/\s+/).filter((s) => s && s !== 'none');
  const rows = (cs.gridTemplateRows || '').trim().split(/\s+/).filter((s) => s && s !== 'none');
  return cols.length <= 1 && rows.length >= 2;
}

function paint(lib, on) {
  const btn = lib.querySelector('.lib-toggle');
  if (!btn) return;
  const bottom = isBottomLayout(viewOf(lib));
  /* 库在下方 → 上下箭头；库在右侧 → 左右箭头 */
  btn.textContent = bottom ? (on ? '⌃' : '⌄') : (on ? '⟨' : '⟩');
  btn.setAttribute('aria-expanded', String(!on));
  btn.title = on ? '展开器材库' : '收起器材库';
}

/** 收起/展开某个库（传 .library 元素或其中任意子元素） */
export function setLibCollapsed(node, on) {
  const lib = node && node.closest ? node.closest('.library') : null;
  const view = viewOf(lib);
  if (!view) return;
  view.classList.toggle('lib-collapsed', !!on);
  paint(lib, !!on);
  /* 顶栏动作行要重新算宽度（画布变宽后按钮可能能搬回来） */
  document.dispatchEvent(new CustomEvent('nb:relayout'));
}

export function isLibCollapsed(node) {
  const lib = node && node.closest ? node.closest('.library') : null;
  const view = viewOf(lib);
  return !!(view && view.classList.contains('lib-collapsed'));
}

export function toggleLib(node) { setLibCollapsed(node, !isLibCollapsed(node)); }

/** 屏幕转屏后箭头方向可能变，重画一次 */
export function refreshLibToggles() {
  document.querySelectorAll('.view.lib-collapsed .library').forEach((lib) => paint(lib, true));
  document.querySelectorAll('.view:not(.lib-collapsed) .library').forEach((lib) => paint(lib, false));
}

/** 四个学科的器材库开关统一在启动时绑定（化学/物理/力学/光热各一个） */
export function initLibToggles() {
  document.querySelectorAll('.library .lib-toggle').forEach((btn) => {
    if (btn.dataset.libBound) return;
    btn.dataset.libBound = '1';
    btn.addEventListener('click', () => toggleLib(btn));
  });
  refreshLibToggles();
  window.addEventListener('resize', () => setTimeout(refreshLibToggles, 150));
  /* 手机/平板转屏：库从下方换到右侧（或反过来）时，箭头方向和顶栏都要重算 */
  window.addEventListener('orientationchange', () => setTimeout(() => {
    refreshLibToggles();
    document.dispatchEvent(new CustomEvent('nb:relayout'));
  }, 200));
}
