/* domain/solub.js — 溶解度曲线数据与绘图（KNO₃ / NaCl / Ca(OH)₂）
   v5.94 从 chem/ 下移：纯数据 + 纯字符串输出、零依赖，engine 与 catalog 与 ref
   都要用它，放在学科目录里会让"资料面板/实验库"被迫依赖化学业务层。
   engine.js 借 suAt() 做"降温结晶"，ui/ref.js 用它出「溶解度曲线」标签页。 */

const SU_T = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

/* 单位：g / 100 g 水（初中教材常用数据） */
const SU_DATA = {
  kno3: { n: '硝酸钾 KNO₃', f: 'KNO₃', c: '#6fb0ff', tag: '陡升型',
    d: [13.3, 20.9, 31.6, 45.8, 63.9, 85.5, 110, 138, 169, 202, 246] },
  nacl: { n: '氯化钠 NaCl', f: 'NaCl', c: '#7ed08a', tag: '缓升型',
    d: [35.7, 35.8, 36.0, 36.3, 36.6, 37.0, 37.3, 37.8, 38.4, 39.0, 39.8] },
  caoh2: { n: '氢氧化钙 Ca(OH)₂', f: 'Ca(OH)₂', c: '#e6a75c', tag: '下降型',
    d: [0.185, 0.176, 0.165, 0.153, 0.141, 0.138, 0.116, 0.106, 0.094, 0.085, 0.077] }
};

/* 曲线面板状态：温度、是否打开过、看过哪些温度点（教材实验判分用） */
const SU = { temp: 20, open: false, seen: {}, drawn: 0 };

/** 某温度下的溶解度（g / 100 g 水）：线性插值，温度超出 0~100 ℃ 就夹住 */
function suAt(id, t) {
  const s = SU_DATA[id];
  if (!s) return 0;
  const x = Math.max(0, Math.min(100, +t || 0));
  const i = Math.min(SU_T.length - 2, Math.floor(x / 10));
  const f = (x - SU_T[i]) / (SU_T[i + 1] - SU_T[i]);
  return +(s.d[i] + (s.d[i + 1] - s.d[i]) * f).toFixed(3);
}

/** 该温度下饱和溶液的质量分数（%） */
function suFrac(id, t) {
  const s = suAt(id, t);
  return +(s / (100 + s) * 100).toFixed(1);
}

/* ---------------- 绘图 ---------------- */
const SU_W = 320, SU_H = 200, SU_PL = 34, SU_PR = 10, SU_PT = 12, SU_PB = 24;
const suX = t => SU_PL + (t / 100) * (SU_W - SU_PL - SU_PR);
const suY = g => SU_PT + (1 - Math.min(1, g / 260)) * (SU_H - SU_PT - SU_PB);

/* Ca(OH)₂ 单独开一个小图：它的溶解度只有 0.08~0.19 g，在主图上贴着横轴看不出来 */
const INS = { x: 54, y: 14, w: 122, h: 50, max: 0.2 };
const insX = t => INS.x + (t / 100) * INS.w;
const insY = g => INS.y + INS.h - Math.min(1, g / INS.max) * INS.h;

function suSvg() {
  const gx = [0, 20, 40, 60, 80, 100].map(t =>
    `<line x1="${suX(t).toFixed(1)}" y1="${SU_PT}" x2="${suX(t).toFixed(1)}" y2="${SU_H - SU_PB}" stroke="#22384e" stroke-width=".7"/>` +
    `<text x="${suX(t).toFixed(1)}" y="${SU_H - SU_PB + 11}" font-size="7.5" fill="#7d93a9" text-anchor="middle">${t}</text>`).join('');
  const gy = [0, 50, 100, 150, 200, 250].map(g =>
    `<line x1="${SU_PL}" y1="${suY(g).toFixed(1)}" x2="${SU_W - SU_PR}" y2="${suY(g).toFixed(1)}" stroke="#22384e" stroke-width=".7"/>` +
    `<text x="${SU_PL - 4}" y="${(suY(g) + 3).toFixed(1)}" font-size="7.5" fill="#7d93a9" text-anchor="end">${g}</text>`).join('');
  const line = (id, ins) => {
    const s = SU_DATA[id];
    const pts = SU_T.map((t, i) => `${(ins ? insX(t) : suX(t)).toFixed(1)},${(ins ? insY(s.d[i]) : suY(s.d[i])).toFixed(1)}`);
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="${s.c}" stroke-width="1.8" stroke-linejoin="round"/>`;
  };
  return `<svg viewBox="0 0 ${SU_W} ${SU_H}" class="su-svg">
    ${gx}${gy}
    <line x1="${SU_PL}" y1="${SU_PT}" x2="${SU_PL}" y2="${SU_H - SU_PB}" stroke="#3a5a78" stroke-width="1"/>
    <line x1="${SU_PL}" y1="${SU_H - SU_PB}" x2="${SU_W - SU_PR}" y2="${SU_H - SU_PB}" stroke="#3a5a78" stroke-width="1"/>
    <text x="${SU_W - SU_PR}" y="${SU_H - 3}" font-size="7.5" fill="#7d93a9" text-anchor="end">温度 / ℃</text>
    <text x="3" y="${SU_PT + 6}" font-size="7.5" fill="#7d93a9">g</text>
    ${line('kno3')}${line('nacl')}
    <rect x="${INS.x}" y="${INS.y}" width="${INS.w}" height="${INS.h}" fill="#0d1723" stroke="#22384e" stroke-width=".8" opacity=".92"/>
    ${line('caoh2', true)}
    <text x="${INS.x + INS.w - 4}" y="${INS.y + INS.h - 4}" font-size="7" fill="#e6a75c" text-anchor="end">Ca(OH)₂ 0~0.2 g</text>
    <text x="${INS.x + 2}" y="${INS.y + INS.h + 9}" font-size="6.5" fill="#7d93a9">Ca(OH)₂ 单独放大：越热越溶不下 → 下降型</text>
    <g id="su-mk">
      <line x1="${suX(SU.temp)}" y1="${SU_PT}" x2="${suX(SU.temp)}" y2="${SU_H - SU_PB}" stroke="#e0555b" stroke-width="1" stroke-dasharray="3 2"/>
    </g>
    <text x="${suX(SU.temp) + 3}" y="${SU_PT + 8}" id="su-mkt" font-size="7.5" fill="#e0555b">${SU.temp}℃</text>
  </svg>`;
}

function suRow(id) {
  const s = SU_DATA[id];
  return `<tr data-su="${id}"><td><i style="background:${s.c}"></i>${s.f}</td>
    <td class="su-v">${suAt(id, SU.temp)}</td><td class="su-w">${suFrac(id, SU.temp)}</td>
    <td class="su-tg">${s.tag}</td></tr>`;
}

function suHTML() {
  SU.drawn += 1;
  return `<div class="su-wrap">
    <div class="su-head">溶解度曲线（g / 100 g 水）<span class="su-cur">当前 <b id="su-tv">${SU.temp}</b> ℃</span></div>
    <div class="su-chart">${suSvg()}</div>
    <input class="su-range" id="su-range" type="range" min="0" max="100" step="1" value="${SU.temp}">
    <div class="su-quick">
      ${[0, 20, 40, 60, 80, 100].map(t => `<button data-su-t="${t}">${t} ℃</button>`).join('')}
    </div>
    <table class="su-tab"><thead><tr><th>物质</th><th>溶解度</th><th>饱和溶液 ω</th><th>类型</th></tr></thead>
      <tbody>${['kno3', 'nacl', 'caoh2'].map(suRow).join('')}</tbody></table>
    <div class="su-note">
      <b>读图要点</b>：① 曲线上的点 = 该温度下的<b>饱和</b>溶液；② 曲线以上是过饱和（会析出晶体），以下是<b>不饱和</b>；
      ③ KNO₃ 陡升 → 用<b>降温结晶</b>；NaCl 缓升 → 用<b>蒸发结晶</b>；Ca(OH)₂ 下降 → 升温反而析出。
    </div>
  </div>`;
}

/** 只刷新读数，不重建整个面板（拖动滑块时不丢焦点） */
function suPaintPanel(host) {
  const box = host || document.getElementById('kb-body');
  if (!box) return;
  const mk = box.querySelector('#su-mk line');
  if (mk) { mk.setAttribute('x1', suX(SU.temp).toFixed(1)); mk.setAttribute('x2', suX(SU.temp).toFixed(1)); }
  const mt = box.querySelector('#su-mkt');
  if (mt) { mt.textContent = SU.temp + '℃'; mt.setAttribute('x', (suX(SU.temp) + 3).toFixed(1)); }
  const tv = box.querySelector('#su-tv');
  if (tv) tv.textContent = SU.temp;
  ['kno3', 'nacl', 'caoh2'].forEach(id => {
    const tr = box.querySelector(`tr[data-su="${id}"]`);
    if (!tr) return;
    tr.querySelector('.su-v').textContent = suAt(id, SU.temp);
    tr.querySelector('.su-w').textContent = suFrac(id, SU.temp);
  });
}

/** 设定温度并刷新（自动记住"看过哪些温度"供教材实验判分） */
function suSetTemp(t, host) {
  SU.temp = Math.max(0, Math.min(100, Math.round(+t || 0)));
  SU.seen[SU.temp] = true;
  suPaintPanel(host);
}

/** 面板渲染完后的接线：滑块、快捷温度 */
function suWire(host) {
  const box = host || document.getElementById('kb-body');
  if (!box) return;
  SU.open = true;
  const rng = box.querySelector('#su-range');
  if (rng) rng.addEventListener('input', () => suSetTemp(+rng.value, box));
  box.querySelectorAll('[data-su-t]').forEach(b =>
    b.addEventListener('click', () => {
      if (rng) rng.value = b.dataset.suT;
      suSetTemp(+b.dataset.suT, box);
    }));
}

export { SU, suAt, suFrac, suHTML, suSetTemp, suWire };
