/* tools/license-core.mjs — 授权码签发/校验内核（CLI 与发码后台共用）
 *
 * 口径：RSA-2048 + PKCS#1 v1.5 + SHA-256（Node 默认 padding，浏览器端用纯 JS 验签）
 * 码形：NB1.<base64url(payload JSON)>.<base64url(签名 256B)>
 *
 * 私钥只落本机 keys/license_priv.pem（.gitignore 排除），公钥写进网页常量。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const KEYS_DIR = path.join(ROOT, 'keys');
export const PRIV_PEM = path.join(KEYS_DIR, 'license_priv.pem');
export const PUB_JSON = path.join(KEYS_DIR, 'license_pub.json');
export const ISSUED_JSON = path.join(KEYS_DIR, 'issued.json');
export const REVOKED_JSON = path.join(KEYS_DIR, 'revoked.json');

/* 套餐 → 默认功能位（rep=报告导出/打印，cls=班级管理，cloud=云同步预留） */
export const PLAN_FEATS = {
  std: ['rep'],
  tea: ['rep', 'cls'],
  sch: ['rep', 'cls'],
  trial: ['rep', 'cls']
};
export const PLAN_NAMES = { std: '学生版', tea: '教师版', sch: '学校版', trial: '试用版' };

const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function ensureDir() { fs.mkdirSync(KEYS_DIR, { recursive: true }); }

function readJson(file, def) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return def; }
}
/* 流水文件必须是数组：手工编辑成单对象时自动包一层，免得 push 崩掉 */
function readArr(file) {
  const v = readJson(file, []);
  if (Array.isArray(v)) return v;
  return v ? [v] : [];
}
function writeJson(file, obj) {
  ensureDir();
  fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8');
}

/* ---------- 密钥 ---------- */
export function initKeys(force = false) {
  ensureDir();
  if (fs.existsSync(PRIV_PEM) && !force) {
    return { created: false, pub: readJson(PUB_JSON, null) };
  }
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  fs.writeFileSync(PRIV_PEM, pem, 'utf8');
  const jwk = crypto.createPublicKey(privateKey).export({ format: 'jwk' });
  const pub = { n: jwk.n, e: 65537, created: new Date().toISOString() };
  writeJson(PUB_JSON, pub);
  return { created: true, pub };
}

export function pubKey() {
  const p = readJson(PUB_JSON, null);
  if (!p) throw new Error('还没有密钥：先运行 node tools/license.mjs init');
  return p;
}

/* ---------- 签发 ---------- */
export function issue(opts) {
  const plan = opts.plan || 'std';
  const feats = opts.feats && opts.feats.length ? opts.feats : (PLAN_FEATS[plan] || []);
  const days = Number(opts.days || 365);
  const now = new Date();
  const exp = opts.exp || new Date(now.getTime() + days * 86400000).toISOString().slice(0, 10);
  const id = opts.id || ('NB-' + now.toISOString().slice(0, 10).replace(/-/g, '') + '-' + String(Date.now()).slice(-5));
  const payload = {
    v: 1,
    id,
    p: plan,
    exp,
    dev: opts.dev || '*',
    mx: Number(opts.mx || (plan === 'sch' ? 60 : plan === 'tea' ? 5 : 1)),
    fn: feats,
    t: Math.floor(now.getTime() / 1000),
    who: opts.who || ''
  };
  const payloadStr = b64u(Buffer.from(JSON.stringify(payload), 'utf8'));
  const signed = 'NB1.' + payloadStr;
  const key = crypto.createPrivateKey(fs.readFileSync(PRIV_PEM, 'utf8'));
  const sig = crypto.sign('sha256', Buffer.from(signed, 'utf8'), key);
  const code = signed + '.' + b64u(sig);

  const list = readArr(ISSUED_JSON);
  list.push({ ...payload, code, issuedAt: now.toISOString(), planName: PLAN_NAMES[plan] || plan });
  writeJson(ISSUED_JSON, list);
  return { code, payload, planName: PLAN_NAMES[plan] || plan };
}

/* ---------- 校验 ---------- */
export function verifyCode(code) {
  const c = String(code || '').trim().replace(/\s+/g, '');
  const parts = c.split('.');
  if (parts.length !== 3 || parts[0] !== 'NB1') return { ok: false, error: '授权码格式不对（应为 NB1.<内容>.<签名>）' };
  const pub = pubKey();
  const key = crypto.createPublicKey({ key: { kty: 'RSA', n: pub.n, e: b64u(Buffer.from([0x01, 0x00, 0x01])) }, format: 'jwk' });
  const sig = Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const good = crypto.verify('sha256', Buffer.from('NB1.' + parts[1], 'utf8'), key, sig);
  if (!good) return { ok: false, error: '签名校验失败（码被改动或不是本软件签发）' };
  let payload;
  try { payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')); }
  catch (e) { return { ok: false, error: '内容段损坏' }; }
  const revoked = readArr(REVOKED_JSON);
  if (revoked.includes(payload.id)) return { ok: false, error: '该授权号已被吊销', payload };
  const end = new Date(payload.exp + 'T23:59:59');
  const daysLeft = Math.ceil((end.getTime() - Date.now()) / 86400000);
  if (!(end.getTime() > Date.now())) return { ok: false, error: '已过期（到期日 ' + payload.exp + '）', payload, daysLeft };
  return { ok: true, payload, daysLeft, planName: PLAN_NAMES[payload.p] || payload.p, feats: payload.fn || [] };
}

/* ---------- 列表 / 吊销 ---------- */
export function listIssued() { return readArr(ISSUED_JSON); }

export function revoke(id) {
  const list = readArr(REVOKED_JSON);
  if (!list.includes(id)) { list.push(id); writeJson(REVOKED_JSON, list); }
  return list;
}
export function unrevoke(id) {
  const list = readArr(REVOKED_JSON).filter((x) => x !== id);
  writeJson(REVOKED_JSON, list);
  return list;
}
export function revokedList() { return readArr(REVOKED_JSON); }
