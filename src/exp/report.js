/* exp/report.js — 实验报告单（对照 NB 实验室的实验报告 / 记录单）
   把当前实验台的状态整理成一份可存档的报告：实验目的、器材、步骤与完成情况、
   数据记录（物理取数据表 DT.rows，化学取实验记录 C.log）、结论与反思。
   支持「导出 HTML」（本机下载，离线可打印）与「复制 Markdown」。 */
import { $, docTitleGet, toast } from '../core/util.js';
import { lcGate } from '../license/license.js';
import { C } from '../chem/engine.js';
import { nameOf } from '../chem/geom.js';
import { DT, P } from '../phy/core.js';
import { M, MECH } from '../mech/core.js';
import { O, OPT } from '../opt/core.js';
const VCN = { chem: '化学', phy: '物理电学', mech: '物理力学', opt: '物理光与热' };
const itemsOf = d => d.view === 'chem' ? d.chemItems : d.view === 'mech' ? d.mechItems : d.view === 'opt' ? d.optItems : d.phyItems;
const isRig = d => d.view === 'mech' || d.view === 'opt';
import { EXP, EXPS } from './catalog/index.js';

const RP = { view: 'chem', html: '' };

/* 物理元件类型 → 中文名（与 phy/core.js 的 PART 表同名） */
const PART_CN = {
  battery: '电源', battery2: '电池组', switch: '开关', bulb: '小灯泡', bulbt: '随温度变化灯泡',
  resistor: '定值电阻', rheostat: '滑动变阻器', ammeter: '电流表', voltmeter: '电压表',
  motor: '电动机', coil: '电磁铁', wire: '导线', junction: '接线柱'
};
const fmt = (v, n) => (Math.abs(v) >= 1000 ? v.toFixed(0) : v.toFixed(n == null ? 2 : n));
const rpEsc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const noTag = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/* 物理元件参数说明 */
function partSpec(p) {
  const pr = p.props || {};
  const t = p.type;
  if (t === 'battery') return 'U = ' + fmt(pr.voltage || 0) + ' V';
  if (t === 'battery2') return (pr.cells || 0) + ' 节 · U = ' + fmt(pr.voltage || 0) + ' V';
  if (t === 'resistor') return 'R = ' + fmt(pr.r || 0, 1) + ' Ω';
  if (t === 'rheostat') return '0 ~ ' + fmt(pr.rmax || 0, 0) + ' Ω，现接入 ' + fmt(((pr.rmax || 0) * (pr.ratio == null ? 0 : pr.ratio)) || 0, 1) + ' Ω';
  if (t === 'bulb' || t === 'bulbt') return pr.burned ? '已烧坏' : ('U额 = ' + fmt(pr.rated == null ? 2.5 : pr.rated, 1) + ' V');
  if (t === 'ammeter') return '量程 ' + fmt(pr.range || 0.6, 1) + ' A';
  if (t === 'voltmeter') return '量程 ' + fmt(pr.range || 3, 0) + ' V';
  if (t === 'switch') return pr.closed ? '闭合' : '断开';
  if (t === 'motor') return 'R = ' + fmt(pr.r || 0, 1) + ' Ω';
  return '';
}

/* 当前实验台的报告数据 */
export function rpData(viewArg) {
  /* 报告要跟着「当前实验台」走：载入的教材实验只在它自己的台上生效，
     换了台就当自由探究处理，不再把别台的步骤/记录套到这份报告上 */
  const cur = viewArg || RP.view;
  const def = (EXP.def && EXP.view === cur) ? EXP.def : null;
  const view = def ? EXP.view : cur;
  const steps = def ? (def.steps || []) : [];
  const step = def ? (EXP.step || 0) : 0;
  const score = def ? Math.max(0, Math.min(100, Math.round((EXP.score || 0) - (EXP.pen || 0)))) : null;
  const name = def ? def.name : (docTitleGet() || '未命名实验');
  const chemItems = (C.items || []).map(v => {
    let s = '';
    try { s = nameOf(v.kind) || v.kind; } catch (e) { s = v.kind; }
    const cap = v.cap || v.capML;
    return s + (cap ? '（' + fmt(cap, 0) + ' mL）' : '');
  });
  const phyItems = (P.parts || []).filter(p => p.type !== 'wire' && p.type !== 'junction').map(p => {
    const cn = PART_CN[p.type] || p.type;
    const sp = partSpec(p);
    return cn + (sp ? '（' + sp + '）' : '');
  });
  const rows = (DT.rows || []).map(r => ({ U: r.U, I: r.I, P: r.P }));
  /* 力学：器材 = 当前装置与参数，数据 = M.rows（含参数摘要与读数摘要） */
  const md = MECH[M.model] || null;
  const mechItems = md ? [(md.name || M.model) + '（' + (md.tag || '力学') + '）'].concat(
    (md.params || []).map(p => p.label + ' ' + fmt(M.p[p.k], p.step && p.step < 1 ? 2 : 0) + (p.unit ? ' ' + p.unit : ''))
  ) : [];
  const mechRows = (M.rows || []).slice(-30).map((r, i) => {
    let ps = '', rs = '';
    if (r.model === 'hook') { ps = 'm = ' + r.m + ' kg'; rs = 'G = ' + fmt(r.G) + ' N，x = ' + fmt(r.x) + ' cm，示数 = ' + fmt(r.F) + ' N'; }
    else if (r.model === 'lever') { ps = r.n1 + ' 个 × ' + r.l1 + ' 格 ／ ' + r.n2 + ' 个 × ' + r.l2 + ' 格'; rs = 'F₁L₁ = ' + fmt(r.t1) + '，F₂L₂ = ' + fmt(r.t2) + '，' + (r.bal ? '平衡' : '不平衡'); }
    else if (r.model === 'pulley') { ps = 'm = ' + r.m + ' kg，n = ' + r.n + ' 段'; rs = 'G = ' + fmt(r.G) + ' N，F = ' + fmt(r.F) + ' N'; }
    else if (r.model === 'buoy') { ps = 'm = ' + r.m + ' kg，ρ = ' + r.rho + ' g/cm³，浸入 ' + r.sub + '%'; rs = 'G = ' + fmt(r.G) + ' N，F浮 = ' + fmt(r.Ff) + ' N，示数 = ' + fmt(r.F) + ' N'; }
    else if (r.model === 'friction') { ps = 'm = ' + r.m + ' kg，μ = ' + r.mu; rs = 'N = ' + fmt(r.N) + ' N，f = ' + fmt(r.f) + ' N，示数 = ' + fmt(r.F) + ' N'; }
    else if (r.model === 'incline') { ps = 'm = ' + r.m + ' kg，h = ' + r.h + ' m，L = ' + r.L + ' m，F = ' + r.F + ' N'; rs = 'W有 = ' + fmt(r.Wh) + ' J，W总 = ' + fmt(r.Wt) + ' J，η = ' + fmt(r.eta) + '%'; }
    else if (r.model === 'pressure') { ps = 'm = ' + r.m + ' kg，S = ' + r.S + ' cm²'; rs = 'F = ' + fmt(r.N) + ' N，p = ' + fmt(r.p) + ' kPa'; }
    else if (r.model === 'liquid') { ps = 'ρ = ' + r.rho + ' g/cm³，h = ' + r.h + ' m'; rs = 'p = ' + fmt(r.p) + ' kPa'; }
    else if (r.model === 'work') { ps = 'm = ' + r.m + ' kg，h = ' + r.h + ' m，t = ' + r.t + ' s'; rs = 'W = ' + fmt(r.W) + ' J，P = ' + fmt(r.P) + ' W'; }
    else if (r.model === 'energy') { ps = 'm = ' + r.m + ' kg，h = ' + r.h + ' m'; rs = 'Ep = ' + fmt(r.Ep) + ' J，Ek = ' + fmt(r.Ek) + ' J，v = ' + fmt(r.v) + ' m/s'; }
    else { ps = 'ρ = ' + r.rho + ' g/cm³，h = ' + r.h + ' m'; rs = '各容器液面 ' + r.h + ' m，p = ' + fmt(r.p) + ' kPa'; }
    return { i: i + 1, name: r.name, ps, rs };
  });
  /* 光学：器材 = 当前光具与参数，数据 = O.rows */
  const od = OPT[O.model] || null;
  const optItems = od ? [(od.name || O.model) + '（' + (od.tag || '光学') + '）'].concat(
    (od.params || []).map(p => p.label + ' ' + fmt(O.p[p.k], p.step && p.step < 1 ? 2 : 0) + (p.unit ? ' ' + p.unit : ''))
  ) : [];
  const optRows = (O.rows || []).slice(-30).map((r, i) => {
    let ps = '', rs = '';
    if (r.model === 'reflect') { ps = '入射角 i = ' + r.inc + '°'; rs = '反射角 r = ' + r.ref + '°（r = i）'; }
    else if (r.model === 'mirror') { ps = '物到镜面 ' + r.d + ' m，物高 ' + r.h + ' m'; rs = '像到镜面 ' + r.dh + ' m，像高 ' + r.hh + ' m，正立等大虚像'; }
    else if (r.model === 'refract') { ps = 'i = ' + r.inc + '°，n = ' + r.n; rs = '折射角 r = ' + r.ref + '°（r < i）'; }
    else if (r.model === 'lens') { ps = 'u = ' + r.u + ' cm，f = ' + r.f + ' cm'; rs = 'v = ' + r.v + ' cm，' + r.kind; }
    else if (r.model === 'pinhole') { ps = 'H = ' + r.H + ' cm，u = ' + r.u + ' cm，v = ' + r.v + ' cm'; rs = '像高 h′ = ' + r.hi + ' cm（倒立实像）'; }
    /* v5.97 光：影子 / 色散 / 凹透镜 / 全反射 */
    else if (r.model === 'shadow') { ps = '物高 H = ' + r.H + ' cm，光源距 u = ' + r.u + ' cm，屏距 v = ' + r.v + ' cm'; rs = '影长 L = ' + r.L + ' cm（L/H = ' + r.ratio + '）'; }
    else if (r.model === 'disperse') { ps = '入射角 i = ' + r.inc + '°'; rs = '红光折射角 ' + r.rred + '°，紫光 ' + r.rviolet + '°，紫光多偏折 ' + r.spread + '°'; }
    else if (r.model === 'concave') { ps = 'f = ' + r.f + ' cm，u = ' + r.u + ' cm'; rs = '虚像距 ' + r.v + ' cm，放大 ' + r.mag + ' 倍，' + r.kind; }
    else if (r.model === 'totrefl') { ps = 'i = ' + r.inc + '°，n = ' + r.n; rs = '临界角 C = ' + r.crit + '°，' + (r.tot ? '发生全反射（无折射光）' : '仍有折射光，折射角 ' + r.refr + '°'); }
    /* v5.97 热：温度计 / 熔化 / 沸腾 / 热平衡 */
    else if (r.model === 'thermo') { ps = '温度计量程 -20 ~ 110 ℃'; rs = '平视读数 = ' + r.t + ' ℃'; }
    else if (r.model === 'melt') { ps = '加热时间 t = ' + r.tt + ' min，熔点 48 ℃'; rs = '温度 ' + r.t + ' ℃，' + r.state; }
    else if (r.model === 'boil') { ps = '加热时间 t = ' + r.tt + ' min，沸点 ' + r.bp + ' ℃'; rs = '温度 ' + r.t + ' ℃，' + r.state; }
    else if (r.model === 'heatmix') { ps = '热水 m₁ = ' + r.m1 + ' g / ' + r.t1 + ' ℃，冷水 m₂ = ' + r.m2 + ' g / ' + r.t2 + ' ℃'; rs = '混合末温 ' + r.tmix + ' ℃，Q放 = ' + r.qout + ' kJ，Q吸 = ' + r.qin + ' kJ'; }
    else { ps = '—'; rs = '—'; }
    return { i: i + 1, name: r.name, ps, rs };
  });
  const res = P.res || {};
  const log = (C.log || []).slice(-24).map(x => ({ t: x.t, txt: noTag(x.txt), eq: noTag(x.eq || '') }));
  const now = new Date();
  const stamp = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0') +
    ' ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  return { def, view, name, tag: def ? def.tag : '自由探究', steps, step, done: steps.length ? step >= steps.length : false, score, chemItems, phyItems, mechItems, mechRows, optItems, optRows, rows, res, log, stamp };
}

/* 自动生成结论句 */
function autoConclusion(d) {
  const out = [];
  if (d.done) out.push('本实验全部 ' + d.steps.length + ' 个步骤已完成，得分 ' + d.score + ' 分' + (d.score >= 100 ? '（无错误操作）' : '（有错误操作被扣分）') + '。');
  else if (d.steps.length) out.push('本实验完成 ' + d.step + '/' + d.steps.length + ' 步，尚未做完全部步骤，数据仅供参考。');
  else out.push('自由探究模式，未绑定教材实验步骤。');
  if (d.view === 'mech') {
    if (d.mechItems.length) out.push('实验装置：' + d.mechItems.join('，') + '。');
    if (d.mechRows.length) {
      const last = d.mechRows[d.mechRows.length - 1];
      out.push('力学数据共记录 ' + d.mechRows.length + ' 组，末组（' + last.name + '）：' + last.rs + '。');
    } else out.push('还没有力学数据（点「记录」按钮）。');
    out.push('力学读数要满足前提才等于目标量：测力计先调零、杠杆要静止、摩擦力要匀速直线拉动、浮力要先读空气中的示数、斜面要拉得动（F > mg·h/L）、液体压强要探头已在液体中。');
  } else if (d.view === 'opt') {
    if (d.optItems.length) out.push('实验装置：' + d.optItems.join('，') + '。');
    if (d.optRows.length) {
      const last = d.optRows[d.optRows.length - 1];
      out.push('光与热数据共记录 ' + d.optRows.length + ' 组，末组（' + last.name + '）：' + last.rs + '。');
    } else out.push('还没有光与热数据（点「记录」按钮）。');
    out.push('光路读数也要看前提（做光路实验时）：反射角、入射角都量到法线；平面镜的像是虚像、不能用光屏承接；凸透镜成像要区分 u > f（实像）与 u < f（虚像）；小孔成像是倒立实像，与孔的形状无关。');
  } else if (d.view === 'phy') {
    if (d.rows.length) {
      const last = d.rows[d.rows.length - 1];
      out.push('数据表共记录 ' + d.rows.length + ' 组，末组 U = ' + fmt(last.U) + ' V、I = ' + fmt(last.I, 3) + ' A、P = ' + fmt(last.P) + ' W。');
    } else out.push('数据表还没有记录（接通电路后点「数据表 → 记录」）。');
    if (d.res && d.res.ok) out.push('当前电路已闭合，干路电流约 ' + fmt(Math.abs(d.res.battI || 0), 3) + ' A。');
  } else {
    out.push(d.log.length ? '实验记录共 ' + d.log.length + ' 条现象，可在上方逐条回溯。' : '还没有实验现象记录，先取用器材并加药品。');
    if (d.chemItems.length) out.push('台面上现有器材 ' + d.chemItems.length + ' 件。');
  }
  return out;
}

/* 预览 HTML */
function bodyHTML(d) {
  const stepRows = d.steps.length ? d.steps.map((s, i) =>
    '<tr><td>' + (i + 1) + '</td><td>' + rpEsc(noTag(s.t)) + '</td><td class="' + (i < d.step ? 'ok' : (i === d.step ? 'cur' : '')) + '">' +
      (i < d.step ? '已完成' : (i === d.step ? '进行中' : '未开始')) + '</td></tr>').join('')
    : '<tr><td colspan="3">无（自由探究）</td></tr>';
  const items = itemsOf(d);
  const dataHTML = d.view === 'mech'
    ? (d.mechRows.length
      ? '<table class="rp-t"><thead><tr><th>序号</th><th>实验</th><th>参数</th><th>读数</th></tr></thead><tbody>' +
        d.mechRows.map(r => '<tr><td>' + r.i + '</td><td>' + rpEsc(r.name) + '</td><td>' + rpEsc(r.ps) + '</td><td>' + rpEsc(r.rs) + '</td></tr>').join('') +
        '</tbody></table>'
      : '<p class="rp-mute">还没有力学数据。</p>')
    : d.view === 'opt'
    ? (d.optRows.length
      ? '<table class="rp-t"><thead><tr><th>序号</th><th>实验</th><th>参数</th><th>读数</th></tr></thead><tbody>' +
        d.optRows.map(r => '<tr><td>' + r.i + '</td><td>' + rpEsc(r.name) + '</td><td>' + rpEsc(r.ps) + '</td><td>' + rpEsc(r.rs) + '</td></tr>').join('') +
        '</tbody></table>'
      : '<p class="rp-mute">还没有光与热数据。</p>')
    : d.view === 'phy'
    ? (d.rows.length
      ? '<table class="rp-t"><thead><tr><th>序号</th><th>电压 U/V</th><th>电流 I/A</th><th>功率 P/W</th></tr></thead><tbody>' +
        d.rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + fmt(r.U) + '</td><td>' + fmt(r.I, 3) + '</td><td>' + fmt(r.P) + '</td></tr>').join('') +
        '</tbody></table>'
      : '<p class="rp-mute">数据表为空。</p>')
    : (d.log.length
      ? '<table class="rp-t"><thead><tr><th>时间</th><th>现象 / 记录</th><th>方程式</th></tr></thead><tbody>' +
        d.log.map(x => {
          const hh = new Date(x.t || Date.now());
          return '<tr><td>' + String(hh.getHours()).padStart(2, '0') + ':' + String(hh.getMinutes()).padStart(2, '0') + ':' + String(hh.getSeconds()).padStart(2, '0') +
            '</td><td>' + rpEsc(x.txt) + '</td><td>' + rpEsc(x.eq) + '</td></tr>';
        }).join('') + '</tbody></table>'
      : '<p class="rp-mute">还没有现象记录。</p>');

  return '<div class="rp-doc">' +
    '<div class="rp-hd"><h2>物化实验室 · 实验报告</h2>' +
      '<div class="rp-sub">' + rpEsc(d.name) + '　|　' + VCN[d.view] + '　|　' + rpEsc(d.tag) + '　|　' + rpEsc(d.stamp) + '</div></div>' +
    '<h3>一、实验目的</h3><p>' + rpEsc(noTag(d.def ? d.def.desc : '自由探究：自己取用器材，观察并记录现象。')) + '</p>' +
    '<h3>二、' + (isRig(d) ? '实验装置与参数' : '实验器材') + '（' + items.length + ' 项）</h3>' +
      (items.length ? '<p>' + items.map(rpEsc).join('、') + '</p>' : '<p class="rp-mute">台面上还没有器材。</p>') +
    '<h3>三、实验步骤与完成情况（' + d.step + '/' + d.steps.length + '）</h3>' +
      '<table class="rp-t"><thead><tr><th>步骤</th><th>操作要求</th><th>状态</th></tr></thead><tbody>' + stepRows + '</tbody></table>' +
    '<h3>四、' + (d.view === 'chem' ? '现象记录' : '数据记录') + '</h3>' + dataHTML +
    '<h3>五、结论与反思</h3><ul>' + autoConclusion(d).map(s => '<li>' + rpEsc(s) + '</li>').join('') +
      '<li class="rp-write">（学生填写：本实验说明了什么规律？哪一步最容易出错？）</li></ul>' +
    '<div class="rp-ft">由「物化实验室」自动生成 · 数据来自本机实验台状态 · 可打印存档</div>' +
  '</div>';
}

export function rpRender(view) {
  const d = rpData(view);
  RP.html = bodyHTML(d);
  const body = $('#rp-body');
  if (body) body.innerHTML = RP.html;
  const tag = $('#rp-name');
  if (tag) tag.textContent = d.name + ' · ' + VCN[d.view] + (d.steps.length ? ' · ' + d.step + '/' + d.steps.length + ' 步' : '');
}

export function rpOpen(view) {
  if (view) RP.view = view;
  const mask = $('#rp-mask');
  if (!mask) return;
  mask.classList.add('on');
  rpRender(RP.view);
}
export function rpClose() { const m = $('#rp-mask'); if (m) m.classList.remove('on'); }

/* 导出独立 HTML 文件（内联样式，离线可打开、可 Ctrl+P 打印） */
export function rpExport() {
  if (!lcGate('rep', '报告导出')) return;
  const d = rpData();
  const css = 'body{margin:0;background:#f4f6fa;font-family:-apple-system,"Segoe UI","Microsoft YaHei",sans-serif;color:#1b2739}' +
    '.rp-doc{max-width:820px;margin:24px auto;background:#fff;padding:34px 40px 40px;box-shadow:0 6px 24px rgba(20,40,70,.1);border-radius:10px}' +
    '.rp-hd{border-bottom:2px solid #2f6fed;padding-bottom:12px;margin-bottom:18px}' +
    '.rp-hd h2{margin:0 0 6px;font-size:22px}' +
    '.rp-sub{font-size:12px;color:#6b7c96}' +
    'h3{font-size:15px;margin:22px 0 10px;padding-left:9px;border-left:3px solid #2f6fed}' +
    'p{font-size:13.5px;line-height:1.8;margin:6px 0}' +
    'table.rp-t{width:100%;border-collapse:collapse;font-size:13px}' +
    'table.rp-t th,table.rp-t td{border:1px solid #dde4ef;padding:7px 9px;text-align:left}' +
    'table.rp-t th{background:#f2f6fd;color:#3a4d6b;font-weight:600}' +
    'td.ok{color:#1f9d55}td.cur{color:#c47f00}' +
    '.rp-mute{color:#8a99ae;font-size:12.5px}' +
    '.rp-write{color:#8a99ae}' +
    '.rp-ft{margin-top:26px;font-size:11.5px;color:#9aa8bc;text-align:center;border-top:1px dashed #dde4ef;padding-top:12px}' +
    '@media print{body{background:#fff}.rp-doc{box-shadow:none;margin:0;max-width:none}}';
  const html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>实验报告 · ' + rpEsc(d.name) + '</title><style>' + css + '</style></head><body>' + bodyHTML(d) + '</body></html>';
  const stamp = d.stamp.replace(/[: ]/g, '-');
  const safe = String(d.name).replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
  const fileName = '实验报告-' + safe + '-' + stamp + '.html';
  /* 安卓外壳里 WebView 不处理 blob 下载（没有 DownloadListener），
     走外壳的 saveText() 直接落到系统「下载」目录，微信/文件管理器里能直接打开 */
  const bridge = window.NBAndroid;
  if (bridge && typeof bridge.saveText === 'function') {
    let r = '';
    try { r = String(bridge.saveText(fileName, html)); } catch (e) { r = 'ERR:' + e; }
    if (r.indexOf('OK:') === 0) { toast('已保存到 ' + r.slice(3)); return; }
    toast('保存失败：' + r.replace(/^ERR:/, '') + '（可改用「复制文本」）');
    return;
  }
  try {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('报告已导出为 HTML 文件');
  } catch (e) {
    toast('导出失败，可改用「复制文本」');
  }
}

/* Markdown 文本（粘到笔记 / 聊天里都行） */
export function rpMarkdown() {
  const d = rpData();
  const L = [];
  L.push('# 实验报告 · ' + d.name);
  L.push('');
  L.push('- 学科：' + VCN[d.view] + '　章节：' + d.tag + '　时间：' + d.stamp);
  if (d.steps.length) L.push('- 步骤完成：' + d.step + '/' + d.steps.length + '　得分：' + d.score);
  L.push('');
  L.push('## 一、实验目的');
  L.push(noTag(d.def ? d.def.desc : '自由探究'));
  L.push('');
  L.push('## 二、' + (isRig(d) ? '实验装置与参数' : '实验器材'));
  L.push((itemsOf(d)).join('、') || '（空）');
  L.push('');
  L.push('## 三、步骤与完成情况');
  if (d.steps.length) d.steps.forEach((s, i) => L.push((i + 1) + '. ' + noTag(s.t) + '　【' + (i < d.step ? '已完成' : (i === d.step ? '进行中' : '未开始')) + '】'));
  else L.push('（自由探究，无固定步骤）');
  L.push('');
  L.push('## 四、' + (d.view === 'chem' ? '现象记录' : '数据记录'));
  if (d.view === 'opt') {
    if (d.optRows.length) {
      L.push('| 序号 | 实验 | 参数 | 读数 |'); L.push('| --- | --- | --- | --- |');
      d.optRows.forEach(r => L.push('| ' + r.i + ' | ' + r.name + ' | ' + r.ps + ' | ' + r.rs + ' |'));
    } else L.push('（还没有光与热数据）');
  } else if (d.view === 'mech') {
    if (d.mechRows.length) {
      L.push('| 序号 | 实验 | 参数 | 读数 |'); L.push('| --- | --- | --- | --- |');
      d.mechRows.forEach(r => L.push('| ' + r.i + ' | ' + r.name + ' | ' + r.ps + ' | ' + r.rs + ' |'));
    } else L.push('（还没有力学数据）');
  } else if (d.view === 'phy') {
    if (d.rows.length) { L.push('| 序号 | U/V | I/A | P/W |'); L.push('| --- | --- | --- | --- |'); d.rows.forEach((r, i) => L.push('| ' + (i + 1) + ' | ' + fmt(r.U) + ' | ' + fmt(r.I, 3) + ' | ' + fmt(r.P) + ' |')); }
    else L.push('（数据表为空）');
  } else {
    if (d.log.length) d.log.forEach(x => L.push('- ' + x.txt + (x.eq ? '　`' + x.eq + '`' : '')));
    else L.push('（无记录）');
  }
  L.push('');
  L.push('## 五、结论与反思');
  autoConclusion(d).forEach(s => L.push('- ' + s));
  L.push('- （学生填写：本实验说明了什么规律？哪一步最容易出错？）');
  return L.join('\n');
}

export function rpCopy() {
  const md = rpMarkdown();
  const done = () => toast('报告文本已复制');
  const fail = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = md; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      toast('报告文本已复制');
    } catch (e) { toast('复制失败，请手动从预览里选中'); }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(md).then(done, fail);
  else fail();
}

export function initReport() {
  const mask = $('#rp-mask');
  if (!mask) return;
  $('#rp-close').addEventListener('click', rpClose);
  mask.addEventListener('click', e => { if (e.target === mask) rpClose(); });
  $('#rp-export').addEventListener('click', rpExport);
  $('#rp-copy').addEventListener('click', rpCopy);
  $('#rp-print').addEventListener('click', () => {
    if (!lcGate('rep', '报告打印')) return;
    /* 只打印报告本身：新开窗口塞进同一份 HTML 再调 print */
    try {
      const w = window.open('', '_blank');
      if (!w) { rpExport(); return; }
      w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>实验报告</title>' +
        '<style>body{font-family:"Microsoft YaHei",sans-serif;color:#1b2739;padding:24px}h2{font-size:20px}table{width:100%;border-collapse:collapse;font-size:13px}' +
        'th,td{border:1px solid #dde4ef;padding:6px 8px;text-align:left}th{background:#f2f6fd}h3{font-size:15px;margin:18px 0 8px}</style></head><body>' +
        RP.html + '</body></html>');
      w.document.close();
      setTimeout(() => { try { w.focus(); w.print(); } catch (e) { } }, 300);
    } catch (e) { rpExport(); }
  });
}

export { RP };


