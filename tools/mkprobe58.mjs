/* mkprobe58 — 多级组嵌套（套进/提出/整组操作覆盖子组/防环/复制/撤销/解散） + 题库扩容 120 题与多选判分 */
import fs from 'fs';
let html = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const early = `<script>window.__err = []; window.addEventListener('error', e => window.__err.push(String(e.message || e.error)));</script>`;
const script = `
<script>
setTimeout(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const q = s => document.querySelector(s);
  const qa = s => Array.from(document.querySelectorAll(s));
  const A = window.NB.api, P = window.NB.state.P;
  try {
    /* ---------- 一、多级组嵌套 ---------- */
    const tab = document.querySelector('.tab[data-view="phy"]'); if (tab) tab.click();
    await sleep(200);
    A.preset('series', true);
    await sleep(400);
    const ps = P.parts.slice(0, 4);
    const gIn = A.groupNew(); ps.slice(0, 2).forEach(p => A.groupJoin(gIn, p)); A.groupRename(gIn, '电源组');
    const gIn2 = A.groupNew(); ps.slice(2, 4).forEach(p => A.groupJoin(gIn2, p)); A.groupRename(gIn2, '表灯组');
    const gOut = A.groupNew();
    await sleep(50);
    out.step1 = { groups: P.groups.map(g => g.name + ':' + A.groupParts(g).length), alone: A.groupLevel(gOut) };

    /* 两个子组套进外层（groupPrune 不会拆掉只有子组的外层） */
    const n1 = A.groupNest(gIn, gOut);
    const n2 = A.groupNest(gIn2, gOut);
    A.renderPhy();
    const gOutE = () => P.groups.find(g => g.id === gOut.id);
    out.nest = {
      n1: n1, n2: n2,
      parents: P.groups.map(g => g.name + '←' + ((P.groups.find(x => x.id === g.parent) || {}).name || '顶层')),
      depthOut: A.groupDepth(gOutE()),
      depthIn: A.groupDepth(gIn),
      levelOut: A.groupLevel(gOutE()),
      allParts: A.groupAllParts(gOutE()).length,
      kids: A.groupChildren(gOutE()).length,
      path: A.groupPath(gIn),
      labels: qa('.gbox text').map(t => t.textContent),
      lv: qa('.gbox').map(g => g.getAttribute('data-lv')),
      I: +A.solveCircuit().battI.toFixed(4)
    };
    out.geom = qa('.gbox').map(g => { const r = g.querySelector('rect'); return { lv: g.getAttribute('data-lv'), x: +r.getAttribute('x'), y: +r.getAttribute('y'), w: +r.getAttribute('width'), h: +r.getAttribute('height') }; });

    /* 防环：外层不许套进自己的子组 */
    out.cycle = A.groupNest(gOutE(), gIn);

    /* 整组旋转要覆盖所有子组元件（先等一个历史窗口，让"已嵌套"这个状态进栈） */
    await sleep(1400);
    const before = P.parts.map(p => [p.x, p.y, p.rot || 0]);
    A.groupRotate(gOutE());
    A.renderPhy();
    out.rotate = { moved: P.parts.filter((p, i) => p.x !== before[i][0] || p.y !== before[i][1]).length, total: P.parts.length, rot: P.parts.map(p => p.rot || 0) };
    await sleep(1200);
    A.undo();
    await sleep(400);
    out.undoRotate = { rot: P.parts.map(p => p.rot || 0), x: P.parts.map(p => p.x) };

    /* 属性卡：层级信息 / 套进按钮 / 提出按钮（先测，避免撤销把组冲掉） */
    P.sel = ps[0].id; P.selMulti = []; A.renderPhy(); A.renderPhyInspector();
    await sleep(250);
    out.insp = {
      kv: qa('#phy-inspector .kv').map(k => k.textContent.trim()).filter(t => /分组|层级/.test(t)),
      nestBtns: qa('#phy-inspector [data-grp^="nest:"]').map(b => b.textContent.trim()),
      unnest: qa('#phy-inspector [data-grp="unnest"]').map(b => b.textContent.trim()),
      mergeBtns: qa('#phy-inspector [data-grp^="merge:"]').map(b => b.textContent.trim())
    };
    /* 点「套进 表灯组」：三层嵌套 */
    const nb = q('#phy-inspector [data-grp^="nest:"]');
    if (nb) nb.click();
    await sleep(300);
    out.nest3 = {
      parents: P.groups.map(g => g.name + '←' + ((P.groups.find(x => x.id === g.parent) || {}).name || '顶层')),
      depth: A.groupDepth(P.groups.find(g => g.id === gIn.id)),
      path: A.groupPath(P.groups.find(g => g.id === gIn.id)),
      lv: qa('.gbox').map(g => g.getAttribute('data-lv')),
      status: (q('#phy-status') || {}).textContent
    };
    /* 点「从 X 提出来」：退回两层 */
    P.sel = ps[0].id; A.renderPhyInspector();
    await sleep(200);
    const ub = q('#phy-inspector [data-grp="unnest"]');
    out.unnestBtn = ub ? ub.textContent.trim() : null;
    if (ub) ub.click();
    await sleep(300);
    out.unnest = { parents: P.groups.map(g => g.name + '←' + ((P.groups.find(x => x.id === g.parent) || {}).name || '顶层')), depth: A.groupDepth(P.groups.find(g => g.id === gIn.id)) };

    /* 重建一个外层（上面那步提出子组后，只剩一个子组的空壳外层被自动解散了），再测复制与解散 */
    const gOut2 = A.groupNew();
    A.groupNest(P.groups.find(g => g.name === '电源组'), gOut2);
    A.groupNest(P.groups.find(g => g.name === '表灯组'), gOut2);
    A.renderPhy();
    await sleep(1400);
    const gg = P.groups.find(g => g.id === gOut2.id);
    const cnt0 = { groups: P.groups.length, parts: P.parts.length, wires: P.wires.length };
    const copy = A.duplicateGroup ? A.duplicateGroup(gg) : null;
    await sleep(300);
    out.dup = { g0: cnt0, g1: { groups: P.groups.length, parts: P.parts.length, wires: P.wires.length }, copyName: copy && copy.name, copyKids: copy ? A.groupChildren(copy).length : -1, copyParts: copy ? A.groupAllParts(copy).length : -1, copyI: +A.solveCircuit().battI.toFixed(4), labels: qa('.gbox text').map(t => t.textContent) };
    await sleep(1400);
    A.undo();
    await sleep(400);
    out.undoDup = { groups: P.groups.length, parts: P.parts.length };

    /* 解散外层：整棵子树拆掉，元件全保留 */
    const allN = P.parts.length;
    const gOut3 = P.groups.find(g => g.id === gOut2.id);
    A.groupDisband(gOut3 || P.groups[0]);
    A.renderPhy();
    await sleep(200);
    out.disband = { parts: P.parts.length, allN: allN, names: P.groups.map(g => g.name), ungrouped: P.parts.filter(p => !p.gid).length };

    /* ---------- 二、题库扩容 ---------- */
    A.qzReset();
    A.qzOpen();
    await sleep(300);
    out.bank = {
      total: A.QB.length,
      chem: A.QB.filter(x => x.sub === 'chem').length,
      phy: A.QB.filter(x => x.sub === 'phy').length,
      mul: A.QB.filter(x => x.type === 'mul').length,
      judge: A.QB.filter(x => x.type === 'judge').length,
      choice: A.QB.filter(x => x.type === 'choice').length,
      chemJunior: A.qzCount('chem', '初中'), chemSenior: A.qzCount('chem', '高中'),
      phyJunior: A.qzCount('phy', '初中'), phySenior: A.qzCount('phy', '高中'),
      uniq: new Set(A.QB.map(x => x.id)).size,
      badChoice: A.QB.filter(x => x.type === 'choice' && (x.a < 0 || x.a >= (x.opts || []).length)).map(x => x.id),
      badMul: A.QB.filter(x => x.type === 'mul' && (!Array.isArray(x.a) || x.a.some(k => k < 0 || k >= x.opts.length))).map(x => x.id),
      badJudge: A.QB.filter(x => x.type === 'judge' && typeof x.a !== 'boolean').map(x => x.id),
      noExp: A.QB.filter(x => !x.exp || x.exp.length < 6).map(x => x.id)
    };
    const p30 = A.qzGenerate({ sub: 'all', grade: 'all', count: 30 });
    await sleep(300);
    out.paper30 = { n: p30 ? p30.ids.length : -1, max: p30 ? p30.max : -1, title: p30 && p30.title };
    const mulQ = A.QB.filter(x => x.type === 'mul').find(x => p30 && p30.ids.indexOf(x.id) >= 0);
    let mulRes = null;
    if (mulQ) {
      A.qzAnswer(mulQ.id, mulQ.a.slice());
      const d1 = A.qzGrade(p30).detail.find(d => d.id === mulQ.id);
      A.qzAnswer(mulQ.id, [mulQ.a[0]]);
      const d2 = A.qzGrade(p30).detail.find(d => d.id === mulQ.id);
      A.qzAnswer(mulQ.id, mulQ.a.slice().reverse());
      const d3 = A.qzGrade(p30).detail.find(d => d.id === mulQ.id);
      mulRes = { id: mulQ.id, full: d1.ok, part: d2.ok, reversed: d3.ok, ansText: A.qzAnsText ? A.qzAnsText(mulQ) : 'n/a' };
    }
    out.mulGrade = mulRes;
    p30.ids.forEach(id => { const qq = A.QB.find(x => x.id === id); A.qzAnswer(id, Array.isArray(qq.a) ? qq.a.slice() : qq.a); });
    const gAll = A.qzSubmit();
    out.allRight = { score: gAll.score, max: gAll.max, right: gAll.right, total: gAll.total };
    A.qzRender();
    await sleep(300);
    out.paperUI = {
      mulBoxes: qa('#qz-body .qz-opts.mul').length,
      mulInputs: qa('#qz-body .qz-opts.mul input[type=checkbox]').length,
      mulTips: qa('#qz-body .qz-mul-tip').length,
      tags: (() => { const s = {}; qa('#qz-body .qz-qt .qz-tag').forEach(t => { s[t.textContent] = (s[t.textContent] || 0) + 1; }); return s; })(),
      score: (q('#qz-body .qz-score') || {}).textContent,
      meta: (q('#qz-meta') || {}).textContent
    };
    /* 题库页筛选 */
    q('[data-qt="bank"]').click();
    await sleep(250);
    q('[data-qbtype="mul"]').click();
    await sleep(250);
    out.bankFltr = { tip: (q('#qz-body .qz-tip') || {}).textContent, mulTags: qa('#qz-body .qz-bi .qz-tag').map(t => t.textContent).filter(t => t === '多选').length, items: qa('#qz-body .qz-bi').length };
    q('[data-qbsub="phy"]').click();
    await sleep(250);
    out.bankFltr2 = { items: qa('#qz-body .qz-bi').length };
    q('[data-qbtype="all"]').click(); q('[data-qbsub="all"]').click();
    await sleep(250);
    out.bankAll = qa('#qz-body .qz-bi').length;
    out.ver = window.NB.version;
    out.errs = window.__err || [];
  } catch (err) {
    out.fatal = String(err && err.stack || err);
  }
  const pre = document.createElement('pre'); pre.id = 'T'; pre.textContent = JSON.stringify(out);
  document.body.appendChild(pre);
}, 600);
</script>`;
html = html.replace('</head>', early + '</head>').replace('</body>', script + '</body>');
fs.writeFileSync('probe58.html', html);
console.log('probe58.html 已生成');
