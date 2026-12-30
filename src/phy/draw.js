/* phy/draw.js — 器材绘制：实物图（drawPart）与电路图符号（drawSymPart）
   只按器材对象与求解结果返回 SVG 片段，不改状态、不做求解。 */
import { clamp, fmtI } from '../core/util.js';
import { P } from './state.js';
import { PARTS, partTf, isBulbType, bulbR, BULB_P_RATED, OHM_MID, OHM_SCALE } from './model.js';
/* ---------- 绘制：实物图 ---------- */
function drawPart(p) {
  if (P.mode === 'sym') return drawSymPart(p);
  const d = PARTS[p.type], w = d.w, h = d.h;
  const br = (P.res && P.res.branch[p.id]) || { I: 0, U: 0, P: 0 };
  let inner = '';
  if (p.type === 'battery') {
    inner = `
      <text x="16" y="34" font-size="13" fill="#8b98a6" text-anchor="middle">−</text>
      <text x="${w - 14}" y="34" font-size="13" fill="#e2554d" text-anchor="middle">+</text>
      <line x1="36" y1="17" x2="36" y2="41" stroke="#3b4b60" stroke-width="2.4"/>
      <line x1="47" y1="23" x2="47" y2="35" stroke="#3b4b60" stroke-width="2.4"/>
      <text x="${w / 2 + 22}" y="33" font-size="13" font-weight="700" fill="#1b2f4a" font-family="Consolas,monospace">${p.props.voltage}V</text>
      ${(p.props.r || 0) > 0 ? `<text x="${w / 2 + 22}" y="47" font-size="9.5" fill="#6b7c92" font-family="Consolas,monospace">内阻 ${(p.props.r).toFixed(1)}Ω</text>` : ''}`;
  } else if (p.type === 'acsource') {
    /* 交流电源：正弦波形图 + 有效值/频率铭牌 */
    const ph = Date.now() / 300;
    let d = '';
    for (let i = 0; i <= 34; i++) {
      const xx = 22 + i * 2.0, yy = 29 - Math.sin(i / 34 * Math.PI * 3 + ph) * 11;
      d += (i ? 'L' : 'M') + xx.toFixed(1) + ',' + yy.toFixed(1);
    }
    inner = `
      <rect x="6" y="7" width="${w - 12}" height="42" rx="5" fill="#fff7f6" stroke="#d7a49e" stroke-width="1.4"/>
      <path d="${d}" fill="none" stroke="#c0392b" stroke-width="1.7" stroke-linecap="round"/>
      <text x="${w / 2}" y="52" font-size="10" font-weight="700" fill="#c0392b" text-anchor="middle" font-family="Consolas,monospace">${p.props.rms}V~ ${(p.props.freq || 50)}Hz</text>`;
  } else if (p.type === 'spdt') {
    /* 单刀双掷开关：刀（公共端，底部）倒向左右两个静触点之一 */
    const pos = p.props.pos || 0;
    const cx = 50, cy = 66;                       /* 刀轴（公共端） */
    const lx = 8, rx = 92, ty = 14;               /* 两个静触点 */
    inner = `
      <rect x="2" y="2" width="${w - 4}" height="${h - 6}" rx="8" fill="#f7fafd" stroke="#b9cadb" stroke-width="1.4"/>
      <circle cx="${lx}" cy="${ty}" r="3.6" fill="#5d738c"/>
      <circle cx="${rx}" cy="${ty}" r="3.6" fill="#5d738c"/>
      <circle cx="${cx}" cy="${cy}" r="4" fill="#5d738c"/>
      <line x1="${lx}" y1="${ty}" x2="${lx}" y2="${ty + 10}" stroke="#8fa6bd" stroke-width="1.3"/>
      <line x1="${rx}" y1="${ty}" x2="${rx}" y2="${ty + 10}" stroke="#8fa6bd" stroke-width="1.3"/>
      <text x="${lx}" y="${ty + 24}" font-size="9" fill="#6b7c92" text-anchor="middle">1</text>
      <text x="${rx}" y="${ty + 24}" font-size="9" fill="#6b7c92" text-anchor="middle">2</text>
      <text x="${cx - 9}" y="${cy + 14}" font-size="8.5" fill="#8b98a6" text-anchor="end">公共</text>
      <line x1="${cx}" y1="${cy}" x2="${pos ? rx - 2 : lx + 2}" y2="${pos ? ty + 12 : ty + 12}"
        stroke="${pos ? '#2f8fd0' : '#15a05a'}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy - 16}" r="1.7" fill="${pos ? '#2f8fd0' : '#15a05a'}"/>`;
  } else if (p.type === 'battery2') {
    /* 电池组：多节干电池串联（每节 1.5 V 短粗电池） */
    const cells = p.props.cells || 3;
    let bars = '';
    for (let i = 0; i < cells; i++) {
      const bx = 22 + i * 14;
      bars += `<line x1="${bx}" y1="12" x2="${bx}" y2="36" stroke="#3b4b60" stroke-width="2.2"/>` +
        `<line x1="${bx + 7}" y1="18" x2="${bx + 7}" y2="30" stroke="#3b4b60" stroke-width="2.2"/>`;
    }
    inner = `
      <text x="12" y="28" font-size="13" fill="#8b98a6" text-anchor="middle">−</text>
      <text x="${w - 12}" y="28" font-size="13" fill="#e2554d" text-anchor="middle">+</text>
      ${bars}
      <text x="${w / 2}" y="52" font-size="11" font-weight="700" fill="#1b2f4a" text-anchor="middle" font-family="Consolas,monospace">${(p.props.voltage || 0).toFixed(1)}V · ${cells} 节 · r=${(p.props.r || 0).toFixed(1)}Ω</text>`;
  } else if (p.type === 'switch') {
    const closed = p.props.closed;
    inner = `
      <circle cx="26" cy="23" r="3.6" fill="#5d738c"/><circle cx="62" cy="23" r="3.6" fill="#5d738c"/>
      <line x1="26" y1="23" x2="26" y2="34" stroke="#8fa6bd" stroke-width="1.4"/>
      <line x1="62" y1="23" x2="62" y2="34" stroke="#8fa6bd" stroke-width="1.4"/>
      ${closed
        ? `<line x1="26" y1="23" x2="62" y2="23" stroke="#15a05a" stroke-width="3" stroke-linecap="round"/>`
        : `<line x1="26" y1="23" x2="58" y2="8" stroke="#c25a3c" stroke-width="3" stroke-linecap="round"/>`}
      <text x="${w / 2}" y="42" font-size="9" fill="${closed ? '#15a05a' : '#a8735c'}" text-anchor="middle">${closed ? '闭合' : '断开'}</text>`;
  } else if (isBulbType(p.type)) {
    const burned = !!p.props.burned;
    const vary = p.type === 'bulbt';
    const b = burned ? 0 : clamp(br.P / BULB_P_RATED, 0, 1.35);
    const R = 23, cx = w / 2, cy = 34;
    const rNow = bulbR(p);
    inner = `
      ${b > 0.02 ? `<circle cx="${cx}" cy="${cy}" r="${R + 6 + b * 12}" fill="#ffd45e" opacity="${(0.16 + b * 0.45).toFixed(2)}" class="glow"/>` : ''}
      <line x1="10" y1="43" x2="22" y2="43" stroke="#8fa6bd" stroke-width="1.4"/>
      <line x1="${w - 10}" y1="43" x2="${w - 22}" y2="43" stroke="#8fa6bd" stroke-width="1.4"/>
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="${burned ? '#eef1f5' : (b > 0.02 ? '#fff6d6' : '#fbfdff')}" stroke="${burned ? '#b9c6d4' : (vary ? '#d08a2a' : '#8fa6bd')}" stroke-width="${vary ? 2.2 : 1.8}"/>
      ${burned
        ? `<path d="M${cx - 10},${cy + 8} l4,-9 l3,9" fill="none" stroke="#9aa7b6" stroke-width="1.7" stroke-linejoin="round"/>
           <path d="M${cx + 1},${cy - 1} l4,4 M${cx + 5},${cy - 1} l-4,4" stroke="#c9584f" stroke-width="1.6" stroke-linecap="round"/>`
        : `<path d="M${cx - 10},${cy + 8} l4,-9 l4,9 l4,-9 l4,9" fill="none" stroke="${b > 0.3 ? '#ffb100' : '#b8832a'}" stroke-width="1.7" stroke-linejoin="round"/>`}
      <rect x="${cx - 11}" y="${cy + 20}" width="22" height="10" rx="3" fill="#cfd9e4" stroke="#9db0c4" stroke-width="1.1"/>
      <text x="${cx}" y="${h - 3}" font-size="${vary ? 7.6 : 9}" fill="${burned ? '#d1695f' : (vary ? '#c1761a' : '#93a4b9')}" text-anchor="middle">${burned ? '灯丝已断' : (vary ? '钨丝 R0=10Ω · ' + rNow.toFixed(1) + 'Ω' : '2.5V 0.25A')}</text>`;
  } else if (p.type === 'resistor') {
    inner = `
      <line x1="10" y1="23" x2="20" y2="23" stroke="#8fa6bd" stroke-width="1.4"/>
      <line x1="${w - 10}" y1="23" x2="${w - 20}" y2="23" stroke="#8fa6bd" stroke-width="1.4"/>
      <rect x="20" y="12" width="${w - 40}" height="22" rx="3" fill="#f4f8fd" stroke="#7d93ab" stroke-width="1.6"/>
      <text x="${w / 2}" y="27" font-size="11" font-weight="700" fill="#2b3a55" text-anchor="middle" font-family="Consolas,monospace">${p.props.r}Ω</text>
      <text x="${w / 2}" y="42" font-size="9" fill="#93a4b9" text-anchor="middle">I=${fmtI(Math.abs(br.I))}A</text>`;
  } else if (p.type === 'rheostat') {
    const kx = 20 + (w - 40) * p.props.ratio;
    inner = `
      <line x1="8" y1="28" x2="16" y2="28" stroke="#8fa6bd" stroke-width="1.4"/>
      <line x1="${w - 8}" y1="28" x2="${w - 16}" y2="28" stroke="#8fa6bd" stroke-width="1.4"/>
      <rect x="16" y="18" width="${w - 32}" height="20" rx="3" fill="#f4f8fd" stroke="#7d93ab" stroke-width="1.6"/>
      <path d="M22,24 ${Array.from({ length: 8 }, (_, i) => `l${((w - 44) / 8).toFixed(1)},${i % 2 ? -6 : 12}`).join(' ')}" fill="none" stroke="#b9c9da" stroke-width="1.2"/>
      <polygon points="${kx},10 ${kx - 5},2 ${kx + 5},2" fill="#2f6fed"/>
      <line x1="${kx}" y1="10" x2="${kx}" y2="18" stroke="#2f6fed" stroke-width="2"/>
      <text x="${w / 2}" y="52" font-size="8.5" fill="#93a4b9" text-anchor="middle" font-family="Consolas,monospace">${(p.props.rmax * p.props.ratio).toFixed(1)}Ω / ${p.props.rmax}Ω</text>`;
  } else if (p.type === 'ammeter' || p.type === 'voltmeter') {
    const isA = p.type === 'ammeter';
    const val = isA ? Math.abs(br.I) : br.U;
    const range = Math.max(0.001, p.props.range);
    const over = val > range;
    const ang = (-50 + 100 * Math.min(1.12, val / range)) * Math.PI / 180;
    const CX = w / 2, CY = 32, R = 23;
    const tick = i => {
      const a = (-50 + i * 100 / 6) * Math.PI / 180;
      const x1 = CX + Math.sin(a) * (R - 5), y1 = CY - Math.cos(a) * (R - 5);
      const x2 = CX + Math.sin(a) * (R - 1), y2 = CY - Math.cos(a) * (R - 1);
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"
        stroke="${over ? '#e0a19c' : '#a9bccd'}" stroke-width="${i === 0 || i === 6 ? 1.6 : 1}" stroke-linecap="round"/>`;
    };
    const needle = over ? '#c93a32' : (isA ? '#2f6fed' : '#c1761a');
    inner = `
      <circle cx="${CX}" cy="${CY}" r="${R}" fill="${over ? '#fdf1f0' : '#f7fbff'}" stroke="${over ? '#e58e88' : '#9db0c4'}" stroke-width="1.7"/>
      <path d="M${CX - R + 6},${CY + 4} A${R - 6},${R - 6} 0 0 1 ${CX + R - 6},${CY + 4}" fill="none"
        stroke="${over ? '#f0cfcc' : '#dbe6f1'}" stroke-width="2"/>
      ${Array.from({ length: 7 }, (_, i) => tick(i)).join('')}
      <line class="needle" x1="${CX}" y1="${CY}" x2="${(CX + Math.sin(ang) * (R - 4)).toFixed(1)}" y2="${(CY - Math.cos(ang) * (R - 4)).toFixed(1)}"
        stroke="${needle}" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="${CX}" cy="${CY}" r="2.4" fill="${needle}"/>
      <text x="${CX}" y="${CY + 15}" font-size="8.5" font-weight="700" fill="${isA ? '#2f6fed' : '#a3620c'}" text-anchor="middle">${isA ? 'A' : 'V'}</text>
      <text x="${CX}" y="${h - 5}" font-size="${over ? 9 : 10}" font-weight="700" fill="${over ? '#c93a32' : '#123'}" text-anchor="middle" font-family="Consolas,monospace">${over ? '超量程' : (isA ? fmtI(val) : val.toFixed(2))}</text>
      <text x="${w - 5}" y="12" font-size="8" fill="#93a4b9" text-anchor="end">${p.props.range}${isA ? 'A' : 'V'}</text>`;
  } else if (p.type === 'electromagnet') {
    const I = Math.abs(br.I);
    const pw = clamp(I * (p.props.turns || 150) / 150, 0, 1.6);
    const on = I > 0.03;
    const cx = w / 2, cy = 34;
    inner = `
      ${on ? `
        <path d="M${cx - 30},${cy - 12} Q${cx},${cy - 48} ${cx + 30},${cy - 12}" fill="none" stroke="#4fd6a8" stroke-width="1.8" opacity="${(0.45 + 0.35 * pw).toFixed(2)}" stroke-linecap="round"/>
        <path d="M${cx - 40},${cy - 6} Q${cx},${cy - 60} ${cx + 40},${cy - 6}" fill="none" stroke="#4fd6a8" stroke-width="1.5" opacity="${(0.24 + 0.28 * pw).toFixed(2)}" stroke-linecap="round"/>` : ''}
      <rect x="${cx - 24}" y="${cy - 18}" width="48" height="32" rx="4" fill="#c9d4e0" stroke="#8fa0b2" stroke-width="1.2"/>
      ${Array.from({ length: 7 }, (_, i) =>
        `<rect x="${cx - 23 + i * 7}" y="${cy - 17}" width="4.4" height="30" rx="2.2" fill="${i % 2 ? '#d98a3c' : '#c4722a'}" opacity=".95"/>`).join('')}
      <rect x="${cx - 24}" y="${cy - 18}" width="48" height="32" rx="4" fill="none" stroke="#8fa0b2" stroke-width="1.3"/>
      <rect x="${cx - 26}" y="${cy + 13}" width="52" height="9" rx="2" fill="#aebbc9" opacity=".55"/>
      ${on ? `<g opacity="${clamp(0.6 + pw * 0.3, 0.55, 1).toFixed(2)}">
        <line x1="${cx - 12}" y1="${cy + 15}" x2="${cx - 12}" y2="${cy + 26}" stroke="#eaf1fa" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="${cx - 12}" cy="${cy + 27}" r="2.1" fill="#eaf1fa"/>
        <line x1="${cx + 4}" y1="${cy + 15}" x2="${cx + 4}" y2="${cy + 25}" stroke="#eaf1fa" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="${cx + 4}" cy="${cy + 26}" r="2.1" fill="#eaf1fa"/>
      </g>` : ''}
      <text x="${cx}" y="${h - 3}" font-size="9" fill="${on ? '#61d2ad' : '#93a4b9'}" text-anchor="middle">${p.props.turns}匝 · 磁性 ${Math.round(pw * 100)}%</text>`;
  } else if (p.type === 'motor') {
    const I = Math.abs(br.I);
    const on = I > 0.02;
    const speed = clamp(I / 0.35, 0, 1.6);
    const dur = on ? clamp(1.6 / Math.max(0.12, speed), 0.18, 4) : 0;
    const dir = (br.I < 0) !== !!p.props.rev ? 'reverse' : 'normal';
    const cx = w / 2, cy = 40;
    inner = `
      <circle cx="${cx}" cy="${cy}" r="29" fill="#eef4fb" stroke="#9db0c4" stroke-width="1.8"/>
      <circle cx="${cx}" cy="${cy}" r="22" fill="#ffffff" stroke="#c3d2e0" stroke-width="1.2"/>
      <g class="motor-rotor" style="transform-box:fill-box;transform-origin:center;${on
        ? `animation:spin ${dur.toFixed(2)}s linear infinite;animation-direction:${dir}` : ''}">
        ${Array.from({ length: 6 }, (_, i) => {
          const a = i * Math.PI / 3;
          const x1 = cx + Math.cos(a) * 6, y1 = cy + Math.sin(a) * 6;
          const x2 = cx + Math.cos(a) * 20, y2 = cy + Math.sin(a) * 20;
          return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"
            stroke="${i % 2 ? '#8b96a4' : '#5f6b7a'}" stroke-width="3.4" stroke-linecap="round"/>`;
        }).join('')}
        <circle cx="${cx}" cy="${cy}" r="5" fill="#5f6b7a"/>
      </g>
      <path d="M${cx - 7},${cy - 33} h14 l-3,-5 h-8 z" fill="${on ? '#35b06a' : '#b9c6d4'}"/>
      <text x="${cx}" y="${h - 4}" font-size="9" fill="${on ? '#35b06a' : '#93a4b9'}" text-anchor="middle">
        ${on ? (dir === 'reverse' ? '反转' : '正转') + ' · 转速 ' + Math.round(speed * 100) + '%' : '未转动'}</text>`;
  } else if (p.type === 'transistor') {
    const cx = w / 2, cy = 39;
    const pnp = !!p.props.pnp;
    const o0 = P.res && P.res.ohm;
    const inSocket = o0 && o0.mode === 'hfe' && o0.tubeId === p.id;
    inner = `
      <path d="M${cx - 20},${cy - 24} h40 a8,8 0 0 1 8,8 v32 a8,8 0 0 1 -8,8 h-40 a8,8 0 0 1 -8,-8 v-32 a8,8 0 0 1 8,-8 z" fill="#2f333a" stroke="#6b7787" stroke-width="1.5"/>
      <rect x="${cx - 20}" y="${cy + 24}" width="40" height="8" fill="#b9a06a" opacity="0.85"/>
      <circle cx="${cx}" cy="${cy}" r="13" fill="#1b1e23" stroke="#8d9cae" stroke-width="1.2"/>
      <line x1="${cx - 4}" y1="${cy - 8}" x2="${cx - 4}" y2="${cy + 8}" stroke="#cfdae7" stroke-width="2.6"/>
      <line x1="${cx - 4}" y1="${cy - 5}" x2="${cx + 6}" y2="${cy - 11}" stroke="#cfdae7" stroke-width="2"/>
      <line x1="${cx - 4}" y1="${cy + 5}" x2="${cx + 6}" y2="${cy + 11}" stroke="#cfdae7" stroke-width="2"/>
      ${pnp ? `<path d="M${cx + 1},${cy + 2} l5,8 l-7,1 z" fill="#cfdae7"/>` : `<path d="M${cx + 1},${cy + 12} l5,-8 l-7,-1 z" fill="#cfdae7"/>`}
      <text x="${cx}" y="${cy + 34}" font-size="7.5" fill="#e2ecf6" text-anchor="middle" font-family="Consolas,monospace">${pnp ? 'PNP' : 'NPN'} β=${p.props.beta || 120}</text>
      <text x="10" y="${cy - 14}" font-size="7" fill="#8d9cae" font-family="Consolas,monospace">B</text>
      <text x="${w - 9}" y="12" font-size="7" fill="#8d9cae" font-family="Consolas,monospace">C</text>
      <text x="${w - 9}" y="${h - 3}" font-size="7" fill="#8d9cae" font-family="Consolas,monospace">E</text>
      ${inSocket ? `<text x="${cx}" y="11" font-size="8" font-weight="700" fill="#a98bf0" text-anchor="middle">已插入插座</text>` : ''}`;
  } else if (p.type === 'ohmmeter') {
    const o = (P.res && P.res.ohm) || null;
    const mode = (o && o.mode) || p.props.mode || 'ohm';
    const isOhm = mode === 'ohm';
    const isCont = mode === 'cont';
    const isHfe = mode === 'hfe';
    const jr = p.props.jackR || 'v';
    const pos = o ? clamp(o.pos, -0.3, 1) : 0;
    const mult = p.props.mult || 1;
    const zeroed = p.props.zeroedAt === mult;
    const CX = 76, CY = 46, R = 35;
    const ang = (-50 + 100 * pos) * Math.PI / 180;
    const live = (isOhm || isCont) && o && o.live;
    const over = !isOhm && !isCont && o && o.over;
    const bad = live || (isOhm && o && o.invalid) || over || (o && (o.fuse || o.neg));
    const beep = isCont && o && o.beep;
    const label = v => (v === Infinity ? '∞' : String(v));
    const shown = [0, 15, Infinity];
    /* 欧姆挡：反向不均匀刻度；直流挡：均匀刻度 */
    const linearMark = i => {
      const ps = i / 6, a = (-50 + 100 * ps) * Math.PI / 180;
      const x1 = CX + Math.sin(a) * (R - 5), y1 = CY - Math.cos(a) * (R - 5);
      const x2 = CX + Math.sin(a) * (R - 1), y2 = CY - Math.cos(a) * (R - 1);
      const lx = CX + Math.sin(a) * (R - 10), ly = CY - Math.cos(a) * (R - 10) + 2.4;
      const lv = isCont ? ['∞', '', '', '5', '', '', '0'][i]
        : isHfe ? [0, '', 250, '', 500, '', 1000][i]
        : ((o && o.full) || (mode === 'dcv' ? (p.props.dcv || 10) : mode === 'acv' ? (p.props.acv || 10) : (p.props.dca || 0.6))) * i / 6;
      const txt = isCont ? String(lv) : isHfe ? String(lv) : (i === 0 ? '0' : (lv >= 1 ? lv.toFixed(0) : lv.toFixed(1)));
      const withText = i % 3 === 0;   /* 小表盘只标 0 / 半量程 / 满量程，避免标签重叠 */
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#a9bccd" stroke-width="${withText ? 1.3 : 0.9}" stroke-linecap="round"/>` +
        (withText ? `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="7" fill="#6d7f93" text-anchor="middle" font-family="Consolas,monospace">${txt}</text>` : '');
    };
    const mark = v => {
      const ps = v === Infinity ? 0 : OHM_MID / (OHM_MID + v);
      const a = (-50 + 100 * ps) * Math.PI / 180;
      const x1 = CX + Math.sin(a) * (R - 5), y1 = CY - Math.cos(a) * (R - 5);
      const x2 = CX + Math.sin(a) * (R - 1), y2 = CY - Math.cos(a) * (R - 1);
      const withText = shown.includes(v);
      const lx = CX + Math.sin(a) * (R - 13), ly = CY - Math.cos(a) * (R - 13) + 2.6;
      /* 刻度标签按当前倍率标注（×100 时中值 15 Ω 处实际是 1500 Ω → 标 1.5k） */
      const vv = v * (isCont ? 1 : mult);
      const txt = v === Infinity ? '∞' : (vv >= 1000 ? (vv / 1000).toFixed(1) + 'k' : String(vv));
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#a9bccd" stroke-width="${withText ? 1.3 : 0.9}" stroke-linecap="round"/>` +
        (withText ? `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="7" fill="#6d7f93" text-anchor="middle" font-family="Consolas,monospace">${txt}</text>` : '');
    };
    const isVIMode = !isHfe && !isCont && !isOhm;
    const fuseDead = isVIMode && o && o.fuse;
    const readTxt = fuseDead ? '保险断' : isHfe
      ? (!o || !o.tubeId ? '—' : (o.wired || o.polErr ? '0' : String(o.beta)))
      : isCont
      ? (!o || !o.connected ? '—' : (o.read == null ? 'OL' : (o.read >= 1000 ? (o.read / 1000).toFixed(1) + 'k' : o.read.toFixed(1))))
      : isOhm
      ? (!o || !o.connected ? '—' : (o.read == null ? '∞' : (o.read >= 1000 ? (o.read / 1000).toFixed(2) + 'k' : o.read.toFixed(1))))
      : (o ? ((o.val < 0 ? '-' : '') + (Math.abs(o.val) >= 1 ? Math.abs(o.val).toFixed(2) : Math.abs(o.val).toFixed(3))) : '—');
    const unit = fuseDead ? '' : isHfe ? '' : isCont ? (o && o.read != null ? ' Ω' : '') : isOhm ? (o && o.read != null ? ' Ω' : '') : (mode === 'dcv' ? ' V' : mode === 'acv' ? ' V' : ' A');
    const dialTxt = isHfe ? 'hFE' : isCont ? '·)))' : isOhm ? 'Ω' : (mode === 'dcv' ? 'V' : mode === 'acv' ? 'V~' : 'A');
    const dialCol = isHfe ? '#7a4bd0' : isCont ? '#63dfa1' : isOhm ? '#2b3a55' : (mode === 'dcv' ? '#a3620c' : mode === 'acv' ? '#c0392b' : '#1f4e9c');
    const tag = isHfe ? 'hFE · ' + (p.props.hfePol || 'npn').toUpperCase() : isCont ? '通断' : isOhm ? '×' + mult : (mode === 'dcv' ? 'DC ' + (p.props.dcv || 10) + 'V' : mode === 'acv' ? 'AC ' + (p.props.acv || 10) + 'V' : 'DC ' + (p.props.dca || 0.6) + 'A');
    const jackBad = !isHfe && o && o.jackErr && !(o.fuse);
    const stateTxt0 = isHfe ? (!o || !o.tubeId ? '插座空' : o.wired ? '管子仍在电路中' : o.polErr ? '极性开关不对' : '读 β')
      : isCont ? (beep ? '导通 · 蜂鸣' : (o && o.connected ? '断路' : '未接通'))
      : isOhm ? (zeroed ? '已调零' : '未调零') : (over ? '超量程' : (mode === 'acv' ? '并联测交流有效值' : mode === 'dcv' ? '并联测电压' : '串联测电流'));
    const stateTxt = fuseDead ? '保险丝已烧断'
      : jackBad ? (o.jackErr === 'va' ? '插孔错接·近似短路' : '插孔错接·不通电')
      : (o && o.neg) ? '表笔接反·指针反偏' : stateTxt0;
    const stateCol = (fuseDead || jackBad) ? '#ff6f63' : (o && o.neg) ? '#ff8b83'
      : isHfe ? (!o || !o.tubeId || o.wired || o.polErr ? '#ffc46b' : '#a98bf0')
      : isCont ? (beep ? '#63dfa1' : (o && o.connected ? '#ffc46b' : '#7fb2ff'))
      : isOhm ? (zeroed ? '#63dfa1' : '#ffc46b') : (over ? '#ff8b83' : '#7fb2ff');
    inner = `
      <rect x="4" y="4" width="${w - 8}" height="${h - 20}" rx="8" fill="#2a2f36" stroke="#5c6b7a" stroke-width="1.6"/>
      <circle cx="${CX}" cy="${CY}" r="${R}" fill="${bad ? '#3a2222' : '#f6faff'}" stroke="${bad ? '#c9584f' : '#9db0c4'}" stroke-width="1.7"/>
      <path d="M${CX - R + 7},${CY + 5} A${R - 7},${R - 7} 0 0 1 ${CX + R - 7},${CY + 5}" fill="none" stroke="#dbe6f1" stroke-width="2"/>
      ${isOhm ? OHM_SCALE.map(mark).join('') : Array.from({ length: 7 }, (_, i) => linearMark(i)).join('')}
      <line x1="${CX}" y1="${CY}" x2="${(CX + Math.sin(ang) * (R - 4)).toFixed(1)}" y2="${(CY - Math.cos(ang) * (R - 4)).toFixed(1)}"
        stroke="${bad ? '#e2554d' : (isCont ? '#2ea86a' : isOhm ? '#c93a32' : '#1f4e9c')}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="${CX}" cy="${CY}" r="2.3" fill="${bad ? '#e2554d' : '#c93a32'}"/>
      <text x="${CX}" y="${CY + 17}" font-size="9" font-weight="700" fill="${dialCol}" text-anchor="middle">${dialTxt}</text>
      <text x="${w - 12}" y="18" font-size="9.5" font-weight="700" fill="${isCont ? '#63dfa1' : isOhm ? (zeroed ? '#63dfa1' : '#ffc46b') : '#7fb2ff'}" text-anchor="end" font-family="Consolas,monospace">${tag}</text>
      <text x="12" y="18" font-size="8" fill="${o && !o.mechOk ? '#ffc46b' : '#6b7c8f'}" font-family="Consolas,monospace">${o && !o.mechOk ? '零位未校' : '零位 0'}</text>
      <text x="${w - 12}" y="${h - 26}" font-size="12" font-weight="700" fill="${bad ? '#ff8b83' : '#e8f1fb'}" text-anchor="end" font-family="Consolas,monospace">${readTxt}${unit}</text>
      <text x="12" y="${h - 26}" font-size="8.5" fill="${stateCol}" font-family="Consolas,monospace">${stateTxt}</text>
      ${live ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="#ff8b83" text-anchor="middle">被测电阻带电！</text>` : ''}
      ${!live && isCont && o && o.connected ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="${beep ? '#63dfa1' : '#ffc46b'}" text-anchor="middle">${beep ? '((•)) 蜂鸣 · 导通' : 'OL · 断路'}</text>` : ''}
      ${!isOhm && !isCont && !isHfe && o && o.miswire && !o.jackErr ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="#ff8b83" text-anchor="middle">${o.miswire === 'series' ? '电压挡不能串联！' : o.miswire === 'parallel' ? '电流挡并联会短路！' : '表笔被短接'}</text>` : ''}
      ${jackBad ? `<text x="${w / 2}" y="${h - 9}" font-size="8" font-weight="700" fill="#ff6f63" text-anchor="middle">${o.jackErr === 'va' ? '红笔该插 VΩ 孔！' : '红笔该插 A 孔！'}</text>` : ''}
      ${isHfe && o && o.wired ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="#ff8b83" text-anchor="middle">先把三极管从电路上拆下来</text>` : ''}
      ${isHfe && o && o.polErr ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="#ff8b83" text-anchor="middle">插座极性开关与管型不符</text>` : ''}
      ${isHfe && o && o.beta != null && !o.wired && !o.polErr ? `<text x="${w / 2}" y="${h - 7}" font-size="9" font-weight="700" fill="#a98bf0" text-anchor="middle">Ib=10 µA · Ic=${(o.ic || 0).toFixed(2)} mA</text>` : ''}
      <line x1="${CX - 30}" y1="${h - 20}" x2="-5" y2="100" stroke="#c0392b" stroke-width="2.2"/>
      <line x1="${CX + 30}" y1="${h - 20}" x2="${w + 5}" y2="100" stroke="#2c3e50" stroke-width="2.2"/>
      ${isHfe ? '' : `<circle cx="14" cy="108" r="3.6" fill="${jr === 'v' ? '#c0392b' : '#3a4451'}" stroke="#8d9cae" stroke-width="1.1"/>
      <circle cx="138" cy="108" r="3.6" fill="${jr === 'a' ? '#c0392b' : '#3a4451'}" stroke="#8d9cae" stroke-width="1.1"/>
      <text x="14" y="120" font-size="7" fill="${jr === 'v' ? '#ff9d8f' : '#7d8d9f'}" text-anchor="middle" font-family="Consolas,monospace">VΩ</text>
      <text x="138" y="120" font-size="7" fill="${jr === 'a' ? '#ff9d8f' : '#7d8d9f'}" text-anchor="middle" font-family="Consolas,monospace">A</text>`}`;
  }
  return `<g class="part-g ${P.sel === p.id ? 'sel' : ''}${P.selMulti && P.selMulti.includes(p.id) ? ' multi' : ''}" data-id="${p.id}" data-type="${p.type}" transform="${partTf(p)}">
    <rect class="pbox" x="0" y="0" width="${w}" height="${h}" rx="10" fill="#ffffff" stroke="#9db0c4" stroke-width="1.8"/>
    ${inner}
    ${d.terms.map((t, i) => `<circle class="term ${P.pending && P.pending.id === p.id && P.pending.term === i ? 'pending' : ''}"
      data-part="${p.id}" data-term="${i}" cx="${t.x}" cy="${t.y}" r="6.4" fill="#ffffff" stroke="#5d738c" stroke-width="2.1"/>` +
      (t.range ? `<text x="${t.x + (t.x < 0 ? 9 : -9)}" y="${t.y + 4}" font-size="8.5" font-weight="700"
        fill="${p.props.range === t.range ? '#e0a33a' : '#8d9cae'}" text-anchor="${t.x < 0 ? 'start' : 'end'}"
        font-family="Consolas,monospace">${t.range}${p.type === 'ammeter' ? 'A' : 'V'}</text>` : '')).join('')}
  </g>`;
}

/* ---------- 绘制：电路图（符号） ---------- */
function drawSymPart(p) {
  const d = PARTS[p.type], w = d.w, h = d.h;
  const br = (P.res && P.res.branch[p.id]) || { I: 0, U: 0, P: 0 };
  const cx = w / 2, cy = d.terms[0].y, S = '#d7e2ef';
  let inner = '';
  if (p.type === 'battery' || p.type === 'battery2') {
    inner = `
      <line x1="${cx - 18}" y1="${cy - 14}" x2="${cx - 18}" y2="${cy + 14}" stroke="${S}" stroke-width="2.6"/>
      <line x1="${cx - 8}" y1="${cy - 7}" x2="${cx - 8}" y2="${cy + 7}" stroke="${S}" stroke-width="2.6"/>
      <line x1="${cx + 2}" y1="${cy - 14}" x2="${cx + 2}" y2="${cy + 14}" stroke="${S}" stroke-width="2.6"/>
      <line x1="${cx + 12}" y1="${cy - 7}" x2="${cx + 12}" y2="${cy + 7}" stroke="${S}" stroke-width="2.6"/>
      <text x="${cx}" y="${cy - 20}" font-size="11" fill="#9dc2ff" text-anchor="middle" font-family="Consolas,monospace">${p.props.voltage}V</text>`;
  } else if (p.type === 'acsource') {
    inner = `
      <circle cx="${cx}" cy="${cy}" r="16" fill="none" stroke="${S}" stroke-width="2.2"/>
      <path d="M${cx - 10},${cy} q2.5,-7 5,0 t5,0 t5,0 t5,0" fill="none" stroke="${S}" stroke-width="1.8" stroke-linecap="round"/>
      <text x="${cx}" y="${cy - 21}" font-size="10" fill="#ff9d8f" text-anchor="middle" font-family="Consolas,monospace">${p.props.rms}V~</text>`;
  } else if (p.type === 'spdt') {
    /* 符号图：公共端在下方中央，朝选中的静触点合上 */
    const pos = p.props.pos || 0;
    const bx = w / 2, by = h - 6, ly = 12;
    const l = 8, r = w - 8;
    inner = `
      <line x1="${l}" y1="0" x2="${l}" y2="${ly}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${r}" y1="0" x2="${r}" y2="${ly}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${bx}" y1="${by}" x2="${bx}" y2="${by + 6}" stroke="${S}" stroke-width="2.2"/>
      <circle cx="${l}" cy="${ly}" r="3" fill="${S}"/><circle cx="${r}" cy="${ly}" r="3" fill="${S}"/>
      <circle cx="${bx}" cy="${by}" r="3" fill="${S}"/>
      <line x1="${bx}" y1="${by}" x2="${pos ? r : l}" y2="${ly + 3}" stroke="#63dfa1" stroke-width="2.4" stroke-linecap="round"/>
      <text x="${bx}" y="${by + 16}" font-size="9" fill="#93a0b0" text-anchor="middle">${pos ? '2' : '1'}</text>`;
  } else if (p.type === 'switch') {
    const closed = !!p.props.closed;
    inner = `
      <line x1="${cx - 30}" y1="${cy}" x2="${cx - 20}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${cx + 20}" y1="${cy}" x2="${cx + 30}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <circle cx="${cx - 20}" cy="${cy}" r="3.2" fill="${S}"/><circle cx="${cx + 20}" cy="${cy}" r="3.2" fill="${S}"/>
      <line x1="${cx - 20}" y1="${cy}" x2="${closed ? cx + 20 : cx - 6}" y2="${closed ? cy : cy - 17}"
        stroke="${closed ? '#63dfa1' : '#ffb27a'}" stroke-width="2.4" stroke-linecap="round"/>`;
  } else if (isBulbType(p.type)) {
    const b = clamp(br.P / BULB_P_RATED, 0, 1.35);
    inner = `
      ${b > 0.03 ? `<circle cx="${cx}" cy="${cy}" r="20" fill="#ffd45e" opacity="${(0.1 + b * 0.35).toFixed(2)}"/>` : ''}
      <circle cx="${cx}" cy="${cy}" r="13" fill="none" stroke="${b > 0.03 ? '#ffd166' : S}" stroke-width="2.2"/>
      <line x1="${cx - 9}" y1="${cy - 9}" x2="${cx + 9}" y2="${cy + 9}" stroke="${b > 0.03 ? '#ffd166' : S}" stroke-width="2"/>
      <line x1="${cx + 9}" y1="${cy - 9}" x2="${cx - 9}" y2="${cy + 9}" stroke="${b > 0.03 ? '#ffd166' : S}" stroke-width="2"/>
      <text x="${cx}" y="${cy + 30}" font-size="10" fill="#93a0b0" text-anchor="middle" font-family="Consolas,monospace">${Math.round(b * 100)}%</text>`;
  } else if (p.type === 'resistor') {
    inner = `
      <line x1="0" y1="${cy}" x2="16" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <rect x="16" y="${cy - 11}" width="${w - 32}" height="22" fill="rgba(255,255,255,.05)" stroke="${S}" stroke-width="2.2"/>
      <line x1="${w - 16}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <text x="${cx}" y="${cy - 17}" font-size="10" fill="#9dc2ff" text-anchor="middle" font-family="Consolas,monospace">${p.props.r}Ω</text>`;
  } else if (p.type === 'rheostat') {
    const kx = 18 + (w - 36) * p.props.ratio;
    inner = `
      <line x1="0" y1="${cy}" x2="14" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <rect x="14" y="${cy - 11}" width="${w - 28}" height="22" fill="rgba(255,255,255,.05)" stroke="${S}" stroke-width="2.2"/>
      <line x1="${w - 14}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${kx}" y1="${cy - 24}" x2="${kx}" y2="${cy - 11}" stroke="#3f8cff" stroke-width="2.2"/>
      <polygon points="${kx},${cy - 3} ${kx - 5},${cy - 12} ${kx + 5},${cy - 12}" fill="#3f8cff"/>
      <text x="${cx}" y="${cy + 27}" font-size="10" fill="#93a0b0" text-anchor="middle" font-family="Consolas,monospace">${(p.props.rmax * p.props.ratio).toFixed(1)}Ω</text>`;
  } else if (p.type === 'electromagnet') {
    const I = Math.abs(br.I);
    const pw = clamp(I * (p.props.turns || 150) / 150, 0, 1.6);
    const lit = pw > 0.05;
    inner = `
      <line x1="0" y1="${cy}" x2="16" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${w - 16}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <rect x="16" y="${cy - 13}" width="${w - 32}" height="26" fill="rgba(255,255,255,.03)" stroke="${lit ? '#63dfa1' : S}" stroke-width="2.2"/>
      ${Array.from({ length: 5 }, (_, i) => `<path d="M${20 + i * 14},${cy - 13} a7,13 0 0 0 0,26" fill="none" stroke="${lit ? '#63dfa1' : S}" stroke-width="1.8" opacity="${lit ? 1 : .7}"/>`).join('')}
      <text x="${cx}" y="${cy + 32}" font-size="10" fill="${lit ? '#63dfa1' : '#93a0b0'}" text-anchor="middle" font-family="Consolas,monospace">${p.props.turns}匝 · ${Math.round(pw * 100)}%</text>`;
  } else if (p.type === 'motor') {
    const I = Math.abs(br.I);
    const on = I > 0.02;
    const spd = clamp(I / 0.35, 0, 1.6);
    inner = `
      <line x1="0" y1="${cy}" x2="${cx - 17}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${cx + 17}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <circle cx="${cx}" cy="${cy}" r="17" fill="rgba(20,24,29,.9)" stroke="${on ? '#63dfa1' : S}" stroke-width="2.2"/>
      <text x="${cx}" y="${cy + 5}" font-size="13" font-weight="700" fill="${on ? '#9fe3bd' : '#9dc2ff'}" text-anchor="middle" font-family="Consolas,monospace">M</text>
      <text x="${cx}" y="${cy + 32}" font-size="10" fill="${on ? '#63dfa1' : '#93a0b0'}" text-anchor="middle" font-family="Consolas,monospace">${on ? Math.round(spd * 100) + '%' : '停'}</text>`;
  } else if (p.type === 'transistor') {
    const pnp = !!p.props.pnp;
    const bx = 18, byy = 39;
    const o0 = P.res && P.res.ohm;
    const inSocket = o0 && o0.mode === 'hfe' && o0.tubeId === p.id;
    inner = `
      <circle cx="${bx}" cy="${byy}" r="15" fill="none" stroke="${inSocket ? '#a98bf0' : S}" stroke-width="1.8"/>
      <line x1="0" y1="${byy}" x2="${bx - 15}" y2="${byy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${bx - 4}" y1="${byy - 8}" x2="${bx - 4}" y2="${byy + 8}" stroke="${S}" stroke-width="2.4"/>
      <line x1="${bx - 4}" y1="${byy - 5}" x2="${bx + 6}" y2="${byy - 13}" stroke="${S}" stroke-width="2"/>
      <line x1="${bx - 4}" y1="${byy + 5}" x2="${bx + 6}" y2="${byy + 13}" stroke="${S}" stroke-width="2"/>
      ${pnp ? `<path d="M${bx + 4},${byy - 4} l6,-6 l2,6 z" fill="${S}"/>` : `<path d="M${bx + 2},${byy + 6} l6,6 l-2,-6 z" fill="${S}"/>`}
      <line x1="${bx + 8}" y1="${byy - 14}" x2="${w}" y2="16" stroke="${S}" stroke-width="2"/>
      <line x1="${bx + 8}" y1="${byy + 14}" x2="${w}" y2="62" stroke="${S}" stroke-width="2"/>
      <text x="${cx}" y="${h - 4}" font-size="9" fill="${inSocket ? '#a98bf0' : '#93a0b0'}" text-anchor="middle" font-family="Consolas,monospace">${pnp ? 'PNP' : 'NPN'} β=${p.props.beta || 120}</text>`;
  } else if (p.type === 'ohmmeter') {
    const o = (P.res && P.res.ohm) || null;
    const bad = o && (o.live || o.invalid);
    const val = !o || !o.connected ? '—' : (o.read == null ? '∞' : o.read.toFixed(1));
    inner = `
      <line x1="0" y1="${cy}" x2="${cx - 19}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${cx + 19}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <circle cx="${cx}" cy="${cy}" r="19" fill="rgba(20,24,29,.9)" stroke="${bad ? '#e2554d' : S}" stroke-width="2.2"/>
      <text x="${cx}" y="${cy + 5}" font-size="14" font-weight="700" fill="${bad ? '#ff8b83' : '#ffc46b'}" text-anchor="middle" font-family="Consolas,monospace">Ω</text>
      <text x="${cx}" y="${cy + 34}" font-size="10" fill="${bad ? '#ff8b83' : '#93a0b0'}" text-anchor="middle" font-family="Consolas,monospace">×${p.props.mult || 1} · ${val}</text>`;
  } else {
    const isA = p.type === 'ammeter';
    const val = isA ? Math.abs(br.I) : br.U;
    const over = val > p.props.range;
    inner = `
      <line x1="0" y1="${cy}" x2="${cx - 15}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <line x1="${cx + 15}" y1="${cy}" x2="${w}" y2="${cy}" stroke="${S}" stroke-width="2.2"/>
      <circle cx="${cx}" cy="${cy}" r="15" fill="rgba(20,24,29,.9)" stroke="${over ? '#e2554d' : S}" stroke-width="2.2"/>
      <text x="${cx}" y="${cy + 5}" font-size="13" font-weight="700" fill="${isA ? '#7fb2ff' : '#ffc46b'}" text-anchor="middle" font-family="Consolas,monospace">${isA ? 'A' : 'V'}</text>
      <text x="${cx}" y="${cy + 30}" font-size="10" fill="${over ? '#ff8b83' : '#93a0b0'}" text-anchor="middle" font-family="Consolas,monospace">${over ? '超量程' : (isA ? fmtI(val) : val.toFixed(2))}</text>`;
  }
  return `<g class="part-g ${P.sel === p.id ? 'sel' : ''}${P.selMulti && P.selMulti.includes(p.id) ? ' multi' : ''}" data-id="${p.id}" data-type="${p.type}" transform="${partTf(p)}">
    <rect class="pbox" x="1" y="1" width="${w - 2}" height="${h - 2}" rx="6" fill="rgba(255,255,255,.02)"
      stroke="${P.sel === p.id ? '#3f8cff' : 'rgba(255,255,255,.12)'}" stroke-width="1.2" stroke-dasharray="5 4"/>
    ${inner}
    ${d.terms.map((t, i) => `<circle class="term ${P.pending && P.pending.id === p.id && P.pending.term === i ? 'pending' : ''}"
      data-part="${p.id}" data-term="${i}" cx="${t.x}" cy="${t.y}" r="6" fill="#1c2128" stroke="#8fa6bd" stroke-width="2"/>` +
      (t.range ? `<text x="${t.x + (t.x < 0 ? 9 : -9)}" y="${t.y + 4}" font-size="8.5" font-weight="700"
        fill="${p.props.range === t.range ? '#e0a33a' : '#7f8d9e'}" text-anchor="${t.x < 0 ? 'start' : 'end'}"
        font-family="Consolas,monospace">${t.range}${p.type === 'ammeter' ? 'A' : 'V'}</text>` : '')).join('')}
  </g>`;
}

/* 镜像器材时，器材里的文字（电压值、闭合状态、接线柱编号）会被一起翻转，
   这里把它们绕自身锚点再翻回来，保证读数仍然正着看 */
function unmirrorText(root) {
  Array.prototype.forEach.call(root.querySelectorAll('.part-g'), g => {
    const p = P.parts.find(x => x.id === +g.dataset.id);
    if (!p || !p.mirror) return;
    Array.prototype.forEach.call(g.querySelectorAll('text'), t => {
      const x = +(t.getAttribute('x') || 0);
      t.setAttribute('transform', `translate(${(x * 2).toFixed(2)},0) scale(-1,1)`);
    });
  });
}

export { drawPart, unmirrorText };

