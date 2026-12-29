/* app/backkey.js — 返回键 / 浏览器后退：先关最上层浮层，关完才退应用（v5.102）
   为什么要有它：安卓外壳 MainActivity.onKeyDown 里 BACK 键只在 web.canGoBack() 为真时
   转成 WebView 的 goBack()，否则直接 finish()。而网页以前从不往 history 里压记录，
   于是一开浮层（实验报告 / 试卷 / 实验库 / 资料卡…）按返回键，应用直接退出，
   学生以为「点一下返回全没了」。
   做法：首屏压一条哨兵记录，保证 canGoBack() 恒为真；浮层开合时同步 history 深度；
   popstate 到来时按层级关掉最上面的浮层；一层都没有时把「退应用」交回外壳（NBAndroid.exit）。
   只依赖传进来的 [选择器, 关闭函数] 列表，不反向依赖各学科层。 */
import { $ } from '../core/util.js';

const MARK = 'nbBack';

export function initBackKey(layers) {
  if (!layers || !layers.length) return;
  const depth = () => (history.state && history.state[MARK]) || 0;
  const openLayers = () => layers.filter(([sel]) => {
    const el = $(sel);
    return !!(el && el.classList.contains('on'));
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
