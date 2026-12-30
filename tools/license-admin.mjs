/* tools/license-admin.mjs — 发码小后台（本机 127.0.0.1:5210，只监听本地）
 *
 * 用法：node tools/license-admin.mjs [端口]
 * 打开 http://127.0.0.1:5210 → 选套餐、填客户与天数 → 生成授权码 → 复制发给客户。
 * 私钥始终在本机 keys/license_priv.pem，任何东西都不出网。
 */
import http from 'node:http';
import { issue, listIssued, revoke, unrevoke, revokedList, pubKey, PLAN_NAMES, verifyCode } from './license-core.mjs';

const PORT = Number(process.argv[2] || 5210);

const PAGE = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>物化实验室 · 发码后台</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#0f1319;color:#dfe7f0;font:13px/1.6 -apple-system,"Microsoft YaHei",sans-serif}
.wrap{max-width:960px;margin:0 auto;padding:22px 18px 60px}
h1{font-size:17px;margin:0 0 4px}
.sub{color:#7d8896;font-size:12px;margin-bottom:18px}
.card{background:#161b22;border:1px solid #262d37;border-radius:10px;padding:14px 16px;margin-bottom:14px}
.row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
label{display:block;font-size:11.5px;color:#8d99a7;margin-bottom:4px}
input,select{background:#0d1117;color:#dfe7f0;border:1px solid #2b3340;border-radius:7px;padding:7px 9px;font-size:12.5px;font-family:inherit}
input:focus,select:focus{outline:none;border-color:#3f8cff}
input.w{min-width:150px}
button{background:#2f6fed;color:#fff;border:0;border-radius:7px;padding:8px 14px;font-size:12.5px;cursor:pointer}
button.ghost{background:#232a34;color:#a7b4c3}
button:disabled{opacity:.5;cursor:not-allowed}
#code{width:100%;min-height:74px;margin-top:10px;background:#0d1117;border:1px solid #2b3340;border-radius:7px;color:#9fe0b7;font-family:ui-monospace,Consolas,monospace;font-size:11.5px;padding:8px;word-break:break-all;resize:vertical}
table{width:100%;border-collapse:collapse;font-size:11.5px}
th{color:#8d99a7;text-align:left;font-weight:600;padding:6px 6px;border-bottom:1px solid #262d37}
td{padding:6px;border-bottom:1px solid #1c222a;vertical-align:top}
.tag{display:inline-block;padding:1px 6px;border-radius:5px;background:#232a34;color:#9dc2ff;font-size:10.5px}
.tag.rev{background:#3a1f22;color:#f08a8a}
.mono{font-family:ui-monospace,Consolas,monospace;font-size:10.5px;color:#8d99a7;word-break:break-all;max-width:260px}
.msg{margin-top:8px;font-size:12px;min-height:16px}
.ok{color:#82dcaa}.err{color:#f08a8a}
.hint{color:#7d8896;font-size:11px;line-height:1.8;margin-top:10px}
</style></head><body><div class="wrap">
<h1>物化实验室 · 发码后台</h1>
<div class="sub">本机运行，私钥不出网 · <span id="pubinfo">公钥加载中…</span></div>

<div class="card">
  <div class="row">
    <div><label>套餐</label><select id="plan">
      <option value="std">学生版（报告导出）</option>
      <option value="tea" selected>教师版（+ 班级管理）</option>
      <option value="sch">学校版（多名学生 / 多班）</option>
      <option value="trial">试用版（7 天）</option>
    </select></div>
    <div><label>有效天数</label><input id="days" class="w" value="365" style="width:90px"></div>
    <div><label>客户 / 备注（订单号或微信昵称）</label><input id="who" class="w" placeholder="如 张老师-初三2班-微信支付12:03"></div>
    <div><label>设备码（留空 = 不绑设备）</label><input id="dev" class="w" placeholder="学生报过来的 8 位设备码"></div>
    <button id="go">生成授权码</button>
    <button class="ghost" id="copy">复制</button>
  </div>
  <textarea id="code" placeholder="生成的授权码会出现在这里，整段复制发给客户"></textarea>
  <div class="msg" id="msg"></div>
  <div class="hint">学生版 = 报告导出/打印；教师版/学校版 = 再加班级管理与成绩导出。设备码留空则该码可在任意设备激活（推荐留空，方便学生换设备）。<br>
  收款后手工发码即可，不需要任何支付接口；以后接了微信支付回调，把这里换成自动调用同一个 issue() 就行。</div>
</div>

<div class="card">
  <div class="row" style="justify-content:space-between">
    <b style="font-size:13px">已签发</b>
    <button class="ghost" id="reload">刷新</button>
  </div>
  <table><thead><tr><th>授权号</th><th>套餐</th><th>到期</th><th>设备</th><th>客户</th><th>状态</th><th>操作</th></tr></thead>
  <tbody id="rows"></tbody></table>
</div>
</div>
<script>
const $ = s => document.querySelector(s);
const msg = (t, ok) => { $('#msg').textContent = t; $('#msg').className = 'msg ' + (ok ? 'ok' : 'err'); };
async function j(url, body) {
  const r = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  return r.json();
}
$('#go').onclick = async () => {
  const plan = $('#plan').value;
  const days = Number($('#days').value || 365);
  const r = await j('/api/issue', { plan, days, who: $('#who').value, dev: $('#dev').value || '*' });
  if (r.error) { msg('生成失败：' + r.error, false); return; }
  $('#code').value = r.code;
  msg('已生成 ' + r.planName + '：' + r.payload.id + '，到期 ' + r.payload.exp, true);
  load();
};
$('#copy').onclick = async () => {
  const t = $('#code').value; if (!t) return;
  try { await navigator.clipboard.writeText(t); msg('已复制到剪贴板', true); }
  catch (e) { $('#code').select(); document.execCommand('copy'); msg('已复制（兼容方式）', true); }
};
async function load() {
  const d = await j('/api/list');
  $('#pubinfo').textContent = '公钥指纹 ' + d.fp;
  $('#rows').innerHTML = d.items.map(x => '<tr>' +
    '<td class="mono">' + x.id + '</td><td><span class="tag">' + x.planName + '</span></td>' +
    '<td>' + x.exp + '</td><td class="mono">' + (x.dev || '*') + '</td><td>' + (x.who || '') + '</td>' +
    '<td>' + (x.revoked ? '<span class="tag rev">已吊销</span>' : '<span class="tag">有效</span>') + '</td>' +
    '<td><button class="ghost" data-act="' + (x.revoked ? 'unrevoke' : 'revoke') + '" data-id="' + x.id + '">' +
    (x.revoked ? '恢复' : '吊销') + '</button> <button class="ghost" data-act="copy" data-id="' + x.id + '">取码</button></td></tr>').join('')
    || '<tr><td colspan="7" style="color:#7d8896">还没有签发过</td></tr>';
  $('#rows').querySelectorAll('button[data-act]').forEach(b => b.onclick = async () => {
    const act = b.dataset.act, id = b.dataset.id;
    if (act === 'copy') {
      const r = await j('/api/get?id=' + encodeURIComponent(id));
      $('#code').value = r.code || ''; msg(r.code ? '已取出 ' + id + ' 的码' : '没找到这把码', !!r.code); return;
    }
    await j('/api/' + act, { id });
    load();
  });
}
$('#reload').onclick = load;
load();
</script></body></html>`;

function json(res, obj, code = 200) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}
function body(req) {
  return new Promise((resolve) => {
    let b = '';
    req.on('data', (c) => { b += c; if (b.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch (e) { resolve({}); } });
  });
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  if (req.method === 'GET' && u.pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(PAGE);
    return;
  }
  if (u.pathname === '/api/list') {
    const rev = revokedList();
    const items = listIssued().slice().reverse().map((x) => ({ ...x, revoked: rev.includes(x.id) }));
    let fp = '';
    try { fp = 'n=' + String(pubKey().n).slice(0, 12) + '…'; } catch (e) { fp = '未生成密钥'; }
    json(res, { items, fp });
    return;
  }
  if (u.pathname === '/api/get') {
    const id = u.searchParams.get('id');
    const it = listIssued().find((x) => x.id === id);
    json(res, { code: it ? it.code : '' });
    return;
  }
  if (req.method === 'POST') {
    const b = await body(req);
    if (u.pathname === '/api/issue') {
      try {
        const p = issue({ plan: b.plan, days: b.days, who: b.who, dev: b.dev, id: b.id });
        json(res, p);
      } catch (e) { json(res, { error: e.message }); }
      return;
    }
    if (u.pathname === '/api/revoke') { revoke(b.id); json(res, { ok: true }); return; }
    if (u.pathname === '/api/unrevoke') { unrevoke(b.id); json(res, { ok: true }); return; }
  }
  json(res, { error: 'not found' }, 404);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`发码后台已启动：http://127.0.0.1:${PORT}  （Ctrl+C 结束）`);
  console.log('套餐：' + Object.keys(PLAN_NAMES).map((k) => k + '=' + PLAN_NAMES[k]).join('  '));
});
