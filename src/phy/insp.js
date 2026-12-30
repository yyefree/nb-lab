import { P, PARTS, groupAllParts, groupChildren, groupDepth, groupDesc, groupDisband, groupFromParts, groupJoin, groupLeave, groupMerge, groupMirror, groupNest, groupNew, groupOf, groupParentOf, groupPath, groupPrune, groupRename, groupRotate, groupScale, groupUnnest, isJKey, jParse, key, partRot, partScale, renderPhy, selBox, selDelete, selList, selMirror, selRotate, solveCircuit, wireAutoRoute, wireClearPoints, wireCornerAt, wireCurrentOf, wireDrop, wireHopPairs, wireHopR, wireHopSide, wireHopToggle, wireLenOf, wireLock, wireSetCornerAt } from './core.js';
import { energyOf, fmtE } from './energy.js';
import { clonePartObj, duplicateGroup, duplicatePart, getJackHint, needEnergy, setPhyInspRender, setStatus2 } from './presets.js';
import { $, clamp, fmtI, num, toast } from '../core/util.js';
/* phy/insp.js — 物理台的属性卡（v5.120 从 phy/ui.js 拆出）
   导线属性卡（四向绕行、交叉鼓包）、多选卡、单件器材卡。 */
/* ---------- 导线属性卡：线路切换（四向循环）+ 删除 ---------- */
const ROUTE_NAMES = ['顺滑弯线', '向上绕行', '向下绕行', '正交折线'];
const ROUTE_SHORT = ['弯线', '上绕', '下绕', '折线'];
/* 导线属性卡里的「交叉」一行：每个交点一个按钮，谁鼓包可单独换 */
function hopRow(i) {
  const pairs = wireHopPairs().filter(x => x.i === i || x.j === i);
  if (!pairs.length) return '<div class="kv"><span class="k">交叉</span><span class="v">与别的导线没有交叉</span></div>';
  const mine = pairs.filter(x => x.owner === i).length;
  const w = P.wires[i];
  /* 只管本线鼓包的那几处：每处可以单独选弧向，不选就跟整线默认 */
  const at = pairs.filter(x => x.owner === i).map(x => {
    const sd = wireHopSide(w, x.key);
    const own = !!(w && w.hopSideAt && w.hopSideAt[x.key] != null);
    return `<div class="kv"><span class="k">弧向 #${x.i + 1}×#${x.j + 1}</span><span class="v">${sd ? '↻ 顺时针' : '↺ 逆时针'} · ${own ? '单独设' : '跟整线'}</span></div>
      <div class="seg"><button data-hopsideat="${x.key}" data-sideat="1" class="${sd ? 'on' : ''}" title="这一处交叉单独改成顺时针鼓">↻</button>
      <button data-hopsideat="${x.key}" data-sideat="0" class="${sd ? '' : 'on'}" title="这一处交叉单独改成逆时针鼓">↺</button>
      ${own ? `<button data-sideat-reset="${x.key}" title="这一处交叉恢复跟整线默认">跟整线</button>` : ''}</div>`;
  }).join('');
  return `<div class="kv"><span class="k">交叉</span><span class="v">${pairs.length} 处 · 本线鼓 ${mine} · 对方鼓 ${pairs.length - mine}</span></div>
    <div class="seg">${pairs.map((x, n) => {
      const on = x.owner === i, o = x.i === i ? x.j : x.i;
      return `<button data-hopflip="${x.key}" class="${on ? 'on' : ''}" title="第 ${n + 1} 个交叉（导线 #${x.i + 1} × #${x.j + 1}）：点一下换成另一条线鼓包">${on ? '本线鼓' : '#' + (o + 1) + ' 鼓'}</button>`;
    }).join('')}</div>${at}`;
}

function renderWireInspector(box) {
  const i = P.selWire, w = P.wires[i];
  if (!w) { P.selWire = null; P.selPt = null; box.classList.remove('on'); box.innerHTML = ''; return; }
  /* 选中的折点（单击圆柄选中）只在它还有效时起作用，否则按整线圆角处理 */
  const ptSel = (P.selPt != null && w.pts && w.pts[P.selPt]) ? P.selPt : null;
  if (P.selPt != null && ptSel == null) P.selPt = null;
  const pa = String(w.a).split(':'), pb = String(w.b).split(':');
  const A = P.parts.find(x => x.id === +pa[0]), B = P.parts.find(x => x.id === +pb[0]);
  const endLab = k => {
    if (isJKey(k)) { const h = jParse(k); return `主线 #${h.wi + 1} 第 ${h.pi + 1} 折点`; }
    const s = String(k).split(':');
    return `#${s[0]} 柱${s[1]}`;
  };
  const nm = p => p ? PARTS[p.type].name : '?';
  const I = wireCurrentOf(w);
  const r = ((w.route || 0) % 4 + 4) % 4;
  box.classList.add('on');
  box.innerHTML = `
    <div class="insp-title"><span class="k">导线</span><span class="b">#${i + 1}</span>
      <button class="x" data-act="close">✕</button></div>
    <div class="kv"><span class="k">连接</span><span class="v">${endLab(w.a)} ↔ ${endLab(w.b)}</span></div>
    <div class="kv"><span class="k">走向</span><span class="v">${(w.pts || []).length ? `自由折线 · ${w.pts.length} 折点` : ROUTE_NAMES[r]}${w.lock ? ' · 已锁定' : ''}</span></div>
    <div class="kv"><span class="k">线长</span><span class="v">${wireLenOf(w).toFixed(0)} 单位</span></div>
    <div class="kv"><span class="k">通过电流</span><span class="v">${I == null ? '—' : fmtI(I) + ' A'}</span></div>
    <div class="kv"><span class="k">拐角</span><span class="v">${(w.corner != null ? w.corner : 10) === 0 ? '尖角（直角）' : `圆角 R${w.corner != null ? w.corner : 10}`}${(w.corners && Object.keys(w.corners).length) ? ` · ${Object.keys(w.corners).length} 点单设` : ''}</span></div>
    <div class="seg">${[0, 6, 10, 16, 24].map(v => `<button data-corner="${v}" class="${(ptSel == null ? ((w.corner != null ? w.corner : 10) === v) : (wireCornerAt(w, ptSel) === v))}" title="${v === 0 ? '尖角' : '圆角半径 ' + v}">${v === 0 ? '尖' : 'R' + v}</button>`).join('')}</div>
    <div class="seg"><label class="num">自定义 R<input type="number" data-crin min="0" max="40" step="1" value="${ptSel == null ? (w.corner != null ? w.corner : 10) : wireCornerAt(w, ptSel)}" title="可以填任意半径（0~40），改的是${ptSel == null ? '整条线' : '当前选中的这个折点'}"></label></div>
    ${ptSel != null ? `<div class="kv"><span class="k">本点</span><span class="v">第 ${ptSel + 1} 个折点：${wireCornerAt(w, ptSel) === 0 ? '尖角' : 'R' + wireCornerAt(w, ptSel)}（其余点跟整线 ${(w.corner != null ? w.corner : 10) === 0 ? '尖角' : 'R' + (w.corner != null ? w.corner : 10)}）</span></div>
      <div class="seg"><button data-ptcorner="reset" title="这个点恢复跟整线圆角走">本点跟整线</button></div>` : ''}
    <div class="seg">${ROUTE_SHORT.map((n, k) => `<button data-route="${k}" class="${k === r && !(w.pts || []).length ? 'on' : ''}" title="${ROUTE_NAMES[k]}">${n}</button>`).join('')}</div>
    <div class="seg"><button data-wlock="${w.lock ? 0 : 1}" class="${w.lock ? 'on' : ''}" title="锁定后这条线的形状不再随器材移动，自动避障也会跳过它">${w.lock ? '🔒 已锁定走向（点击解除）' : '🔓 锁定走向'}</button></div>
    <div class="kv"><span class="k">跳弧半径</span><span class="v">R${wireHopR(w)} · ${w.hopR != null ? '单独设' : '默认'}</span></div>
    <div class="seg">${[4, 6, 10, 14].map(v => `<button data-hopr="${v}" class="${wireHopR(w) === v ? 'on' : ''}" title="跨过别的导线时鼓包的半径 ${v}">R${v}</button>`).join('')}
      <label class="num">自定义<input type="number" data-hoprin min="2" max="20" step="1" value="${wireHopR(w)}" title="鼓包半径可以填任意值（2~20）"></label></div>
    <div class="seg"><button data-hopside="1" class="${wireHopSide(w) ? 'on' : ''}" title="整条线默认：弧朝前进方向的右侧鼓（顺时针）；单独设过的交点不受影响">整线 ↻</button>
      <button data-hopside="0" class="${wireHopSide(w) ? '' : 'on'}" title="整条线默认：弧朝前进方向的左侧鼓（逆时针）；单独设过的交点不受影响">整线 ↺</button></div>
    ${hopRow(i)}
    <div class="insp-actions"><button class="btn sm" data-act="wroute">自动避障（绕开器材）</button>
      <button class="btn sm" data-act="wclear">清空折点（回自动走向）</button></div>
    <div class="hint-box">导线选中时每段中点有青色「＋」：点住拖出即加折点；拖圆柄改形状、双击圆柄删折点。拖动折点时默认吸附成正交，<b>Shift</b> 拖是自由斜线。折点是跟着器材走的：移动器材或整组，导线形状一起跟。</div>
    <div class="insp-actions"><button class="btn sm danger" data-act="delwire">删除该导线</button></div>`;
  box.querySelector('[data-act="close"]').onclick = () => { P.selWire = null; P.selPt = null; renderPhy(); renderPhyInspector(); };
  box.querySelector('[data-act="wroute"]').onclick = () => {
    const n = wireAutoRoute(w);
    if (n == null) { toast('这条导线暂时绕不开：器材把路堵死了，移一移再试'); return; }
    renderPhy(); renderPhyInspector();
    setStatus2(n ? `已自动避障布线（${n} 个折点，绕开器材）` : '两端之间没有障碍，直接连直线', true);
  };
  box.querySelector('[data-act="wclear"]').onclick = () => {
    if (wireClearPoints(w)) { renderPhy(); renderPhyInspector(); setStatus2('已清空折点，回到自动走向', true); }
    else toast('这条导线没有折点');
  };
  box.querySelector('[data-act="delwire"]').onclick = () => {
    wireDrop(i); P.selWire = null; P.selPt = null;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector(); toast('已删除该导线');
  };
  box.querySelectorAll('[data-route]').forEach(b => b.onclick = () => {
    wireClearPoints(w);
    w.route = +b.dataset.route;
    renderPhy(); renderPhyInspector();
    setStatus2(`导线走向改为「${ROUTE_NAMES[w.route]}」`, true);
  });
  box.querySelectorAll('[data-corner]').forEach(b => b.onclick = () => {
    const v = +b.dataset.corner;
    if (ptSel != null) {
      wireSetCornerAt(w, ptSel, v);
      renderPhy(); renderPhyInspector();
      setStatus2(`第 ${ptSel + 1} 个折点改成${v ? '圆角 R' + v : '尖角（直角）'}（其余点仍跟整线）`, true);
      return;
    }
    w.corner = v;
    renderPhy(); renderPhyInspector();
    setStatus2(w.corner ? `拐角改成圆角 R${w.corner}` : '拐角改成尖角（直角）', true);
  });
  box.querySelectorAll('[data-ptcorner]').forEach(b => b.onclick = () => {
    wireSetCornerAt(w, ptSel, null);
    renderPhy(); renderPhyInspector();
    setStatus2(`第 ${ptSel + 1} 个折点恢复跟整线圆角走`, true);
  });
  /* 圆角半径可以填任意数值（0 就是尖角），选中折点时只改那一点 */
  box.querySelectorAll('[data-crin]').forEach(inp => inp.onchange = () => {
    const v = clamp(Math.round(+inp.value || 0), 0, 40);
    if (ptSel != null) {
      wireSetCornerAt(w, ptSel, v);
      renderPhy(); renderPhyInspector();
      setStatus2(`第 ${ptSel + 1} 个折点改成${v ? '圆角 R' + v : '尖角（直角）'}`, true);
      return;
    }
    w.corner = v;
    renderPhy(); renderPhyInspector();
    setStatus2(v ? `整条线的拐角改成圆角 R${v}` : '整条线的拐角改成尖角（直角）', true);
  });
  /* 跳弧半径：档位或任意数值，都记在 w.hopR（等于默认值就清掉，保持数据干净） */
  const setHopR = v => {
    const r = clamp(Math.round(v), 2, 20);
    if (r === 6) delete w.hopR; else w.hopR = r;
    renderPhy(); renderPhyInspector();
    setStatus2(`这条线跨过别的导线时鼓包半径改为 R${r}`, true);
  };
  box.querySelectorAll('[data-hopr]').forEach(b => b.onclick = () => setHopR(+b.dataset.hopr));
  box.querySelectorAll('[data-hoprin]').forEach(inp => inp.onchange = () => setHopR(+inp.value || 6));
  /* 弧向前进方向的哪一侧鼓：换一边等于把弧翻个面 */
  box.querySelectorAll('[data-hopside]').forEach(b => b.onclick = () => {
    const v = b.dataset.hopside === '1' ? 1 : 0;
    if (v === 1) delete w.hopSide; else w.hopSide = 0;
    renderPhy(); renderPhyInspector();
    setStatus2(v ? '跳弧改成顺时针方向鼓（弧向 ↻）' : '跳弧改成逆时针方向鼓（弧向 ↺）', true);
  });
  box.querySelectorAll('[data-hopsideat]').forEach(b => b.onclick = () => {
    const k = b.dataset.hopsideat, v = b.dataset.sideat === '1' ? 1 : 0;
    const base = (w.hopSide != null ? w.hopSide : 1) ? 1 : 0;
    w.hopSideAt = w.hopSideAt || {};
    if (v === base) delete w.hopSideAt[k]; else w.hopSideAt[k] = v;
    if (!Object.keys(w.hopSideAt).length) delete w.hopSideAt;
    renderPhy(); renderPhyInspector();
    setStatus2(v ? '这一处交叉单独改成顺时针鼓' : '这一处交叉单独改成逆时针鼓', true);
  });
  box.querySelectorAll('[data-sideat-reset]').forEach(b => b.onclick = () => {
    const k = b.dataset.sideatReset;
    if (w.hopSideAt) { delete w.hopSideAt[k]; if (!Object.keys(w.hopSideAt).length) delete w.hopSideAt; }
    renderPhy(); renderPhyInspector();
    setStatus2('这一处交叉的弧向恢复跟整线默认', true);
  });
  box.querySelectorAll('[data-hopflip]').forEach(b => b.onclick = () => {
    const m = String(b.dataset.hopflip).match(/^(\d+)>(\d+)(?:#(\d+))?$/);
    if (!m) return;
    const who = wireHopToggle(+m[1], +m[2], m[3] == null ? null : +m[3]);
    renderPhy(); renderPhyInspector();
    setStatus2(`交叉处改由导线 #${who + 1} 鼓包跨过`, true);
  });
  box.querySelectorAll('[data-wlock]').forEach(b => b.onclick = () => {
    const on = b.dataset.wlock === '1';
    const now = wireLock(w, on);
    if (now == null) { toast('这条导线两端已不通，无法锁定'); return; }
    renderPhy(); renderPhyInspector();
    setStatus2(now
      ? '已锁定走向：这条线不再随器材移动，自动避障也会跳过它'
      : '已解除锁定：折点重新跟着器材走', true);
  });
}

/* 框选矩形：直接叠在 SVG 上，不参与电路，松手即消失 */
function drawMarq(svg, m) {
  let r = svg.querySelector('.marq');
  if (!r) {
    r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('class', 'marq');
    svg.appendChild(r);
  }
  r.setAttribute('x', Math.min(m.x0, m.x1).toFixed(1));
  r.setAttribute('y', Math.min(m.y0, m.y1).toFixed(1));
  r.setAttribute('width', Math.abs(m.x1 - m.x0).toFixed(1));
  r.setAttribute('height', Math.abs(m.y1 - m.y0).toFixed(1));
  r.setAttribute('rx', '4');
}

/* 多选（框选）属性卡：成组 / 批量旋转镜像 / 批量复制 / 批量删除 */
function renderMultiInspector(box) {
  const ps = selList();
  if (ps.length < 2) { box.classList.remove('on'); box.innerHTML = ''; return; }
  const b = selBox(ps);
  const names = {};
  ps.forEach(p => { names[PARTS[p.type].name] = (names[PARTS[p.type].name] || 0) + 1; });
  const summary = Object.keys(names).map(n => `${n}×${names[n]}`).join('、');
  box.classList.add('on');
  box.innerHTML = `
    <div class="insp-title"><span class="k">已选 ${ps.length} 个元件</span><span class="b">框选</span>
      <button class="x" data-multi="clear">✕</button></div>
    <div class="kv"><span class="k">包含</span><span class="v">${summary}</span></div>
    <div class="kv"><span class="k">选区范围</span><span class="v">${Math.round(b.w)} × ${Math.round(b.h)} 单位</span></div>
    <div class="seg wrap"><button data-multi="group" title="把这 ${ps.length} 个元件合成一个新分组">合成分组</button>
      <button data-multi="rot" title="绕选区中心旋转 90°（快捷键 R）">批量旋转</button>
      <button data-multi="mir" title="绕选区竖直中线左右镜像（快捷键 M）">批量镜像</button>
      <button data-multi="dup">批量复制</button>
      <button data-multi="del" class="danger" title="连同两端都被选中的导线一起删除（Del）">批量删除</button></div>
    <div class="hint-box">框选：按住 <b>Shift</b> 在空白处拖出一个框，框到的元件全部选中。批量旋转 / 镜像按<b>整个选区的包围盒</b>算，不改电学参数。</div>`;
  box.querySelectorAll('[data-multi]').forEach(btn => btn.addEventListener('click', () => {
    const act = btn.dataset.multi;
    if (act === 'clear') { P.selMulti = []; renderPhy(); renderPhyInspector(); return; }
    if (act === 'group') {
      const g = groupFromParts(ps);
      P.selMulti = []; P.sel = ps[0] ? ps[0].id : null;
      renderPhy(); renderPhyInspector();
      setStatus2(g ? `已把 ${ps.length} 个元件合成 ${g.name}（拖动任一成员整组跟随）` : '至少需要 2 个元件才能成组', true);
      return;
    }
    if (act === 'rot' || act === 'mir') {
      const n = act === 'rot' ? selRotate(ps) : selMirror(ps);
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(`已对 ${n} 个元件批量${act === 'rot' ? '旋转 90°' : '左右镜像'}`, true);
      return;
    }
    if (act === 'dup') {
      const adds = [];
      ps.forEach(src => { const c = clonePartObj(src, 40, 40); P.parts.push(c); adds.push(c.id); });
      P.selMulti = adds; P.sel = null;
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(`已批量复制 ${adds.length} 个元件（含在偏移处，导线不复制）`, true);
      return;
    }
    if (act === 'del') {
      const n = selDelete(ps);
      P.res = solveCircuit(); renderPhy(); renderPhyInspector();
      setStatus2(`已批量删除 ${n} 个元件（两端都在选区内的导线一并删除）`, true);
    }
  }));
}

function renderPhyInspector() {
  const box = $('#phy-inspector');
  if (P.selWire != null && P.wires[P.selWire]) return renderWireInspector(box);
  if ((P.selMulti || []).length >= 2 && P.sel === null) return renderMultiInspector(box);
  if (P.sel === null) { box.classList.remove('on'); box.innerHTML = ''; return; }
  const p = P.parts.find(x => x.id === P.sel);
  if (!p) { box.classList.remove('on'); box.innerHTML = ''; return; }
  const d = PARTS[p.type];
  const br = (P.res && P.res.branch[p.id]) || { I: 0, U: 0, P: 0 };
  let ctrl = '';
  if (p.type === 'battery') {
    const E = p.props.voltage, rint = p.props.r || 0;
    const I = Math.abs(br.I), Uterm = P.res && P.res.ok ? (P.res.battU || E) : E;
    ctrl = `<div class="slider-row"><label>电动势 E <b>${E.toFixed(1)} V</b></label>
      <input type="range" min="1.5" max="12" step="0.5" value="${E}" data-k="voltage"></div>
      <div class="slider-row"><label>内阻 r <b>${rint.toFixed(1)} Ω</b></label>
      <input type="range" min="0" max="5" step="0.1" value="${rint}" data-k="r"></div>
      <div class="kv"><span class="k">路端电压 U</span><span class="v" id="bat-u">${Uterm.toFixed(2)} V</span></div>
      <div class="kv"><span class="k">内阻压降 Ir</span><span class="v" id="bat-ir">${(I * rint).toFixed(2)} V</span></div>
      <div class="kv"><span class="k">输出功率 P=UI</span><span class="v" id="bat-pout">${(Uterm * I).toFixed(2)} W</span></div>
      <div class="kv"><span class="k">内耗功率 I²r</span><span class="v" id="bat-pin">${(I * I * rint).toFixed(2)} W</span></div>
      <div class="hint-box">真实电池有内阻：电流越大，内阻上分掉的电压 Ir 越多，<b>路端电压 U = E − Ir</b> 越低。把内阻拖到 0 就是理想电源。</div>`;
  } else if (p.type === 'acsource') {
    const U = p.props.rms, f = p.props.freq || 50, rint = p.props.r || 0;
    const Um = U * Math.SQRT2;
    ctrl = `<div class="slider-row"><label>有效值 U <b>${U.toFixed(1)} V~</b></label>
      <input type="range" min="1.5" max="12" step="0.5" value="${U}" data-k="rms"></div>
      <div class="slider-row"><label>频率 f <b>${f} Hz</b></label>
      <input type="range" min="10" max="100" step="10" value="${f}" data-k="freq"></div>
      <div class="slider-row"><label>内阻 r <b>${rint.toFixed(1)} Ω</b></label>
      <input type="range" min="0" max="5" step="0.1" value="${rint}" data-k="r"></div>
      <div class="kv"><span class="k">峰值 Uₘ = √2·U</span><span class="v">${Um.toFixed(2)} V</span></div>
      <div class="kv"><span class="k">有效值 U</span><span class="v">${U.toFixed(2)} V</span></div>
      <div class="kv"><span class="k">周期 T = 1/f</span><span class="v">${(1000 / f).toFixed(1)} ms</span></div>
      <div class="hint-box">交流电源输出<b>正弦交流电</b>：电压、电流的大小和方向都在周期性变化，但用多用电表<b>交流挡</b>测出来的都是<b>有效值</b>（与同值直流发热效果相同）。课本上的 220 V 也是有效值，峰值约 311 V。</div>`;
  } else if (p.type === 'switch') {
    ctrl = `<div class="seg"><button data-set="on" class="${p.props.closed ? 'on' : ''}">闭合</button><button data-set="off" class="${p.props.closed ? '' : 'on'}">断开</button></div>
      <div class="kv"><span class="k">当前状态</span><span class="v" style="color:${p.props.closed ? '#15a05a' : '#c1761a'}">${p.props.closed ? '闭合（通路）' : '断开（断路）'}</span></div>
      <div class="hint-box">开关用来<b>控制电路通断</b>：闭合时电流通过，断开时电路中断、所有用电器都不工作。<br>也可以直接点画布上的开关元件来通断。</div>`;
  } else if (p.type === 'spdt') {
    const pos = p.props.pos || 0;
    const In = Math.abs(br.I);
    ctrl = `<div class="kv"><span class="k">刀位</span><span class="v" style="color:${pos ? '#2f8fd0' : '#15a05a'}">公共端接通第 ${pos ? 2 : 1} 掷</span></div>
      <div class="seg"><button data-set="1" class="${pos ? '' : 'on'}">接第 1 掷</button><button data-set="2" class="${pos ? 'on' : ''}">接第 2 掷</button></div>
      <div class="kv"><span class="k">本支路电流</span><span class="v">${fmtI(In)} A</span></div>
      <div class="hint-box">双掷开关是<b>单刀双掷</b>：公共端（下方）只能同时接通上面两个静触点中的<b>一个</b>。<br>所以它常用来：① 在两条支路之间<b>切换</b>（如两灯交替亮）；② 做<b>换向开关</b>改变电动机转向；③ 与另一个双掷开关组成<b>双联开关</b>，两处控制同一盏灯。<br>点画布上的开关也能直接扳动。</div>`;
  } else if (p.type === 'battery2') {
    const cells = p.props.cells || 3;
    const In = P.res ? Math.abs(P.res.battI || 0) : Math.abs(br.I);
    const U = P.res && P.res.ok ? P.res.battU : (p.props.voltage || 0);
    ctrl = `<div class="seg">${[2, 3, 4, 6].map(c => `<button data-cells="${c}" class="${cells === c ? 'on' : ''}">${c} 节</button>`).join('')}</div>
      <div class="kv"><span class="k">电动势 E</span><span class="v">${(p.props.voltage || 0).toFixed(1)} V（每节 1.5 V 串联）</span></div>
      <div class="kv"><span class="k">内阻 r</span><span class="v">${(p.props.r || 0).toFixed(1)} Ω（每节 0.3 Ω）</span></div>
      <div class="kv"><span class="k">路端电压 U</span><span class="v">${U.toFixed(2)} V</span></div>
      <div class="kv"><span class="k">输出电流 I</span><span class="v">${fmtI(In)} A</span></div>
      <div class="kv"><span class="k">内部损耗 P内 = I²r</span><span class="v">${(In * In * (p.props.r || 0)).toFixed(3)} W</span></div>
      <div class="hint-box">电池组是<b>多节干电池串联</b>：电动势相加（每节 1.5 V），内阻也相加（每节约 0.3 Ω）。<br>串联<b>不能</b>提高供电能力太多——电流越大，内阻分掉的电压 I·r 越多，路端电压 U = E − Ir 掉得越明显。</div>`;
  } else if (p.type === 'bulbt') {
    const T = p.props.heatT || 0;
    const rNow = 10 * (1 + 0.008 * Math.max(0, T));
    const Ih = Math.abs(br.I);
    ctrl = `<div class="kv"><span class="k">灯丝温升</span><span class="v" style="color:${T > 20 ? '#c1761a' : '#15a05a'}">${T.toFixed(1)} K（${T.toFixed(0)} ℃）</span></div>
      <div class="kv"><span class="k">冷态电阻 R₀</span><span class="v">10.00 Ω（断开电源时）</span></div>
      <div class="kv"><span class="k">当前灯丝电阻</span><span class="v">${rNow.toFixed(2)} Ω（R = R₀(1+αΔT)）</span></div>
      <div class="kv"><span class="k">通过电流</span><span class="v">${fmtI(Ih)} A</span></div>
      <div class="kv"><span class="k">判断</span><span class="v">${T < 3 ? '冷态（还没热起来）' : (rNow > 11 ? '已发热 · 电阻变大' : '刚通电')}</span></div>
      <div class="insp-actions" style="margin:4px 0 2px"><button class="btn sm" data-act="cool">断电冷却（回到冷态）</button></div>
      <div class="hint-box">钨丝灯泡的灯丝电阻随温度升高而<b>明显变大</b>：冷态约 10 Ω，正常发光时会升到十几二十欧。<br>所以刚闭合开关的一瞬间电流最大，灯丝烧断通常就发生在这一瞬间；接着电流会随灯丝升温而下降。<br>本版按 <b>α = 0.008 /K</b> 的线性温度系数做教学放大，不是真实钨丝 2500 K 量级。</div>`;
  } else if (p.type === 'resistor') {
    ctrl = `<div class="seg">${[5, 10, 20, 100, 1000].map(r => `<button data-r="${r}" class="${p.props.r === r ? 'on' : ''}">${r}Ω</button>`).join('')}</div>
      <div class="hint-box">定值电阻阻值越大，与其他元件串联时分压越多。<br>用<b>伏安法</b>测它时要注意：电流表有内阻（0.1 Ω）、电压表有内阻（3 kΩ），两种接法都会带来系统误差。</div>`;
  } else if (p.type === 'rheostat') {
    ctrl = `<div class="slider-row"><label>接入阻值 <b>${(p.props.rmax * p.props.ratio).toFixed(1)} Ω</b></label>
      <input type="range" min="0" max="1" step="0.02" value="${p.props.ratio}" data-k="ratio"></div>
      <div class="hint-box">滑片向右移动，接入电路的电阻线变长，阻值变大，电路电流变小。</div>`;
  } else if (p.type === 'ammeter' || p.type === 'voltmeter') {
    const isA = p.type === 'ammeter';
    const ranges = isA ? [0.6, 3] : [3, 15];
    const over = Math.abs(br.I) > p.props.range || Math.abs(br.U) > p.props.range;
    const rint = isA ? ((p.props.range || 0.6) <= 0.6 ? 0.1 : 0.02) : 1000 * (p.props.range || 3);
    ctrl = `<div class="seg">${ranges.map(r => `<button data-range="${r}" class="${p.props.range === r ? 'on' : ''}">0~${r}${isA ? 'A' : 'V'}</button>`).join('')}</div>
      <div class="kv"><span class="k">当前量程内阻</span><span class="v">${isA ? rint.toFixed(2) + ' Ω' : (rint / 1000).toFixed(0) + ' kΩ（1 kΩ/V）'}</span></div>
      <div class="hint-box">电表左侧是<b>量程接线柱</b>：导线接在 ${ranges[0]}${isA ? 'A' : 'V'} 柱上就是小量程，接在 ${ranges[1]}${isA ? 'A' : 'V'} 柱上就是大量程（右侧为公共端）。${isA ? '电流表串联接入电路' : '电压表并联在被测元件两端'}。<br>被测值超过量程会显示“超量程”，应换用 ${ranges[1]}${isA ? 'A' : 'V'} 接线柱。${over ? '<br><b style="color:#ff9a92">当前已超量程，请换大量程接线柱。</b>' : ''}<br>${isA ? '电流表有内阻，串进电路会分掉少量电压，使测得的 R = U/I <b>偏大</b>。' : '电压表内阻不是无穷大，并入后会分走少量电流，使测得的 R = U/I <b>偏小</b>。'}</div>`;
  } else if (p.type === 'ohmmeter') {
    const o = (P.res && P.res.ohm) || null;
    const mode = p.props.mode || 'ohm';
    const mult = p.props.mult || 1;
    const zeroed = p.props.zeroedAt === mult;
    const pos = o ? clamp(o.pos, 0, 1) : 0;
    const modeBar = `<div class="seg">${[['ohm', '欧姆挡'], ['dcv', '直流电压'], ['dca', '直流电流'], ['acv', '交流电压'], ['cont', '通断'], ['hfe', 'hFE']]
      .map(([m, t]) => `<button data-mode="${m}" class="${mode === m ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    const jr = p.props.jackR || 'v';
    const jackBar = `<div class="kv"><span class="k">红表笔插孔</span><span class="v" style="color:${jr === 'v' ? '#15a05a' : '#c1761a'}">${jr === 'v' ? 'VΩ 孔' : 'A 孔'}</span></div>
      <div class="seg"><button data-jack="v" class="${jr === 'v' ? 'on' : ''}">插 VΩ 孔</button><button data-jack="a" class="${jr === 'a' ? 'on' : ''}">插 A 孔</button></div>
      ${(jr === 'a' && mode !== 'dca') || (jr === 'v' && mode === 'dca') ? `<div class="warn-box">表笔插孔与挡位不匹配：${jr === 'a' ? 'A 孔内只有 0.05 Ω 分流器，测电压/电阻相当于把表笔直接短接' : 'VΩ 孔内是 20 kΩ/V 的高阻，测电流时电流几乎通不过'}。</div>` : ''}
      <div class="hint-box" style="margin-bottom:6px">${getJackHint(jr, mode)}</div>`;
    const polRev = !!p.props.polRev;
    const fuseOk = p.props.fuseOk !== 0;
    const extraBar = `<div class="kv"><span class="k">红黑表笔</span><span class="v" style="color:${polRev ? '#c1761a' : '#15a05a'}">${polRev ? '已对调（红笔接低电位）' : '正常（红笔接高电位）'}</span></div>
      <div class="seg"><button data-pol="0" class="${!polRev ? 'on' : ''}">红笔接正</button><button data-pol="1" class="${polRev ? 'on' : ''}">红黑表笔对调</button></div>
      <div class="kv"><span class="k">A 孔保险丝 0.5 A</span><span class="v" style="color:${fuseOk ? '#15a05a' : '#e0554d'}">${fuseOk ? '完好' : '已烧断'}</span></div>
      ${fuseOk ? '' : '<div class="insp-actions" style="margin:4px 0 2px"><button class="btn sm" data-act="fuse">更换保险丝</button></div><div class="warn-box">保险丝已烧断：A 孔支路断路，所有电流挡（以及 A 孔测电压）读数都无效，必须先换保险丝。</div>'}
      ${polRev ? '<div class="warn-box">表笔已对调：直流挡指针会<b>反向偏转</b>（交流挡不受影响），读数带负号。</div>' : ''}`;
    const mech = p.props.mechErr || 0;
    const mechBox = `<div class="kv"><span class="k">机械零位</span><span class="v" style="color:${Math.abs(mech) < 0.005 ? '#15a05a' : '#c1761a'}">${Math.abs(mech) < 0.005 ? '已校到 0 位' : '偏离 ' + (mech * 100).toFixed(0) + '%'}</span></div>
      ${Math.abs(mech) < 0.005 ? '' : '<div class="insp-actions" style="margin:4px 0 2px"><button class="btn sm" data-act="mech">转动零位螺丝 · 校零</button></div><div class="warn-box">使用前必须先做<b>机械调零</b>：指针不在左端 0 位，所有挡位读数都会整体偏移。</div>'}`;
    let ctrl2 = '';
    if (mode === 'ohm') {
      const readTxt = !o || !o.connected ? '未接通'
        : (o.read == null ? '∞（开路）' : o.read.toFixed(2) + ' Ω');
      ctrl2 = `${modeBar}${extraBar}
        <div class="seg">${[1, 10, 100].map(m => `<button data-mult="${m}" class="${mult === m ? 'on' : ''}">×${m}</button>`).join('')}</div>
        ${mechBox}
        <div class="kv"><span class="k">指针位置</span><span class="v">${Math.round(pos * 100)}%（0 在右）</span></div>
        <div class="kv"><span class="k">读数 R</span><span class="v">${readTxt}</span></div>
        <div class="kv"><span class="k">调零状态</span><span class="v" style="color:${zeroed ? '#15a05a' : '#c1761a'}">${zeroed ? '已调零' : '未调零'}</span></div>
        <div class="kv"><span class="k">该挡中值</span><span class="v">${15 * mult} Ω</span></div>
        ${o && o.live ? '<div class="warn-box">被测电阻<b>带电</b>，读数无效——必须先断开电源再测电阻。</div>' : ''}
        ${o && o.invalid ? '<div class="warn-box">两端接的是电源或电表，欧姆挡不能测带电元件。</div>' : ''}
        ${o && o.shorted && !zeroed ? '<div class="warn-box">两表笔已短接但指针未到 0 位，需转动调零旋钮（点下面按钮）。</div>' : ''}
        ${o && o.band === 'low' && !o.shorted ? '<div class="warn-box">指针挤在右端，应换<b>小倍率</b>挡（先换挡，再重新调零）。</div>' : ''}
        ${o && o.band === 'high' && !o.shorted ? '<div class="warn-box">指针挤在左端（读数太大），应换<b>大倍率</b>挡。</div>' : ''}
        <div class="insp-actions" style="margin:4px 0 2px"><button class="btn sm" data-act="zero">短接表笔 · 调零</button></div>
        <div class="hint-box">欧姆挡刻度是<b>反的且不均匀</b>：右端 0 Ω、左端 ∞。每次换挡都要重新短接调零。<br>测电阻前必须<b>把被测电阻与电源断开</b>，否则读数不准、表头受损。</div>`;
    } else if (mode === 'dcv') {
      const U = o ? o.U : 0, over = o && o.over;
      ctrl2 = `${modeBar}${extraBar}
        <div class="seg">${[10, 2.5].map(v => `<button data-dcv="${v}" class="${(p.props.dcv || 10) === v ? 'on' : ''}">${v} V</button>`).join('')}</div>
        ${mechBox}
        <div class="kv"><span class="k">读数 U</span><span class="v" style="color:${o && o.fuse ? '#e0554d' : over ? '#e0554d' : ''}">${o && o.fuse ? '保险断 · 无读数' : o ? U.toFixed(2) + ' V' : '—'}</span></div>
        <div class="kv"><span class="k">指针位置</span><span class="v">${Math.round(pos * 100)}%</span></div>
        <div class="kv"><span class="k">该挡内阻</span><span class="v">${((p.props.dcv || 10) * 20).toFixed(0)} kΩ（20 kΩ/V）</span></div>
        ${over ? '<div class="warn-box">超量程！应立即改接 <b>10 V</b>（或更高）挡再测。</div>' : ''}
        ${o && o.miswire === 'series' ? '<div class="warn-box">电压挡内阻极大，<b>不能串联</b>在电路里——请把表笔<b>并联</b>在被测元件两端。</div>' : ''}
        ${o && o.miswire === 'shunt' ? '<div class="warn-box">表笔两端等电位（被导线短接），读数近 0，请并到要测的元件两端。</div>' : ''}
        <div class="hint-box">直流电压挡：<b>并联</b>在被测元件两端，红笔接高电位。<br>量程越小内阻越低、对电路影响越大，但指针偏转更明显。</div>`;
    } else if (mode === 'acv') {
      const U = o ? o.U : 0, over = o && o.over;
      const acSrc = P.parts.find(x => x.type === 'acsource');
      const Umv = acSrc ? (acSrc.props.rms * Math.SQRT2) : 0;
      ctrl2 = `${modeBar}${extraBar}
        <div class="seg">${[10, 250].map(v => `<button data-acv="${v}" class="${(p.props.acv || 10) === v ? 'on' : ''}">${v} V~</button>`).join('')}</div>
        ${mechBox}
        <div class="kv"><span class="k">读数 U（有效值）</span><span class="v" style="color:${o && o.fuse ? '#e0554d' : over ? '#e0554d' : ''}">${o && o.fuse ? '保险断 · 无读数' : o ? U.toFixed(2) + ' V' : '—'}</span></div>
        <div class="kv"><span class="k">指针位置</span><span class="v">${Math.round(pos * 100)}%</span></div>
        <div class="kv"><span class="k">该挡内阻</span><span class="v">${((p.props.acv || 10) * 20).toFixed(0)} kΩ（20 kΩ/V）</span></div>
        ${acSrc ? `<div class="kv"><span class="k">电源峰值 Uₘ</span><span class="v">${Umv.toFixed(2)} V = √2 · U</span></div>` : ''}
        ${over ? '<div class="warn-box">超量程！应立即改接 <b>250 V~</b> 挡再测。</div>' : ''}
        ${o && o.miswire === 'series' ? '<div class="warn-box">交流电压挡同样<b>不能串联</b>——请把表笔<b>并联</b>在被测元件两端。</div>' : ''}
        <div class="hint-box">交流电压挡读的是<b>有效值</b>，与直流挡一样<b>并联</b>测量。<br>读数 × √2 ≈ 电压峰值 Uₘ；家用电 220 V 指的是有效值，峰值约 311 V。</div>`;
    } else if (mode === 'cont') {
      const beep = o && o.beep;
      const rx = o && o.rx;
      ctrl2 = `${modeBar}${extraBar}
        ${mechBox}
        <div class="kv"><span class="k">测量结果</span><span class="v" style="color:${beep ? '#15a05a' : '#c1761a'}">${!o || !o.connected ? '未接通' : beep ? '导通（蜂鸣）' : '不通（OL）'}</span></div>
        <div class="kv"><span class="k">所测电阻</span><span class="v">${rx == null ? '—' : rx >= 1e6 ? '∞（断路）' : rx >= 1000 ? (rx / 1000).toFixed(1) + ' kΩ' : rx.toFixed(1) + ' Ω'}</span></div>
        <div class="kv"><span class="k">判断阈值</span><span class="v">≤ 10 Ω 判导通</span></div>
        ${o && o.live ? '<div class="warn-box">被测部分<b>带电</b>，通断挡不能带电测量。</div>' : ''}
        <div class="hint-box">通断挡用来快速查<b>断线、虚接、灯丝断没断</b>：导通时发声、指针摆到右端。<br>测量前同样要<b>断开电源</b>。</div>`;
    } else if (mode === 'hfe') {
      const tube = P.parts.find(x => x.id === (p.props.hfeId || 0) && x.type === 'transistor');
      const pol = p.props.hfePol || 'npn';
      const beta = o && o.beta != null ? o.beta : null;
      ctrl2 = `${modeBar}${extraBar}
        <div class="kv"><span class="k">插座状态</span><span class="v" style="color:${tube ? '#7a4bd0' : '#c1761a'}">${tube ? `已插入 ${tube.props.pnp ? 'PNP' : 'NPN'} 管（β 标称 ${tube.props.beta}）` : '空'}</span></div>
        <div class="seg"><button data-hfe-pol="npn" class="${pol === 'npn' ? 'on' : ''}">NPN</button><button data-hfe-pol="pnp" class="${pol === 'pnp' ? 'on' : ''}">PNP</button></div>
        <div class="kv"><span class="k">读数 hFE</span><span class="v" style="color:${beta ? '#7a4bd0' : '#c1761a'}">${beta == null ? '—' : (o.wired || o.polErr ? '0（无效）' : String(beta))}</span></div>
        <div class="kv"><span class="k">基极电流 I_B</span><span class="v">10 µA（表内恒流源）</span></div>
        <div class="kv"><span class="k">集电极电流 I_C</span><span class="v">${o && o.ic ? o.ic.toFixed(2) + ' mA' : '—'}</span></div>
        <div class="kv"><span class="k">放大倍数</span><span class="v">hFE = I_C / I_B</span></div>
        ${o && o.wired ? '<div class="warn-box">这个三极管还接在电路上。<b>必须先把它从电路里拆下来</b>（拔掉三根导线），再接进 hFE 插座，否则外电路会分走电流、读数偏小。</div>' : ''}
        ${o && o.polErr ? '<div class="warn-box">插座旁的 <b>NPN/PNP</b> 开关与管型不符，表头指针不动、读数为 0。按管型拨到位再读。</div>' : ''}
        <div class="insp-actions" style="margin:4px 0 2px">
          <button class="btn sm" data-act="hfe-in">${tube ? '取出三极管' : '把三极管插入插座'}</button>
        </div>
        <div class="hint-box">hFE 挡测的是三极管的<b>直流电流放大倍数</b> β = I_C / I_B。<br>表内给基极注入固定的小电流（10 µA），再测集电极电流，两者之比就是 β。<br>测量时三极管必须<b>脱离电路</b>，并按管型拨对 NPN/PNP 开关。</div>`;
    } else {
      ctrl2 = `${modeBar}${extraBar}
        <div class="seg">${[0.6, 3].map(v => `<button data-dca="${v}" class="${(p.props.dca || 0.6) === v ? 'on' : ''}">${v} A</button>`).join('')}</div>
        ${mechBox}
        <div class="kv"><span class="k">读数 I</span><span class="v" style="color:${o && o.fuse ? '#e0554d' : over ? '#e0554d' : ''}">${o && o.fuse ? '保险断 · 无读数' : o ? I.toFixed(3) + ' A' : '—'}</span></div>
        <div class="kv"><span class="k">指针位置</span><span class="v">${Math.round(pos * 100)}%</span></div>
        <div class="kv"><span class="k">该挡内阻</span><span class="v">0.05 Ω（很小）</span></div>
        ${over ? '<div class="warn-box">超量程！应换 <b>3 A</b> 挡，否则表头会被打坏。</div>' : ''}
        ${o && o.miswire === 'parallel' ? '<div class="warn-box">电流挡内阻只有 0.05 Ω，<b>直接并到电源两端就是短路</b>——必须<b>串联</b>在电路里。</div>' : ''}
        <div class="hint-box">直流电流挡：<b>串联</b>在电路中，让电流从红笔流入。<br>内阻极小，一旦并联在电源两端会造成短路大电流。</div>`;
    }
    ctrl = ctrl2 + (mode === 'hfe' ? '' : jackBar);
  } else if (p.type === 'transistor') {
    const o = P.res && P.res.ohm;
    const used = o && o.mode === 'hfe' && o.tubeId === p.id;
    ctrl = `<div class="seg">
        <button data-set="npn" class="${p.props.pnp ? '' : 'on'}">NPN 型</button>
        <button data-set="pnp" class="${p.props.pnp ? 'on' : ''}">PNP 型</button>
      </div>
      <div class="slider-row"><label>电流放大倍数 β <b>${p.props.beta || 120}</b></label>
        <input type="range" min="20" max="300" step="10" value="${p.props.beta || 120}" data-k="beta"></div>
      <div class="kv"><span class="k">管型</span><span class="v">${p.props.pnp ? 'PNP（锗/硅）' : 'NPN（硅）'}</span></div>
      <div class="kv"><span class="k">hFE 插座</span><span class="v" style="color:${used ? '#7a4bd0' : '#8d9cae'}">${used ? '已插入' : '未插入'}</span></div>
      <div class="hint-box">三极管是<b>电流放大</b>元件：基极一个很小的电流 I_B，就能控制集电极一个大得多的电流 I_C，β = I_C / I_B。<br>本版三极管只用于 <b>hFE 挡测 β</b>，没有做放大电路的动态仿真。</div>`;
  } else if (p.type === 'electromagnet') {
    const I = Math.abs(br.I);
    const pw = clamp(I * (p.props.turns || 150) / 150, 0, 1.6);
    ctrl = `<div class="seg">${[75, 150, 300].map(t => `<button data-turns="${t}" class="${p.props.turns === t ? 'on' : ''}">${t} 匝</button>`).join('')}</div>
      <div class="kv"><span class="k">磁性强弱</span><span class="v">${Math.round(pw * 100)}%</span></div>
      <div class="hint-box">线圈匝数越多、电流越大，磁性越强；断电后磁性消失（电流为零即无磁性）。</div>`;
  } else if (p.type === 'motor') {
    const I = Math.abs(br.I);
    const spd = clamp(I / 0.35, 0, 1.6);
    const dir = (br.I < 0) !== !!p.props.rev ? '反转' : '正转';
    ctrl = `<div class="seg">
        <button data-set="fwd" class="${!p.props.rev ? 'on' : ''}">正常接线</button>
        <button data-set="rev" class="${p.props.rev ? 'on' : ''}">反接电源</button>
      </div>
      <div class="kv"><span class="k">转动方向</span><span class="v">${I > 0.02 ? dir : '停转'}</span></div>
      <div class="kv"><span class="k">转速</span><span class="v">${Math.round(spd * 100)}%</span></div>
      <div class="slider-row"><label>线圈内阻 <b>${(p.props.r || 8).toFixed(1)} Ω</b></label>
        <input type="range" min="2" max="30" step="1" value="${p.props.r || 8}" data-k="r"></div>
      <div class="hint-box">通电线圈在磁场中受力转动，把电能转成机械能。电流越大转速越快；把电源两极反接，线圈受到的力反向，电动机反转。</div>`;
  }
  const gp0 = groupOf(p);
  const gp0All = gp0 ? groupAllParts(gp0).length : 0;
  const gp0Kids = gp0 ? groupChildren(gp0).length : 0;
  const gpPar = gp0 ? groupParentOf(gp0) : null;
  /* 能当父组的：不在本组子树里、也不是当前父组的组 */
  const nestTgt = gp0 ? P.groups.filter(x => x.id !== gp0.id && !groupDesc(gp0).some(y => y.id === x.id) && (gp0.parent || 0) !== x.id) : [];
  const grpHtml = gp0
    ? `<div class="kv"><span class="k">分组</span><span class="v">${gp0.name} · ${gp0All} 个元件</span></div>
       <div class="kv"><span class="k">层级</span><span class="v">第 ${groupDepth(gp0)} 层${gp0Kids ? ` · 含 ${gp0Kids} 个子组` : ''}</span></div>
       ${gpPar ? `<div class="kv"><span class="k">套在</span><span class="v">${groupPath(gpPar)}</span></div>` : ''}
       <div class="grp-rename"><input class="gin" id="grp-name" maxlength="10" value="${gp0.name}" placeholder="组名（最多 10 字）"><button class="btn sm" data-grp="rename">改名</button></div>
       <div class="seg wrap"><button data-grp="rot" title="整组绕组中心旋转 90°">整组旋转</button><button data-grp="mir">整组镜像</button><button data-grp="dup">复制本组</button><button data-grp="out">移出组</button><button data-grp="dis">解散组</button></div>
       ${P.groups.filter(x => x.id !== gp0.id).map(g => `<button class="btn sm" data-grp="merge:${g.id}" title="把本组全部元件并入 ${g.name}（合并成一层，不做多级嵌套）">整组并入 ${g.name}</button>`).join('')}
       ${nestTgt.length ? `<div class="seg wrap nest">${nestTgt.map(g => `<button data-grp="nest:${g.id}" title="把 ${gp0.name} 整个套进 ${g.name}，成为它的子组（多级嵌套）">套进 ${g.name}</button>`).join('')}</div>` : ''}
       ${gpPar ? `<button class="btn sm" data-grp="unnest" title="从 ${gpPar.name} 里提出来，变回顶层组">从 ${gpPar.name} 提出来</button>` : ''}
       <div class="hint-box">同组元件拖动任一个<b>整组跟随</b>，旋转 / 镜像 / 缩放 / 删除（Del）也一起生效（含子组里的元件）。「套进」= 组里再套组，可多层；组框只是标记，不参与电路计算。</div>`
    : `<div class="kv"><span class="k">分组</span><span class="v">未分组</span></div>
       <div class="seg wrap"><button data-grp="new">新建分组</button>${P.groups.map(g => `<button data-grp="join:${g.id}">并入${g.name}</button>`).join('')}</div>
       <div class="hint-box">也可以按住 <b>Shift</b> 单击另一个元件：把它并进当前元件所在的分组（还没有就自动新建）。</div>`;
  box.classList.add('on');
  box.innerHTML = `
    <div class="insp-title"><span class="k">${d.name}</span><span class="b">#${p.id}</span>
      <button class="x" data-act="close">✕</button></div>
    ${ctrl}
    <div class="kv"><span class="k">旋转 / 缩放 / 镜像</span><span class="v">${partRot(p)}° · ${Math.round(partScale(p) * 100)}%${p.mirror ? ' · 已镜像' : ''}</span></div>
    <div class="seg"><button data-tf="rot" title="每次旋转 90°（快捷键 R）">旋转</button><button data-tf="zin">放大</button><button data-tf="zout">缩小</button><button data-tf="mir" title="左右翻转，接线柱跟着翻（快捷键 M）">镜像</button><button data-tf="reset">复位</button></div>
    ${grpHtml}
    ${(p.type === 'battery' || p.type === 'battery2' || p.type === 'acsource' || p.type === 'ohmmeter') ? '' : `<div class="kv"><span class="k">两端电压</span><span class="v">${br.U.toFixed(2)} V</span></div>
    <div class="kv"><span class="k">通过电流</span><span class="v">${fmtI(Math.abs(br.I))} A</span></div>
    <div class="kv"><span class="k">功率 P=UI</span><span class="v">${br.P.toFixed(2)} W</span></div>`}
    ${needEnergy(p.type) ? `
    <div class="kv"><span class="k">消耗电能 W</span><span class="v" id="ei-w">${fmtE(energyOf(p.id).W)}</span></div>
    <div class="kv"><span class="k">发热量 Q=I²Rt</span><span class="v" id="ei-q">${fmtE(energyOf(p.id).Q)}</span></div>
    <div class="kv"><span class="k">导体温升</span><span class="v" id="ei-t">${(p.props.heatT || 0).toFixed(1)} ℃</span></div>` : ''}
    <div class="insp-actions"><button class="btn sm" data-act="dup">复制该元件</button><button class="btn sm danger" data-act="del">删除该元件</button></div>`;
  box.querySelectorAll('input[type=range]').forEach(inp => {
    inp.addEventListener('input', () => {
      p.props[inp.dataset.k] = +inp.value;
      P.res = solveCircuit(); renderPhy();
      const lb = inp.parentElement.querySelector('label b');
      if (inp.dataset.k === 'voltage') lb.textContent = (+inp.value).toFixed(1) + ' V';
      if (inp.dataset.k === 'ratio') lb.textContent = (p.props.rmax * +inp.value).toFixed(1) + ' Ω';
      if (inp.dataset.k === 'r') lb.textContent = (+inp.value).toFixed(1) + ' Ω';
      if (inp.dataset.k === 'beta') lb.textContent = String(+inp.value);
    });
  });
  box.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
    if (p.type === 'motor') p.props.rev = b.dataset.set === 'rev' ? 1 : 0;
    else if (p.type === 'transistor') p.props.pnp = b.dataset.set === 'pnp' ? 1 : 0;
    else if (p.type === 'spdt') p.props.pos = b.dataset.set === '2' ? 1 : 0;
    else p.props.closed = b.dataset.set === 'on';
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-tf]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.tf;
    const gp = groupOf(p);
    if (gp && (k === 'rot' || k === 'mir' || k === 'zin' || k === 'zout')) {
      if (k === 'rot') groupRotate(gp);
      else if (k === 'mir') groupMirror(gp);
      else groupScale(gp, k === 'zin' ? 0.1 : -0.1);
      renderPhy(); renderPhyInspector();
      setStatus2(`已对 ${gp.name} 整组${k === 'rot' ? '旋转 90°' : k === 'mir' ? '左右镜像' : (k === 'zin' ? '放大' : '缩小')}（${groupAllParts(gp).length} 个元件）`, true);
      return;
    }
    if (k === 'rot') p.rot = (partRot(p) + 90) % 360;
    else if (k === 'zin') p.scale = clamp(partScale(p) + 0.1, 0.6, 1.8);
    else if (k === 'zout') p.scale = clamp(partScale(p) - 0.1, 0.6, 1.8);
    else if (k === 'mir') p.mirror = p.mirror ? 0 : 1;
    else { p.rot = 0; p.scale = 1; p.mirror = 0; }
    p.scale = +partScale(p).toFixed(2);
    renderPhy(); renderPhyInspector();
    if (k === 'rot') setStatus2(`已旋转到 ${partRot(p)}°（接线柱跟着转，导线自动重连）`, true);
    if (k === 'mir') setStatus2(p.mirror ? '已左右镜像（接线柱位置随之翻转，电路拓扑不变）' : '已取消镜像', true);
  }));
  box.querySelectorAll('[data-grp]').forEach(b => b.addEventListener('click', () => {
    const act = b.dataset.grp;
    const gp = groupOf(p);
    if (act === 'new') {
      const g = groupNew();
      groupJoin(g, p);
      renderPhy(); renderPhyInspector();
      setStatus2(`已新建 ${g.name}：再选中别的元件点「并入${g.name}」，或按住 Shift 直接单击加入`, true);
    } else if (act.indexOf('join:') === 0) {
      const g = P.groups.find(x => x.id === +act.slice(5));
      if (g) {
        groupJoin(g, p);
        renderPhy(); renderPhyInspector();
        setStatus2(`已并入 ${g.name}（共 ${groupAllParts(g).length} 个元件）`, true);
      }
    } else if (act.indexOf('merge:') === 0 && gp) {
      const tgt = P.groups.find(x => x.id === +act.slice(6));
      if (tgt) {
        const n = groupMerge(gp, tgt);
        renderPhy(); renderPhyInspector();
        setStatus2(`已把 ${gp.name} 的 ${n} 个元件整组并入 ${tgt.name}（现共 ${groupAllParts(tgt).length} 个元件）`, true);
      }
    } else if (act.indexOf('nest:') === 0 && gp) {
      const tgt = P.groups.find(x => x.id === +act.slice(5));
      if (tgt) {
        const n = groupNest(gp, tgt);
        if (n < 0) { setStatus2(`不能把 ${gp.name} 套进 ${tgt.name}：那会套成环`, true); return; }
        renderPhy(); renderPhyInspector();
        setStatus2(n ? `已把 ${gp.name} 整套套进 ${tgt.name}（第 ${groupDepth(gp)} 层，共 ${groupAllParts(tgt).length} 个元件）` : `${gp.name} 已经在 ${tgt.name} 里了`, true);
      }
    } else if (act === 'unnest' && gp) {
      const par = groupParentOf(gp);
      if (groupUnnest(gp)) {
        renderPhy(); renderPhyInspector();
        setStatus2(`已把 ${gp.name} 从 ${par ? par.name : '父组'} 里提出来，变回第 ${groupDepth(gp)} 层`, true);
      }
    } else if (act === 'out' && gp) {
      groupLeave(p);
      renderPhy(); renderPhyInspector();
      setStatus2(`已移出 ${gp.name}${P.groups.some(x => x.id === gp.id) ? '' : '（不足 2 个元件，分组自动解散）'}`, true);
    } else if (act === 'dis' && gp) {
      const n = groupDesc(gp).length;
      groupDisband(gp);
      renderPhy(); renderPhyInspector();
      setStatus2(`已解散 ${gp.name}${n > 1 ? `（连 ${n - 1} 个子组一起拆除）` : ''}（元件本身都保留）`, true);
    } else if (act === 'rot' && gp) {
      groupRotate(gp); renderPhy(); renderPhyInspector();
      setStatus2(`已整组旋转 90°（${gp.name}）`, true);
    } else if (act === 'mir' && gp) {
      groupMirror(gp); renderPhy(); renderPhyInspector();
      setStatus2(`已整组左右镜像（${gp.name}）`, true);
    } else if (act === 'dup' && gp) {
      duplicateGroup(gp);
    } else if (act === 'rename' && gp) {
      const inp = box.querySelector('#grp-name');
      const oldName = gp.name;
      const nm = groupRename(gp, inp ? inp.value : '');
      renderPhy(); renderPhyInspector();
      setStatus2(`分组已改名：「${oldName}」→「${nm}」`, true);
    }
  }));
  const gin = box.querySelector('#grp-name');
  if (gin) gin.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const btn = box.querySelector('[data-grp="rename"]');
    if (btn) btn.click();
  });
  box.querySelectorAll('[data-cells]').forEach(b => b.addEventListener('click', () => {
    const c = +b.dataset.cells;
    p.props.cells = c;
    p.props.voltage = +(c * 1.5).toFixed(1);
    p.props.r = +(c * 0.3).toFixed(1);
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2(`电池组改为 ${c} 节串联：电动势 ${(c * 1.5).toFixed(1)} V、内阻 ${(c * 0.3).toFixed(1)} Ω`, true);
  }));
  box.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => {
    p.props.r = +b.dataset.r;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-range]').forEach(b => b.addEventListener('click', () => {
    /* 换量程 = 把导线改接到对应接线柱（真实电表的接法） */
    const want = +b.dataset.range;
    const terms = PARTS[p.type].terms;
    const to = terms.findIndex(t => t.range === want);
    if (to >= 0) {
      P.wires.forEach(w => {
        ['a', 'b'].forEach(k => {
          const s = String(w[k]).split(':');
          if (+s[0] !== p.id) return;
          const t = terms[+s[1]];
          if (t && t.range && t.range !== want) w[k] = p.id + ':' + to;
        });
      });
      P.pending = null;
    }
    p.props.range = want;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    p.props.mode = b.dataset.mode;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    const t = b.dataset.mode === 'ohm' ? '欧姆挡（测电阻前先断电、再短接调零）'
      : b.dataset.mode === 'dcv' ? '直流电压挡：表笔并联在被测元件两端'
      : b.dataset.mode === 'dca' ? '直流电流挡：表笔串联在电路中'
      : b.dataset.mode === 'acv' ? '交流电压挡：并联测量交流电压的有效值'
      : '通断挡：表笔跨接在被查元件两端，导通会蜂鸣';
    setStatus2('已切到' + t, true);
  }));
  box.querySelectorAll('[data-acv]').forEach(b => b.addEventListener('click', () => {
    p.props.acv = +b.dataset.acv;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-dcv]').forEach(b => b.addEventListener('click', () => {
    p.props.dcv = +b.dataset.dcv;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-dca]').forEach(b => b.addEventListener('click', () => {
    p.props.dca = +b.dataset.dca;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-jack]').forEach(b => b.addEventListener('click', () => {
    p.props.jackR = b.dataset.jack;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2(b.dataset.jack === 'a' ? '红表笔已改插 A 孔（只有测电流才插这里）' : '红表笔已改插 VΩ 孔', true);
  }));
  box.querySelectorAll('[data-hfe-pol]').forEach(b => b.addEventListener('click', () => {
    p.props.hfePol = b.dataset.hfePol;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  box.querySelectorAll('[data-mult]').forEach(b => b.addEventListener('click', () => {
    p.props.mult = +b.dataset.mult;   /* 换挡必须重新调零：调零状态按挡位记录 */
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  const zb = box.querySelector('[data-act=zero]');
  if (zb) zb.addEventListener('click', () => {
    const o = P.res && P.res.ohm;
    p.props.zeroedAt = p.props.mult || 1;    /* 调零：把该挡的内阻校准到中值 */
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2((o && o.shorted ? '短接调零完成' : '已调零（注意：调零时表笔应短接）') + `：×${p.props.mult} 挡指针归满偏，可开始测量`, true);
  });
  const mb = box.querySelector('[data-act=mech]');
  if (mb) mb.addEventListener('click', () => {
    p.props.mechErr = 0;                     /* 机械调零：螺丝把指针校到左端 0 位 */
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2('机械调零完成：指针已指在左端 0 位，各挡读数不再整体偏移', true);
  });
  box.querySelectorAll('[data-pol]').forEach(b => b.addEventListener('click', () => {
    p.props.polRev = +b.dataset.pol;         /* 红黑表笔对调：直流挡指针反偏 */
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2(p.props.polRev ? '已对调红黑表笔：直流电压/电流挡指针将反向偏转' : '表笔接法已恢复正常（红笔接高电位）', true);
  }));
  const fb = box.querySelector('[data-act=fuse]');
  if (fb) fb.addEventListener('click', () => {
    p.props.fuseOk = 1;                       /* 换新保险丝：A 孔支路恢复导通 */
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2('已更换 0.5 A 保险丝，电流挡恢复可用', true);
  });
  const cb = box.querySelector('[data-act=cool]');
  if (cb) cb.addEventListener('click', () => {
    p.props.heatT = 0;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
    setStatus2('灯丝已冷却到室温：电阻回到冷态 10 Ω', true);
  });
  const hb = box.querySelector('[data-act=hfe-in]');
  if (hb) hb.addEventListener('click', () => {
    if (p.props.hfeId) { p.props.hfeId = 0; setStatus2('已把三极管从 hFE 插座里取出', true); }
    else {
      const tube = P.parts.find(x => x.type === 'transistor');
      if (!tube) { setStatus2('画布上还没有三极管，请先从右上角元件区拖一个三极管进来', true); return; }
      p.props.hfeId = tube.id;
      p.props.hfePol = tube.props.pnp ? 'pnp' : 'npn';
      setStatus2('三极管已插进 hFE 插座（极性开关已同步到管型），读出 β', true);
    }
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  });
  box.querySelectorAll('[data-turns]').forEach(b => b.addEventListener('click', () => {
    p.props.turns = +b.dataset.turns;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  }));
  const cl = box.querySelector('[data-act=close]');
  if (cl) cl.addEventListener('click', () => { P.sel = null; renderPhy(); renderPhyInspector(); });
  const dup = box.querySelector('[data-act=dup]');
  if (dup) dup.addEventListener('click', () => duplicatePart(p.id));
  const del = box.querySelector('[data-act=del]');
  if (del) del.addEventListener('click', () => {
    P.parts = P.parts.filter(x => x.id !== p.id);
    const deadW = [];
    P.wires.forEach((w, i) => { if (String(w.a).startsWith(p.id + ':') || String(w.b).startsWith(p.id + ':')) deadW.push(i); });
    deadW.sort((a, b) => b - a).forEach(i => wireDrop(i));
    groupPrune();
    P.sel = null;
    P.res = solveCircuit(); renderPhy(); renderPhyInspector();
  });
}


setPhyInspRender(renderPhyInspector);

export { ROUTE_NAMES, drawMarq, hopRow, renderMultiInspector, renderPhyInspector, renderWireInspector };