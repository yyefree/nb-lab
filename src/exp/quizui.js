/* exp/quizui.js — 习题试卷面板（组卷 / 试卷 / 题库 / 我的试卷 / 班级）
   v5.23：组卷支持按章节与难度筛选；试卷支持填空 / 计算 / 实验探究三种新题型；
   班级页加成绩统计柱状图，并支持导出 Excel 多表（成绩单 / 作业统计 / 分数分布）。 */
import { $ } from '../core/util.js';
import { QB, QZ, QZ_TYPE, QZ_LV, qzAnsText, qzScoreRate, qzPool, qzCount, qzChapters, qzGenerate, qzAnswer, qzGrade, qzSubmit, qzSavePaper, qzLoadPaper, qzDelPaper, clsAdd, clsDel, clsAddStudents, clsAssign, clsRecord, clsStats, clsCSV, clsXLS, qzSaveLocal, qzLoadLocal, BAL_NICE } from './quiz.js';
import { lcAllow, lcOpenPanel } from '../license/license.js';

const QSUBJ = { chem: '化学', phy: '物理', mech: '物理力学', opt: '物理光与热', all: '综合' };
const qesc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function segAttr(list, cur, attr) {
  return list.map(([v, t]) => `<button class="${String(v) === String(cur) ? 'on' : ''}" data-${attr}="${v}">${t}</button>`).join('');
}
const TYPE_LIST = [['all', '全部'], ['choice', '单选'], ['mul', '多选'], ['judge', '判断'], ['fill', '填空'], ['calc', '计算'], ['exp', '探究'], ['balance', '配平']];

export function qzOpen(tab) {
  qzLoadLocal();
  if (tab) QZ.tab = tab;
  const mask = $('#qz-mask');
  if (mask) mask.classList.add('on');
  qzRender();
}
export function qzClose() {
  const mask = $('#qz-mask');
  if (mask) mask.classList.remove('on');
}
export function qzRender() {
  const body = $('#qz-body');
  if (!body) return;
  Array.prototype.forEach.call($('#qz-tabs').children, b => b.classList.toggle('on', b.dataset.qt === QZ.tab));
  const meta = $('#qz-meta');
  if (meta) {
    meta.innerHTML = `<span class="qz-chip">题库 ${QB.length} 题</span>
      <span class="qz-chip">化学 ${qzCount('chem', 'all')}</span>
      <span class="qz-chip">物理 ${qzCount('phy', 'all')}</span>
      <span class="qz-chip">客观 ${QB.filter(q => q.type === 'choice' || q.type === 'mul' || q.type === 'judge').length}</span>
      <span class="qz-chip">填空 ${QB.filter(q => q.type === 'fill').length}</span>
      <span class="qz-chip">计算 ${QB.filter(q => q.type === 'calc').length}</span>
      <span class="qz-chip">探究 ${QB.filter(q => q.type === 'exp').length}</span>
      <span class="qz-chip">配平 ${QB.filter(q => q.type === 'balance').length}</span>
      <span class="qz-chip">已存试卷 ${QZ.papers.length}</span>
      <span class="qz-chip">班级 ${QZ.classes.length}</span>`;
  }
  if (QZ.tab === 'gen') body.innerHTML = viewGen();
  else if (QZ.tab === 'paper') body.innerHTML = viewPaper();
  else if (QZ.tab === 'bank') body.innerHTML = viewBank();
  else if (QZ.tab === 'mine') body.innerHTML = viewMine();
  else if (lcAllow('cls')) { body.innerHTML = viewCls(); drawClsChart(); }
  else body.innerHTML = viewClsLock();
}

function viewGen() {
  const pool = qzPool();
  const n = pool.length;
  const byType = { choice: 0, mul: 0, judge: 0, fill: 0, calc: 0, exp: 0, balance: 0 };
  pool.forEach(q => { byType[q.type] = (byType[q.type] || 0) + 1; });
  const chs = qzChapters(QZ.sub, QZ.grade);
  const chOpts = ['<option value="all">全部章节（' + chs.length + ' 个）</option>']
    .concat(chs.map(c => `<option value="${qesc(c)}" ${QZ.ch === c ? 'selected' : ''}>${qesc(c)}</option>`)).join('');
  return `<div class="qz-gen">
    <h4>组一份卷子</h4>
    <div class="qz-row"><label>学科</label><div class="cf-seg" data-qseg="sub">${segAttr([['chem', '化学'], ['phy', '物理'], ['mech', '物理力学'], ['opt', '物理光与热'], ['all', '综合']], QZ.sub, 'qsub')}</div></div>
    <div class="qz-row"><label>学段</label><div class="cf-seg" data-qseg="grade">${segAttr([['初中', '初中'], ['高中', '高中'], ['all', '全学段']], QZ.grade, 'qgrade')}</div></div>
    <div class="qz-row"><label>章节</label><select class="cf-search qz-sel" id="qz-ch">${chOpts}</select></div>
    <div class="qz-row"><label>难度</label><div class="cf-seg" data-qseg="lv">${segAttr([['all', '全部'], [1, '基础'], [2, '理解'], [3, '综合']], QZ.lv, 'qlv')}</div></div>
    <div class="qz-row"><label>题量</label><div class="cf-seg" data-qseg="count">${segAttr([[5, '5 题'], [10, '10 题'], [15, '15 题'], [20, '20 题'], [25, '25 题'], [30, '30 题']], String(QZ.count), 'qcount')}</div></div>
    <p class="qz-tip">当前条件下可抽题 <b>${n}</b> 道（单选 ${byType.choice || 0} / 多选 ${byType.mul || 0} / 判断 ${byType.judge || 0} / 填空 ${byType.fill || 0} / 计算 ${byType.calc || 0} / 探究 ${byType.exp || 0} / 配平 ${byType.balance || 0}）；每题 10 分，满分 = 题量 × 10。
      客观题全对才得分，填空题按空给分，计算题在容差内算对，实验探究按要点命中比例给分，配平题按最简整数系数判分（比例对但不最简给一半分）。</p>
    <div class="qz-actions"><button class="btn primary" id="qz-gen">生成试卷并开始</button></div>
  </div>`;
}

/* 单题的作答控件（三种新题型各一套） */
function qzBody(q, mine) {
  const id = q.id;
  if (q.type === 'judge') {
    return `<div class="qz-opts judge">
      <label class="${mine === true ? 'sel' : ''}"><input type="radio" name="q_${id}" data-qid="${id}" data-val="1" ${mine === true ? 'checked' : ''}>正确</label>
      <label class="${mine === false ? 'sel' : ''}"><input type="radio" name="q_${id}" data-qid="${id}" data-val="0" ${mine === false ? 'checked' : ''}>错误</label></div>`;
  }
  if (q.type === 'mul') {
    const mulMine = Array.isArray(mine) ? mine : [];
    return `<div class="qz-opts mul">${q.opts.map((o, k) => `<label class="${mulMine.indexOf(k) >= 0 ? 'sel' : ''}"><input type="checkbox" data-qid="${id}" data-val="${k}" ${mulMine.indexOf(k) >= 0 ? 'checked' : ''}>${'ABCD'[k]}. ${qesc(o)}</label>`).join('')}</div>
      <div class="qz-mul-tip">多选题：选全且不选错才得分（${q.a.length} 个正确选项）</div>`;
  }
  if (q.type === 'balance') {
    const b = q.bl || { L: [], R: [], ans: [] };
    const arr = Array.isArray(mine) ? mine : [];
    const ro = (QZ.paper && QZ.paper.submitted) ? ' readonly' : '';
    let k = 0;
    const box = () => {
      const i = k++;
      return `<input class="qz-bal-in" type="text" inputmode="numeric" maxlength="3" data-qbal="${id}" data-bk="${i}"${ro} value="${arr[i] == null || arr[i] === '' ? '' : qesc(arr[i])}">`;
    };
    const left = b.L.map(f => box() + `<span class="qz-bal-sp">${qesc(BAL_NICE(f))}</span>`).join('<span class="qz-bal-plus">+</span>');
    const right = b.R.map(f => box() + `<span class="qz-bal-sp">${qesc(BAL_NICE(f))}</span>`).join('<span class="qz-bal-plus">+</span>');
    return `<div class="qz-bal">${left}<span class="qz-bal-arrow">→</span>${right}</div>
      <div class="qz-mul-tip">配平题：按顺序填最简整数系数，系数为 1 也要填 1；比例正确但不最简只给一半分</div>`;
  }
  if (q.type === 'fill') {
    const arr = Array.isArray(mine) ? mine : [];
    return `<div class="qz-fill">${(q.blanks || []).map((b, i) =>
      `<label><span>${qesc(b)}</span><input class="qz-input" data-qfill="${id}" data-bi="${i}" value="${qesc(arr[i] || '')}" placeholder="填答案"></label>`).join('')}</div>
      <div class="qz-mul-tip">填空题：同一空有多种写法时按常见同义答案判定，错别字或多余单位可能判错</div>`;
  }
  if (q.type === 'calc') {
    return `<div class="qz-fill"><label><span>答案</span><input class="qz-input num" data-qcalc="${id}" value="${qesc(mine == null ? '' : mine)}" placeholder="只填数值">${q.unit ? `<i class="qz-unit">${qesc(q.unit)}</i>` : ''}</label></div>
      <div class="qz-mul-tip">计算题：填数值即可，单位不用填；判分按容差，超出容差不得分</div>`;
  }
  if (q.type === 'exp') {
    return `<textarea class="qz-textarea" data-qexp="${id}" placeholder="写出你的操作、现象与结论（答出关键要点即可）">${qesc(typeof mine === 'string' ? mine : '')}</textarea>
      <div class="qz-mul-tip">实验探究题：按要点命中的比例给分，不要求字句与答案完全一致</div>`;
  }
  return `<div class="qz-opts">${q.opts.map((o, k) => `<label class="${mine === k ? 'sel' : ''}"><input type="radio" name="q_${id}" data-qid="${id}" data-val="${k}" ${mine === k ? 'checked' : ''}>${'ABCD'[k]}. ${qesc(o)}</label>`).join('')}</div>`;
}

function viewPaper() {
  const p = QZ.paper;
  if (!p) return `<div class="qz-empty">还没有试卷。到「组卷」里点一下「生成试卷并开始」。</div>`;
  const g = qzGrade(p);
  return `<div class="qz-paper">
    <div class="qz-phead">
      <div><b>${qesc(p.title)}</b><span class="qz-sub">${new Date(p.at).toLocaleString('zh-CN')} · ${p.ids.length} 题 · 满分 ${p.max}</span></div>
      <div class="qz-score ${p.submitted ? 'on' : ''}">${p.submitted ? g.score + ' / ' + g.max : '未提交'}</div>
    </div>
    ${p.ids.map((id, i) => {
      const q = QB.find(x => x.id === id);
      if (!q) return '';
      const mine = p.answers[id];
      const rate = qzScoreRate(q, mine);
      const ok = rate >= 0.999;
      const ans = qzAnsText(q);
      return `<div class="qz-q ${p.submitted ? (ok ? 'ok' : (rate > 0 ? 'part' : 'bad')) : ''}">
        <div class="qz-qt"><span class="qz-no">${i + 1}</span>
          <span class="qz-tag ${q.type === 'mul' ? 'mul' : (q.type === 'calc' || q.type === 'exp' ? 'mul' : '')}">${QZ_TYPE[q.type] || '单选'}</span>
          <span class="qz-tag lv">${q.grade}·${q.ch}</span>
          <span class="qz-tag lvk${q.lv}">${QZ_LV[q.lv] || ''}</span>${qesc(q.q)}</div>
        ${qzBody(q, mine)}
        ${p.submitted ? `<div class="qz-ans">${ok ? '✔ 答对' : (rate > 0 ? '◑ 部分正确' : '✘ 答错')}${q.type === 'fill' || q.type === 'calc' || q.type === 'exp' || q.type === 'balance' ? ` · 本题 ${(rate * 10).toFixed(1)} / 10 分` : ''} · 参考答案：<b>${qesc(ans)}</b><div class="qz-exp">${qesc(q.exp)}</div></div>` : ''}
      </div>`;
    }).join('')}
    <div class="qz-actions">
      ${p.submitted ? '' : '<button class="btn primary" id="qz-submit">提交并判分</button>'}
      <button class="btn" id="qz-save">保存到我的试卷</button>
      <button class="btn" id="qz-again">换一份</button>
    </div>
  </div>`;
}

function viewBank() {
  const kw = (QZ.kw || '').trim();
  const bsub = QZ.bsub || 'all', bgrade = QZ.bgrade || 'all', btype = QZ.btype || 'all';
  const bch = QZ.bch || 'all', blv = QZ.blv || 'all';
  const list = QB.filter(q => (bsub === 'all' || q.sub === bsub) && (bgrade === 'all' || q.grade === bgrade)
    && (btype === 'all' || q.type === btype) && (bch === 'all' || q.ch === bch) && (blv === 'all' || String(q.lv) === String(blv))
    && (!kw || (q.q + q.ch + (q.opts || []).join('') + (q.blanks || []).join('')).indexOf(kw) >= 0));
  const chs = qzChapters(bsub === 'all' ? 'all' : bsub, bgrade === 'all' ? 'all' : bgrade);
  const chOpts = ['<option value="all">全部章节</option>']
    .concat(chs.map(c => `<option value="${qesc(c)}" ${bch === c ? 'selected' : ''}>${qesc(c)}</option>`)).join('');
  return `<div class="qz-bank">
    <div class="qz-row"><label>学科</label><div class="cf-seg" data-qbseg="sub">${segAttr([['all', '全部'], ['chem', '化学'], ['phy', '物理'], ['mech', '物理力学'], ['opt', '物理光与热']], bsub, 'qbsub')}</div></div>
    <div class="qz-row"><label>学段</label><div class="cf-seg" data-qbseg="grade">${segAttr([['all', '全部'], ['初中', '初中'], ['高中', '高中']], bgrade, 'qbgrade')}</div></div>
    <div class="qz-row"><label>题型</label><div class="cf-seg" data-qbseg="type">${segAttr(TYPE_LIST, btype, 'qbtype')}</div></div>
    <div class="qz-row"><label>章节</label><select class="cf-search qz-sel" id="qz-bch">${chOpts}</select></div>
    <div class="qz-row"><label>难度</label><div class="cf-seg" data-qbseg="lv">${segAttr([['all', '全部'], [1, '基础'], [2, '理解'], [3, '综合']], blv, 'qblv')}</div></div>
    <p class="qz-tip">筛选结果 <b>${list.length}</b> 题（题库共 ${QB.length} 题）</p>
    ${list.length ? list.map((q, i) => `<div class="qz-bi">
      <div class="qz-qt"><span class="qz-no">${i + 1}</span><span class="qz-tag">${QSUBJ[q.sub]}</span><span class="qz-tag ${q.type === 'mul' ? 'mul' : ''}">${QZ_TYPE[q.type] || '单选'}</span><span class="qz-tag lv">${q.grade}·${q.ch}</span><span class="qz-tag lvk${q.lv}">${QZ_LV[q.lv] || ''}</span>${qesc(q.q)}</div>
      ${(q.opts || []).length ? `<div class="qz-bopt">${q.opts.map((o, k) => 'ABCD'[k] + '. ' + qesc(o)).join('　')}</div>` : ''}
      <div class="qz-bans">答案：<b>${qesc(qzAnsText(q))}</b></div>
      <div class="qz-exp">${qesc(q.exp)}</div>
    </div>`).join('') : '<div class="qz-empty">没有匹配的题目。</div>'}
  </div>`;
}

function viewMine() {
  if (!QZ.papers.length) return `<div class="qz-empty">还没有保存的试卷。做完一份点「保存到我的试卷」。</div>`;
  return `<div class="qz-list">${QZ.papers.map(p => `<div class="qz-item">
    <div class="qz-it"><b>${qesc(p.title)}</b><span class="qz-sub">${new Date(p.at).toLocaleString('zh-CN')} · ${p.submitted ? '得分 ' + p.score + '/' + p.max : '未提交'}</span></div>
    <div class="qz-ia"><button class="btn sm" data-qopen="${p.id}">打开</button><button class="btn sm danger" data-qdel="${p.id}">删除</button></div>
  </div>`).join('')}</div>`;
}

/* 班级管理是授权版能力：未授权时给一块说明，而不是空着一个不能用的页 */
function viewClsLock() {
  return `<div class="lic-lock">
    <b>班级管理需要授权</b>
    <p>建班级、批量导入学生名单、把试卷布置成作业、成绩统计与导出 Excel / 图表 PNG，属于授权版（教师版 / 学校版）能力。<br>
    免费版的实验台、闯关、试卷、报告查看与复制文本都不受影响。</p>
    <button class="btn primary" id="qz-cls-unlock">去激活授权码</button>
  </div>`;
}

function viewCls() {
  const stats = clsStats();
  const sel = QZ.clsSel && QZ.classes.find(c => c.id === QZ.clsSel);
  return `<div class="qz-cls">
    <div class="qz-cadd">
      <input class="cf-search" id="qz-cls-name" placeholder="新建班级名称，如 初三(2)班">
      <button class="btn sm primary" id="qz-cls-add">新建班级</button>
    </div>
    ${stats.length ? `<div class="qz-ctable">
      <div class="qz-th"><span>班级</span><span>学生</span><span>作业</span><span>已交</span><span>平均</span><span></span></div>
      ${stats.map(s => `<div class="qz-tr ${QZ.clsSel === s.id ? 'on' : ''}" data-qcls="${s.id}">
        <span>${qesc(s.name)}</span><span>${s.students}</span><span>${s.assigns}</span><span>${s.done}/${s.total}</span>
        <span>${s.avg == null ? '—' : (s.avg * 100).toFixed(1) + '%'}</span>
        <span><button class="btn sm danger" data-qclsdel="${s.id}">删</button></span></div>`).join('')}
    </div>` : '<div class="qz-empty">还没有班级。上面输入名称新建一个，再把学生名字批量粘进来。</div>'}
    ${sel ? `<div class="qz-cdetail">
      <h4>${qesc(sel.name)} · 学生 ${sel.students.length} 人</h4>
      <div class="qz-cadd">
        <input class="cf-search" id="qz-stu-names" placeholder="学生姓名，多个用逗号分隔：张三,李四,王五">
        <button class="btn sm primary" id="qz-stu-add">添加学生</button>
        <button class="btn sm" id="qz-assign" ${QZ.paper ? '' : 'disabled'}>把当前试卷作为作业布置</button>
        <button class="btn sm" id="qz-cls-export" title="导出本班成绩为 CSV（Excel 可直接打开）">⬇ 导出 CSV</button>
        <button class="btn sm" id="qz-cls-xls" title="导出为 Excel 工作簿，含成绩单 / 作业统计 / 分数分布三张表">⬇ 导出 Excel 多表</button>
        <button class="btn sm" id="qz-cls-png" title="把下面的统计图导出为 PNG">⬇ 图表 PNG</button>
      </div>
      <div class="qz-chartbox">
        <canvas id="qz-chart" width="1440" height="500"></canvas>
        <div class="qz-legend"><i class="b1"></i>每次作业平均分（%）<i class="b2"></i>及格率（%）</div>
      </div>
      ${sel.students.length ? `<div class="qz-stable">
        <div class="qz-th"><span>姓名</span><span>作业</span><span>成绩</span><span>操作</span></div>
        ${sel.students.map(s => `<div class="qz-tr">
          <span>${qesc(s.name)}</span><span>${s.records.length}</span>
          <span>${s.records.length ? s.records.map(r => (r.score === null ? '<i class="qz-pend">待交</i>' : r.score + ' 分')).join('、') : '—'}</span>
          <span><button class="btn sm" data-qrec="${s.id}">录入分数</button></span></div>`).join('')}
      </div>` : '<div class="qz-tip">还没有学生。</div>'}
    </div>` : ''}
  </div>`;
}

/* ---------- 班级成绩统计图（原生 canvas，柱：平均分；柱：及格率） ---------- */
function drawClsChart() {
  const cvs = $('#qz-chart');
  if (!cvs || !cvs.getContext) return;
  const ctx = cvs.getContext('2d');
  const W = cvs.width, H = cvs.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
  const cls = QZ.classes.find(c => c.id === QZ.clsSel);
  const pad = { l: 66, r: 24, t: 28, b: 96 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  /* 网格与纵轴 */
  ctx.font = '21px system-ui,-apple-system,"Segoe UI",sans-serif';
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let v = 0; v <= 100; v += 25) {
    const y = pad.t + ih - ih * v / 100;
    ctx.strokeStyle = v === 0 ? '#dfe6f2' : '#eff3f9';
    ctx.lineWidth = v === 0 ? 1.6 : 1;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
    ctx.fillStyle = '#93a0b3'; ctx.fillText(v + '%', pad.l - 12, y);
  }
  if (!cls || !cls.assigns.length) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#93a0b3';
    ctx.fillText('还没有布置作业：把当前试卷作为作业布置后，这里会出现每次作业的平均分与及格率', W / 2, H / 2);
    return;
  }
  const rows = cls.assigns.map((a, i) => {
    const arr = cls.students.map(s => s.records.find(r => r.assignId === a.id)).filter(r => r && r.score !== null)
      .map(r => r.score / (r.max || 100) * 100);
    return {
      name: (a.title || ('作业' + (i + 1))),
      avg: arr.length ? arr.reduce((x, y) => x + y, 0) / arr.length : null,
      pass: arr.length ? arr.filter(v => v >= 60).length / arr.length * 100 : null,
      n: arr.length
    };
  });
  const slot = iw / rows.length;
  const bw = Math.max(18, Math.min(64, slot * 0.26));
  const gap = 5;
  /* 按列宽截断文字，避免压到相邻柱子 */
  const fit = (t, maxW) => {
    if (ctx.measureText(t).width <= maxW) return t;
    let s = t;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  };
  rows.forEach((r, i) => {
    const cx = pad.l + slot * (i + 0.5);
    const bars = [[r.avg, '#4f8ef7', -1], [r.pass, '#3fbf7f', 1]];
    bars.forEach(([v, col, dir]) => {
      if (v == null) return;
      const h = ih * Math.min(100, v) / 100;
      const x = cx + (dir < 0 ? -bw - gap : gap);
      const y = pad.t + ih - h;
      const grd = ctx.createLinearGradient(0, y, 0, pad.t + ih);
      grd.addColorStop(0, col); grd.addColorStop(1, col + 'cc');
      ctx.fillStyle = grd;
      const rr = Math.min(6, bw / 2);
      ctx.beginPath();
      ctx.moveTo(x, pad.t + ih);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.lineTo(x + bw - rr, y);
      ctx.quadraticCurveTo(x + bw, y, x + bw, y + rr);
      ctx.lineTo(x + bw, pad.t + ih);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#55637c';
      ctx.font = 'bold 20px system-ui,sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(v.toFixed(0), x + bw / 2, y - 7);
    });
    ctx.font = '20px system-ui,sans-serif';
    ctx.fillStyle = '#55637c'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(fit(r.name, slot - 10), cx, pad.t + ih + 14);
    ctx.fillStyle = '#93a0b3';
    ctx.fillText(r.n ? ('已交 ' + r.n + ' 人') : '未交', cx, pad.t + ih + 46);
  });
}

/* ---------- 下载小工具 ---------- */
function qzDownload(name, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function qzStamp() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/* ---------- 事件 ---------- */
export function bindQuiz() {
  const mask = $('#qz-mask');
  if (!mask || mask.__b) return;
  mask.__b = true;
  mask.addEventListener('click', e => {
    if (e.target === mask) { qzClose(); return; }
    const t = e.target.closest('[data-qt]');
    if (t) { QZ.tab = t.dataset.qt; qzRender(); return; }
    const s = e.target.closest('[data-qsub],[data-qgrade],[data-qcount],[data-qlv]');
    if (s) {
      if (s.dataset.qsub) { QZ.sub = s.dataset.qsub; QZ.ch = 'all'; }
      if (s.dataset.qgrade) { QZ.grade = s.dataset.qgrade; QZ.ch = 'all'; }
      if (s.dataset.qcount) QZ.count = +s.dataset.qcount;
      if (s.dataset.qlv) QZ.lv = s.dataset.qlv;
      qzSaveLocal(); qzRender(); return;
    }
    if (e.target.id === 'qz-gen') { qzGenerate(); qzRender(); return; }
    /* 题库筛选（学科 / 学段 / 题型 / 难度） */
    const bf = e.target.closest('[data-qbsub],[data-qbgrade],[data-qbtype],[data-qblv]');
    if (bf) {
      if (bf.dataset.qbsub) { QZ.bsub = bf.dataset.qbsub; QZ.bch = 'all'; }
      if (bf.dataset.qbgrade) { QZ.bgrade = bf.dataset.qbgrade; QZ.bch = 'all'; }
      if (bf.dataset.qbtype) QZ.btype = bf.dataset.qbtype;
      if (bf.dataset.qblv) QZ.blv = bf.dataset.qblv;
      qzSaveLocal(); qzRender(); return;
    }
    if (e.target.id === 'qz-submit') { qzSubmit(); qzRender(); return; }
    if (e.target.id === 'qz-save') { qzSavePaper(); qzRender(); return; }
    if (e.target.id === 'qz-again') { qzGenerate(); qzRender(); return; }
    const op = e.target.closest('[data-qopen]');
    if (op) { qzLoadPaper(op.dataset.qopen); qzRender(); return; }
    const dl = e.target.closest('[data-qdel]');
    if (dl) { qzDelPaper(dl.dataset.qdel); qzRender(); return; }
    if (e.target.id === 'qz-cls-unlock') { lcOpenPanel(); return; }
    if (e.target.id === 'qz-cls-add') {
      const inp = $('#qz-cls-name');
      const c = clsAdd(inp ? inp.value : '');
      if (c) { QZ.clsSel = c.id; qzRender(); }
      return;
    }
    const cd = e.target.closest('[data-qcls]');
    if (cd) { QZ.clsSel = cd.dataset.qcls; qzRender(); return; }
    const cdd = e.target.closest('[data-qclsdel]');
    if (cdd) {
      clsDel(cdd.dataset.qclsdel);
      if (QZ.clsSel === cdd.dataset.qclsdel) QZ.clsSel = null;
      qzRender(); return;
    }
    if (e.target.id === 'qz-stu-add') {
      const inp = $('#qz-stu-names');
      const n = clsAddStudents(QZ.clsSel, inp ? inp.value : '');
      if (n) qzRender();
      return;
    }
    if (e.target.id === 'qz-cls-export') {
      const csv = clsCSV(QZ.clsSel);
      if (!csv) return;
      const c = QZ.classes.find(x => x.id === QZ.clsSel);
      qzDownload(`班级成绩_${(c ? c.name : '班级')}_${qzStamp()}.csv`, '\ufeff' + csv, 'text/csv;charset=utf-8');
      return;
    }
    if (e.target.id === 'qz-cls-xls') {
      const xml = clsXLS(QZ.clsSel);
      if (!xml) return;
      const c = QZ.classes.find(x => x.id === QZ.clsSel);
      qzDownload(`班级成绩_${(c ? c.name : '班级')}_${qzStamp()}.xls`, xml, 'application/vnd.ms-excel;charset=utf-8');
      return;
    }
    if (e.target.id === 'qz-cls-png') {
      const cvs = $('#qz-chart');
      if (!cvs) return;
      const c = QZ.classes.find(x => x.id === QZ.clsSel);
      const a = document.createElement('a');
      a.href = cvs.toDataURL('image/png');
      a.download = `班级统计图_${(c ? c.name : '班级')}_${qzStamp()}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      return;
    }
    if (e.target.id === 'qz-assign') {
      const a = clsAssign(QZ.clsSel);
      if (a) qzRender();
      return;
    }
    const rec = e.target.closest('[data-qrec]');
    if (rec) {
      const v = window.prompt('输入该学生的分数（0 - ' + ((QZ.paper && QZ.paper.max) || 100) + '）', '');
      if (v != null && v !== '') { clsRecord(QZ.clsSel, rec.dataset.qrec, v); qzRender(); }
      return;
    }
  });
  /* 选择型题型作答：change 事件，避免 click 冒泡干扰 */
  mask.addEventListener('change', e => {
    const r = e.target.closest('input[data-qid]');
    if (!r) return;
    const q = QB.find(x => x.id === r.dataset.qid);
    if (!q) return;
    const wrap = r.closest('.qz-opts');
    if (q.type === 'mul') {
      const picked = [];
      if (wrap) Array.prototype.forEach.call(wrap.querySelectorAll('input[data-qid]'), inp => { if (inp.checked) picked.push(+inp.dataset.val); });
      qzAnswer(r.dataset.qid, picked.sort((a, b) => a - b));
    } else {
      qzAnswer(r.dataset.qid, q.type === 'judge' ? r.dataset.val === '1' : +r.dataset.val);
    }
    if (wrap) Array.prototype.forEach.call(wrap.querySelectorAll('label'), l => l.classList.toggle('sel', !!l.querySelector('input:checked')));
  });
  /* 填空 / 计算 / 实验探究：边输边记，不重渲染（避免抢焦点） */
  mask.addEventListener('input', e => {
    const t = e.target;
    if (!t || !t.dataset) return;
    if (t.dataset.qfill) {
      const id = t.dataset.qfill, i = +t.dataset.bi;
      const q = QB.find(x => x.id === id);
      if (!q) return;
      const cur = Array.isArray(QZ.paper.answers[id]) ? QZ.paper.answers[id].slice() : [];
      while (cur.length < (q.blanks || []).length) cur.push('');
      cur[i] = t.value;
      qzAnswer(id, cur);
      return;
    }
    if (t.dataset.qcalc) { qzAnswer(t.dataset.qcalc, t.value); return; }
    if (t.dataset.qexp) { qzAnswer(t.dataset.qexp, t.value); return; }
    if (t.dataset.qbal) {
      /* 配平题：把同一题的所有系数框读成一个数组 */
      const id = t.dataset.qbal;
      const q = QB.find(x => x.id === id);
      if (!q) return;
      const n = (q.blanks || []).length;
      const cur = new Array(n).fill('');
      Array.prototype.forEach.call(mask.querySelectorAll(`input[data-qbal="${id}"]`), el => {
        const i = +el.dataset.bk;
        if (i >= 0 && i < n) cur[i] = el.value.trim();
      });
      qzAnswer(id, cur);
      return;
    }
  });
  const search = $('#qz-search');
  if (search) search.addEventListener('input', () => { QZ.kw = search.value; if (QZ.tab === 'bank') qzRender(); });
  /* 章节下拉（组卷 / 题库） */
  mask.addEventListener('change', e => {
    if (e.target.id === 'qz-ch') { QZ.ch = e.target.value; qzSaveLocal(); qzRender(); }
    if (e.target.id === 'qz-bch') { QZ.bch = e.target.value; qzSaveLocal(); qzRender(); }
  });
  const close = $('#qz-close');
  if (close) close.addEventListener('click', qzClose);
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mask.classList.contains('on')) { qzClose(); }
  });
  qzLoadLocal();
}
