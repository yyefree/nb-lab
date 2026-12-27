/* actionmore.js — 窄屏顶栏「动作行」溢出菜单（v5.89）
   手机/平板竖屏一行放不下 11 个动作按钮，原来只能横向滑动、右侧按钮看不见也摸不到。
   做法：把放不下的按钮「搬」进 ⋯ 面板（搬的是真实 DOM 节点，事件监听全部保留），
   宽屏再按原顺序搬回原分组。 */
import { $, $$ } from '../core/util.js';

const AM_NARROW = 1000;       /* ≤1000px（手机 + 平板竖屏）才启用溢出菜单 */
const amState = { inited: false, pop: null, btn: null, moved: [], orig: new Map() };

function amDesc(el) {
  return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '');
}

function amEnsureDom() {
  if (amState.inited) return;
  const bar = $('.top-actions');
  if (!bar) return;
  /* 记录每个按钮的分组与原始次序，供宽屏还原 */
  $$('.top-actions .grp').forEach(g => {
    Array.prototype.forEach.call(g.children, (el, i) => {
      amState.orig.set(el, { grp: g, idx: i });
    });
  });

  const btn = document.createElement('button');
  btn.className = 'tbtn act-more';
  btn.id = 'act-more';
  btn.type = 'button';
  btn.setAttribute('aria-label', '更多操作');
  btn.innerHTML = '<i>⋯</i><span>更多</span>';
  btn.hidden = true;
  bar.parentNode.appendChild(btn);

  const pop = document.createElement('div');
  pop.className = 'act-pop';
  pop.id = 'act-pop';
  pop.hidden = true;
  document.body.appendChild(pop);

  btn.addEventListener('click', e => {
    e.stopPropagation();
    const open = pop.hidden;
    pop.hidden = !open;
    btn.classList.toggle('on', open);
  });
  pop.addEventListener('click', e => {
    /* 点面板里的按钮：先让它自己的处理函数跑，再收起面板 */
    if (e.target.closest('button')) setTimeout(amClose, 0);
  });
  document.addEventListener('click', e => {
    if (pop.hidden) return;
    if (e.target.closest('#act-pop') || e.target.closest('#act-more')) return;
    amClose();
  }, true);

  amState.pop = pop;
  amState.btn = btn;
  amState.inited = true;
}

function amClose() {
  if (!amState.pop) return;
  amState.pop.hidden = true;
  if (amState.btn) amState.btn.classList.remove('on');
}

function amRestore() {
  /* 按原始次序把搬走的按钮放回原分组 */
  const groups = new Map();
  amState.moved.forEach(el => {
    const o = amState.orig.get(el);
    if (!o) return;
    if (!groups.has(o.grp)) groups.set(o.grp, []);
    groups.get(o.grp).push(el);
  });
  groups.forEach((els, grp) => {
    els.forEach(el => grp.appendChild(el));
  });
  /* 每个分组整体按原始次序重排，保证按钮位置稳定 */
  const seenGrp = new Set();
  amState.orig.forEach(o => seenGrp.add(o.grp));
  seenGrp.forEach(grp => {
    Array.prototype.slice.call(grp.children)
      .sort((a, b) => (amState.orig.get(a)?.idx ?? 0) - (amState.orig.get(b)?.idx ?? 0))
      .forEach(el => grp.appendChild(el));
  });
  amState.moved = [];
  if (amState.pop) amState.pop.innerHTML = '';
}

function relayoutActions() {
  amEnsureDom();
  if (!amState.inited) return;
  const { pop, btn } = amState;
  const bar = $('.top-actions');
  if (!bar) return;
  amClose();
  amRestore();

  const narrow = window.innerWidth <= AM_NARROW;
  /* 宽屏但一行确实放不下（1024 / 1280 的平板横屏、小笔记本）也交给「⋯」，别让按钮被裁掉 */
  const tight = bar.scrollWidth > bar.clientWidth + 1;
  const usePop = narrow || tight;
  btn.hidden = true;
  pop.hidden = true;
  document.body.classList.toggle('act-more-on', usePop);
  if (!usePop) return;

  const grp = bar.querySelector('.grp.on');
  if (!grp) return;
  /* v5.98：给「⋯ 更多」按钮自己也留出位置（44px + 间距），否则搬完之后那一个按钮仍会被裁 */
  const budget = (bar.clientWidth || window.innerWidth - 62) - 6 - 50;
  let acc = 0;
  let cut = false;
  Array.prototype.forEach.call(grp.children, el => {
    /* 被 CSS 隐藏的按钮（如手机端隐藏的「演示/资料」）不搬家、不占位 */
    if (!el.offsetWidth && !el.offsetHeight) return;
    if (cut) { amState.moved.push(el); return; }
    const w = el.getBoundingClientRect().width || 64;
    if (acc + w > budget && acc > 0) { cut = true; amState.moved.push(el); return; }
    acc += w + 5;
  });
  if (!amState.moved.length) return;

  amState.moved.forEach(el => pop.appendChild(el));
  btn.hidden = false;
}

export function initActionMore() {
  amEnsureDom();
  relayoutActions();
  let t = 0;
  const again = () => { clearTimeout(t); t = setTimeout(relayoutActions, 120); };
  window.addEventListener('resize', again);
  window.addEventListener('orientationchange', again);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', again);
  /* 首帧量出来的 scrollWidth 常比稳定后大（字体/图标还没排完），会把宽屏误判成溢出、
     把按钮永久搬进「更多」面板 → 等字体就绪和 load 之后各重排一次（v5.97 修） */
  window.addEventListener('load', () => setTimeout(relayoutActions, 60));
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
    document.fonts.ready.then(() => relayoutActions()).catch(() => { });
  }
  /* 切换学科页签 → 动作组换了，重新分配 */
  const tabs = $('#tabs');
  if (tabs) tabs.addEventListener('click', () => setTimeout(relayoutActions, 0));
  /* 切换视图后按钮上的数字（如「闯关 0/8」）会变宽，抖一下重排 */
  document.addEventListener('nb:relayout', again);
}


