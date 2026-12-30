/* license/license.js — 授权码离线校验（RSA-2048 / PKCS#1 v1.5 / SHA-256，纯 JS 无依赖、断网可验）
 *
 * 码形：NB1.<base64url(payload)>.<base64url(sig)>
 * 私钥只在本机 keys/ 下（发版不入库），前端只内嵌模数 n 与指数 e。
 *
 * 授权内容（payload）：
 *   { v:1, id:"NB-20261230-0001", p:"std|tea|sch|trial", exp:"2027-12-30",
 *     dev:"*|设备码", mx:3, fn:["rep","cls"], t:签发秒, who:"备注" }
 *   rep = 实验报告导出 HTML / 打印      cls = 班级管理与成绩导出
 *
 * 免费版：全部实验台、闯关、试卷、报告查看与复制文本均可用；只有上面两个教师向能力要授权。
 */
import { $, toast } from '../core/util.js';

const LC_PUB_N = '0bKli7NZsLCdUEMhr3AUg_ATUiqTp9n-GlVrj9nkkX04BPPk9YyPmNmjp_7mshP3m0PHRMvmjAcpW7RLWtovX0IWDwJ875EVCRPRIXes_Vzrk1By3QMsx-CqFw99EIrdWstGUFr_bFuR0vfMFvQ6u84E-4ulX4ipy-efQMHAr5ue9v0Rw83fs7nmJd5q7MWkPTVzblMpa7ihhm0xLopU8EAWt3xQLmu1exZeWgPrrrhfNO70Qpy7zwiw7Tb7_eSnmygcOc0-vqqfpqc9EglFX6Gj5W_V9o-WPQ58C1G_JVkH_xS5k2X6ALRPkmE1D8tWUmTzgMYyTPRBR4jMeTPiWw';
const LC_PUB_E = 65537n;
const LC_STORE = 'nbLicense.v1';
const LC_DEVKEY = 'nbDev.v1';
const LC_REVOKED = [];        /* 发版时把已吊销的授权号写进来 */
const LC_PLAN_NAME = { std: '学生版', tea: '教师版', sch: '学校版', trial: '试用版', free: '免费版' };

/* ---------- base64url ---------- */
function lcB64uDec(s) {
  try {
    const t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    const pad = t.length % 4 ? '='.repeat(4 - (t.length % 4)) : '';
    const bin = atob(t + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch (e) { return null; }
}
function lcBytes(str) {
  const s = String(str);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}
function lcToBig(bytes) {
  let v = 0n;
  for (let i = 0; i < bytes.length; i++) v = (v << 8n) | BigInt(bytes[i]);
  return v;
}
function lcFromBig(v, len) {
  const out = new Uint8Array(len);
  for (let i = len - 1; i >= 0; i--) { out[i] = Number(v & 0xffn); v >>= 8n; }
  return out;
}
function lcModPow(b, e, m) {
  let r = 1n; b %= m;
  while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; }
  return r;
}

/* ---------- SHA-256（纯 JS，不依赖 crypto.subtle，file:// 离线也能算） ---------- */
const LC_SHA_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
function lcSha256(bytes) {
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const len = bytes.length;
  const withPad = ((len + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(withPad);
  buf.set(bytes, 0);
  buf[len] = 0x80;
  const bits = len * 8;
  for (let i = 0; i < 4; i++) buf[withPad - 1 - i] = (bits >>> (i * 8)) & 0xff;
  const w = new Uint32Array(64);
  for (let off = 0; off < withPad; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      w[i] = ((buf[j] << 24) | (buf[j + 1] << 16) | (buf[j + 2] << 8) | buf[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [A, B, C, D, E, F, G, H] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = ((E >>> 6) | (E << 26)) ^ ((E >>> 11) | (E << 21)) ^ ((E >>> 25) | (E << 7));
      const ch = (E & F) ^ (~E & G);
      const t1 = (H + S1 + ch + LC_SHA_K[i] + w[i]) >>> 0;
      const S0 = ((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10));
      const maj = (A & B) ^ (A & C) ^ (B & C);
      const t2 = (S0 + maj) >>> 0;
      H = G; G = F; F = E; E = (D + t1) >>> 0;
      D = C; C = B; B = A; A = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + A) >>> 0; h[1] = (h[1] + B) >>> 0; h[2] = (h[2] + C) >>> 0; h[3] = (h[3] + D) >>> 0;
    h[4] = (h[4] + E) >>> 0; h[5] = (h[5] + F) >>> 0; h[6] = (h[6] + G) >>> 0; h[7] = (h[7] + H) >>> 0;
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (h[i] >>> 24) & 0xff; out[i * 4 + 1] = (h[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (h[i] >>> 8) & 0xff; out[i * 4 + 3] = h[i] & 0xff;
  }
  return out;
}

/* ---------- RSA 验签（PKCS#1 v1.5） ---------- */
const LC_N = lcToBig(lcB64uDec(LC_PUB_N));
const LC_DIGEST_INFO = [0x30, 0x31, 0x30, 0x0d, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01, 0x05, 0x00, 0x04, 0x20];
function lcVerifyRsa(signedStr, sig) {
  const k = 256;
  if (!sig || sig.length !== k) return false;
  const s = lcToBig(sig);
  if (s >= LC_N) return false;
  const em = lcFromBig(lcModPow(s, LC_PUB_E, LC_N), k);
  const t = lcSha256(lcBytes(signedStr));
  const tail = new Uint8Array(LC_DIGEST_INFO.length + 32);
  tail.set(LC_DIGEST_INFO, 0); tail.set(t, LC_DIGEST_INFO.length);
  const ps = k - 3 - tail.length;
  if (em[0] !== 0x00 || em[1] !== 0x01) return false;
  for (let i = 2; i < 2 + ps; i++) if (em[i] !== 0xff) return false;
  if (em[2 + ps] !== 0x00) return false;
  for (let i = 0; i < tail.length; i++) if (em[3 + ps + i] !== tail[i]) return false;
  return true;
}

/* ---------- 本机设备码：本机随机串 + UA 的哈希前 8 位（软绑定，清数据即失效） ---------- */
function lcDeviceCode() {
  let seed = '';
  try { seed = localStorage.getItem(LC_DEVKEY) || ''; } catch (e) { }
  if (!seed) {
    const rnd = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(rnd);
    else for (let i = 0; i < 16; i++) rnd[i] = Math.floor(Math.random() * 256);
    seed = Array.prototype.map.call(rnd, (b) => ('0' + b.toString(16)).slice(-2)).join('');
    try { localStorage.setItem(LC_DEVKEY, seed); } catch (e) { }
  }
  const h = lcSha256(lcBytes(seed + '|' + (navigator.userAgent || '')));
  let out = '';
  for (let i = 0; i < 4; i++) out += ('0' + h[i].toString(16)).slice(-2);
  return out.toUpperCase();
}

/* ---------- 解析与状态 ---------- */
function lcParse(code) {
  const c = String(code || '').trim().replace(/\s+/g, '');
  if (!c) return { ok: false, error: '请先粘贴授权码' };
  const parts = c.split('.');
  if (parts.length !== 3 || parts[0] !== 'NB1') return { ok: false, error: '授权码格式不对（应以 NB1. 开头，共三段）' };
  const sig = lcB64uDec(parts[2]);
  if (!sig) return { ok: false, error: '签名段损坏，请整段复制' };
  if (!lcVerifyRsa('NB1.' + parts[1], sig)) return { ok: false, error: '签名校验失败：这串码被改动过，或不是本软件签发' };
  const pj = lcB64uDec(parts[1]);
  let p;
  try { p = JSON.parse(new TextDecoder().decode(pj)); } catch (e) { return { ok: false, error: '内容段损坏' }; }
  if (LC_REVOKED.indexOf(p.id) >= 0) return { ok: false, error: '该授权号已被吊销（' + p.id + '）', payload: p };
  if (p.dev && p.dev !== '*' && p.dev !== lcDeviceCode()) return { ok: false, error: '这把码绑定了另一台设备（本机设备码 ' + lcDeviceCode() + '）', payload: p };
  const end = new Date(p.exp + 'T23:59:59');
  const daysLeft = Math.ceil((end.getTime() - Date.now()) / 86400000);
  if (!(end.getTime() > Date.now())) return { ok: false, error: '已过期（到期日 ' + p.exp + '）', payload: p, daysLeft };
  return { ok: true, payload: p, daysLeft, planName: LC_PLAN_NAME[p.p] || p.p, feats: p.fn || [], code: c };
}

function lcRead() {
  try { return localStorage.getItem(LC_STORE) || ''; } catch (e) { return ''; }
}

/** 当前授权状态：{ ok, planName, plan, exp, daysLeft, feats, error } */
function lcStatus() {
  const code = lcRead();
  if (!code) return { ok: false, plan: 'free', planName: '免费版', feats: [], error: '' };
  const r = lcParse(code);
  if (!r.ok) return { ok: false, plan: 'free', planName: '免费版', feats: [], error: r.error, payload: r.payload, daysLeft: r.daysLeft };
  return { ok: true, plan: r.payload.p, planName: r.planName, exp: r.payload.exp, daysLeft: r.daysLeft, feats: r.feats, id: r.payload.id };
}

/** 某项能力是否可用（free 版只有基础实验；rep/cls 需授权） */
function lcAllow(feat) {
  const s = lcStatus();
  return !!(s.ok && s.feats && s.feats.indexOf(feat) >= 0);
}

/** 统一闸门：没有权限就提示并打开授权面板；返回 true 表示放行 */
function lcGate(feat, label) {
  if (lcAllow(feat)) return true;
  toast('「' + (label || feat) + '」需授权：资料 → 授权，粘贴授权码即可');
  try { lcOpenPanel(); } catch (e) { }
  return false;
}

function lcActivate(code) {
  const r = lcParse(code);
  if (!r.ok) return r;
  try { localStorage.setItem(LC_STORE, r.code); } catch (e) { return { ok: false, error: '本机存储不可用，无法保存授权' }; }
  return r;
}
function lcClear() {
  try { localStorage.removeItem(LC_STORE); } catch (e) { }
}

/* ---------- 授权面板（资料弹窗里的「授权」页） ---------- */
function lcEsc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function lcPanelHTML() {
  const s = lcStatus();
  const dev = lcDeviceCode();
  const head = s.ok
    ? `<div class="lic-state ok"><b>已授权 · ${lcEsc(s.planName)}</b><span>授权号 ${lcEsc(s.id || '')} · 到期 ${lcEsc(s.exp)}（还剩 ${s.daysLeft} 天）</span></div>`
    : `<div class="lic-state free"><b>免费版</b><span>${s.error ? '上次的码无效：' + lcEsc(s.error) : '全部实验台、闯关、试卷、报告查看均可免费用'}</span></div>`;
  const fn = [
    ['rep', '实验报告导出 HTML / 打印'],
    ['cls', '班级管理（建班、导入名单、成绩统计与导出）']
  ].map(([k, label]) => {
    const has = s.ok && s.feats.indexOf(k) >= 0;
    return `<tr><td>${label}</td><td class="${has ? 'ys' : 'nys'}">${has ? '已解锁' : '需授权'}</td></tr>`;
  }).join('');
  return `<div class="lic-panel">
    ${head}
    <table><tbody>${fn}</tbody></table>
    <div class="lic-dev"><span>本机设备码</span><code id="lic-devcode">${dev}</code>
      <button class="btn sm" id="lic-copydev">复制设备码</button></div>
    <div class="lic-act">
      <textarea id="lic-input" placeholder="把老师/作者发来的授权码整段粘贴到这里（NB1.xxxx.yyyy）"></textarea>
      <div class="lic-ops">
        <button class="btn primary" id="lic-go">激活</button>
        <button class="btn sm" id="lic-del" ${s.ok ? '' : 'disabled'}>解除本机授权</button>
      </div>
      <div class="lic-msg" id="lic-msg"></div>
    </div>
    <div class="modal-note">
      免费版包含：化学 / 物理电学 / 力学 / 光与热四个实验台、知识闯关、习题试卷、实验报告查看与复制文本。<br>
      授权版额外解锁：报告导出与打印、班级管理与成绩导出（Excel 多表、图表 PNG）。<br>
      授权码离线校验（RSA 签名），断网也能用；换设备把码重新粘一次即可。
    </div>
  </div>`;
}

function lcWire(box) {
  if (!box) return;
  const msg = box.querySelector('#lic-msg');
  const say = (t, ok) => { if (msg) { msg.textContent = t; msg.className = 'lic-msg' + (ok ? ' ok' : ' err'); } };
  const cd = box.querySelector('#lic-copydev');
  if (cd) cd.addEventListener('click', () => {
    const txt = lcDeviceCode();
    const done = () => toast('设备码已复制：' + txt);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => say('复制失败，请手抄：' + txt, false));
    else say('请手抄设备码：' + txt, true);
  });
  const go = box.querySelector('#lic-go');
  if (go) go.addEventListener('click', () => {
    const inp = box.querySelector('#lic-input');
    const r = lcActivate(inp ? inp.value : '');
    if (!r.ok) { say('激活失败：' + r.error, false); return; }
    say('激活成功：' + r.planName + '，到期 ' + r.payload.exp + '（还剩 ' + r.daysLeft + ' 天）', true);
    toast('已激活 ' + r.planName);
    /* 让这条成功提示先留一会儿，再刷新状态卡（否则面板一重绘提示就没了） */
    setTimeout(() => { lcRefreshUI(); if ($('#lic-input')) kbShow('lic'); }, 1200);
  });
  const del = box.querySelector('#lic-del');
  if (del) del.addEventListener('click', () => {
    lcClear();
    toast('已解除本机授权');
    lcRefreshUI();
    kbShow('lic');
  });
}

/* 授权状态变化后刷新受影响的位置（顶栏小标 + 面板） */
function lcRefreshUI() {
  const tag = $('#lic-tag');
  if (tag) {
    const s = lcStatus();
    tag.textContent = s.ok ? s.planName : '免费版';
    tag.className = 'lic-tag' + (s.ok ? ' on' : '');
    tag.style.display = '';
  }
  try { if (typeof qzRender === 'function' && $('#qz-mask') && $('#qz-mask').classList.contains('on')) qzRender(); } catch (e) { }
}

/* 打开「资料 → 授权」 */
function lcOpenPanel() {
  const m = $('#kb-modal');
  if (m) m.classList.add('on');
  if (typeof kbShow === 'function') kbShow('lic');
}

function lcBoot() {
  const s = lcStatus();
  lcRefreshUI();
  return s;
}

const LC = { status: lcStatus, allow: lcAllow, gate: lcGate, activate: lcActivate, clear: lcClear, deviceCode: lcDeviceCode, panel: lcPanelHTML, open: lcOpenPanel, planName: LC_PLAN_NAME };

export { LC, lcBoot, lcPanelHTML, lcWire, lcStatus, lcAllow, lcGate, lcActivate, lcClear, lcDeviceCode, lcOpenPanel, lcRefreshUI };
