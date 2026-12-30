/* app/backkey.js — 返回键 / 浏览器后退：先关最上层浮层，关完才退应用（v5.102）
   为什么要有它：安卓外壳 MainActivity.onKeyDown 里 BACK 键只在 web.canGoBack() 为真时
   转成 WebView 的 goBack()，否则直接 finish()。而网页以前从不往 history 里压记录，
   于是一开浮层（实验报告 / 试卷 / 实验库 / 资料卡…）按返回键，应用直接退出，
   学生以为「点一下返回全没了」。
   做法：首屏压一条哨兵记录，保证 canGoBack() 恒为真；浮层开合时同步 history 深度；
   popstate 到来时按层级关掉最上面的浮层；一层都没有时把「退应用」交回外壳（NBAndroid.exit）。
   layers 每项可以是 [选择器, 关闭函数]，也可以是 [选择器, 关闭函数, 是否展开()]。
   默认用 class 'on' 判断展开；内联折叠面板（实验记录 / 电表读数 / 数据表）不是 'on'，
   而是 'collapsed' 反向语义，所以第三项传自己的判定函数。 */
import { $ } from '../core/util.js';

const MARK = 'nbBack';

export function initBackKey(layers) {
  if (!layers || !layers.length) return;
  const depth = () => (history.state && history.state[MARK]) || 0;
  const openLayers = () => layers.filter(([sel, , isOpen]) => {
    const el = $(sel);
    if (!el) return false;
    /* 不在当前页签里 / 被隐藏的面板不算展开：物理页的「电表读数」默认是展开的，
       但它不在化学页签的显示范围里，不能因此平白多压一层 history。 */
    if (!el.getClientRects().length) return false;
    if (typeof isOpen === 'function') return !!isOpen(el);
    return el.classList.contains('on');
  });
  let swallow = false;      /* 我们自己触发的 history.go，别再当成用户按返回 */

  function sync() {
    const n = openLayers().length;
    const cur = depth();
    if (n === cur) return;
    if (n > cur) {
      for (let i = cur; i < n; i++) history.pushState({ [MARK]: i + 1 }, '');
    } else if (!swallow) {
      swallow = true;
      history.go(n - cur);
    }
  }

  const obs = new MutationObserver(sync);
  layers.forEach(([sel]) => {
    const el = $(sel);
    if (el) obs.observe(el, { attributes: true, attributeFilter: ['class'] });
  });
  /* 页签切换只改祖先的 display，不触发上面的 class 观察；点一下补一次同步，
     免得「电表读数」这类默认展开的面板在切到物理页后没进 history 深度。 */
  document.addEventListener('click', () => setTimeout(sync, 30), true);

  window.addEventListener('popstate', () => {
    if (swallow) { swallow = false; return; }
    const list = openLayers();
    if (list.length) { list[0][1](); return; }
    /* 没有浮层可关：安卓外壳退应用；浏览器里停在原地 */
    try {
      if (window.NBAndroid && typeof window.NBAndroid.exit === 'function') {
        window.NBAndroid.exit();
      }
    } catch (e) { /* 桥不可用时什么都不做 */ }
  });

  /* 哨兵：让外壳永远认为「网页还能后退」，返回键先进网页处理 */
  if (depth() === 0) {
    try { history.pushState({ [MARK]: 0 }, ''); } catch (e) { }
  }
}
