/* mkprobe91.mjs — v5.50 探针：量筒 / 视线读数误差（平视准、仰视偏小、俯视偏大） */
import fs from 'fs';
const dist = fs.readFileSync('dist/NB虚拟实验室.html', 'utf8');
const js = `
(async () => {
  const A = window.NB.api, S = window.NB.state;
  const out = { err: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const find = k => S.C.items.filter(x => x.kind === k);
  const btn = a => document.querySelector('#chem-inspector button[data-act="' + a + '"]');
  try {
    document.querySelector('.tab[data-view="chem"]').click();
    await sleep(250);
    out.chemCount = NB.catalog.chem.length;
    out.tools = document.querySelectorAll('#chem-tools .tool').length;

    /* ---- 1. 量筒 + 读数 ---- */
    S.C.items.length = 0; S.C.next = 1; S.C.sel = null; S.C.log = []; A.renderChem();
    const cy = A.addItem('cylinder');
    A.addReagent(cy, 'hcl'); A.addReagent(cy, 'hcl');
    A.renderChem();
    await sleep(400);
    out.s1 = { vol: +cy.vol.toFixed(1), inDom: !!document.querySelector('#chem-svg .item-g[data-id="' + cy.id + '"]'),
      level: A.cylRead(cy).read };
    cy.eye = 'up'; out.s2_up = A.cylRead(cy).read;
    cy.eye = 'down'; out.s2_down = A.cylRead(cy).read;
    cy.eye = 'level';

    /* 属性卡：三个视线按钮 + 不出现加热按钮 */
    S.C.sel = cy.id; A.renderChem(); A.renderInspector();
    await sleep(300);
    out.s3_btns = { level: !!btn('eye'), lamp: !!btn('lamp'), dilute: !!btn('dilute') };
    const bu = document.querySelector('#chem-inspector button[data-eye="up"]');
    out.s3_upBtn = !!bu; if (bu) bu.click();
    await sleep(400);
    out.s3_after = { eye: cy.eye, log: (S.C.log.map(x => String(x.txt || '').replace(/<[^>]+>/g, '')).filter(s => s.indexOf('仰视') >= 0)[0] || null) };

    /* ---- 2. 模板：仰视与俯视 ---- */
    const i1 = NB.catalog.chem.findIndex(e => e.name === '仰视与俯视：量筒读数的误差');
    out.tplIdx1 = i1;
    A.expStart('chem', i1);
    await sleep(900);
    const c2 = find('cylinder')[0];
    out.s4_build = { step: S.EXP ? S.EXP.step : -1, vol: c2 && +c2.vol.toFixed(1) };
    c2.eye = 'level'; A.renderChem(); await sleep(900);
    out.s4_mid = { step: S.EXP ? S.EXP.step : -1 };
    c2.eye = 'up'; await sleep(900);
    out.s4_up = { step: S.EXP ? S.EXP.step : -1 };
    c2.eye = 'down'; await sleep(1200);
    out.s4_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1 };

    /* ---- 3. 模板：量取 40 mL ---- */
    const i2 = NB.catalog.chem.findIndex(e => e.name === '用量筒量取 40 mL 稀盐酸');
    out.tplIdx2 = i2;
    A.expStart('chem', i2);
    await sleep(900);
    const c3 = find('cylinder')[0];
    c3.eye = 'level'; A.renderChem();
    await sleep(3200);
    out.s5_tpl = { step: S.EXP ? S.EXP.step : -1, score: S.EXP ? S.EXP.score : -1, vol: c3 && +c3.vol.toFixed(1) };
  } catch (e) { out.fatal = String(e && e.stack || e); }
  document.getElementById('T').textContent = JSON.stringify(Object.assign({ err: out.err }, out));
})();
`;
const page = dist.replace('</body>', `<pre id="T" style="position:fixed;left:-9999px">pending</pre>\n<script>${js}</script>\n</body>`);
fs.writeFileSync('probe91.html', page);
console.log('probe91.html ok');
