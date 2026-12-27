/* 局域网安装服务：node tools/lanserve.mjs [端口]
   /             -> install/index.html（安装引导页）
   /nblab.html   -> dist 单文件（?dl=1 触发下载，方便存到平板本地）
*/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const port = Number(process.argv[2] || 5200);
const PAGE = path.join(root, 'install', 'index.html');
const APP = path.join(root, 'install', 'nblab.html');

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = decodeURIComponent(u.pathname);
  if (p === '/' || p === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    return fs.createReadStream(PAGE).pipe(res);
  }
  if (p === '/nblab.html') {
    const dl = u.searchParams.get('dl') === '1';
    const head = {
      'content-type': 'text/html; charset=utf-8',
      'content-length': fs.statSync(APP).size,
      'cache-control': 'no-store'
    };
    if (dl) head['content-disposition'] = 'attachment; filename="NB-LAB.html"';
    res.writeHead(200, head);
    return fs.createReadStream(APP).pipe(res);
  }
  // 应用内自动更新：读 versionCode.txt / versionName.txt 动态生成清单
  if (p === '/update.json') {
    const dir = path.join(root, 'app', 'android');
    const apk = path.join(root, 'install', 'NB-Lab.apk');
    const readNum = f => {
      try { return (fs.readFileSync(path.join(dir, f), 'utf8')).trim(); } catch { return ''; }
    };
    const vc = Number(readNum('versionCode.txt') || 0);
    const vn = readNum('versionName.txt') || '1.0';
    const size = fs.existsSync(apk) ? fs.statSync(apk).size : 0;
    const host = req.headers.host || '192.168.1.2:' + port;
    const body = JSON.stringify({
      versionCode: vc,
      versionName: vn,
      url: 'http://' + host + '/nb-lab.apk',
      size,
      note: '网页版 ' + (() => {
        try { return JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version; } catch { return ''; }
      })()
    }, null, 2);
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(body);
  }
  if (p === '/nb-lab.apk') {
    const apk = path.join(root, 'install', 'NB-Lab.apk');
    if (!fs.existsSync(apk)) { res.writeHead(404, { 'content-type': 'text/plain' }).end('apk not built'); return; }
    res.writeHead(200, {
      'content-type': 'application/vnd.android.package-archive',
      'content-length': fs.statSync(apk).size,
      'content-disposition': 'attachment; filename="NB-Lab.apk"',
      'cache-control': 'no-store'
    });
    return fs.createReadStream(apk).pipe(res);
  }
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('404');
});

server.listen(port, '0.0.0.0', () => {
  console.log('局域网安装服务已启动：');
  console.log('  本机   http://127.0.0.1:' + port + '/');
  console.log('  平板   http://192.168.1.2:' + port + '/');
});
