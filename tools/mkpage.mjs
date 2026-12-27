/* 生成平板安装页 install/index.html（含二维码） */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('C:/Users/jerry/Doubao/chats/2026-12-25/new-chat-1/.qrtmp/');
const QR = require('qrcode');

const root = path.resolve(import.meta.dirname, '..');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version.replace(/\./g, '.');
const url = 'http://192.168.1.2:5200/';

const qr = await QR.toDataURL(url, { margin: 1, width: 260, color: { dark: '#0d1117', light: '#ffffff' } });

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>NB 虚拟实验室 · 装到平板</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:radial-gradient(120% 90% at 50% 0%,#1d2633 0%,#0e1319 60%,#080b0f 100%);
  color:#e8eef6;font:16px/1.6 "HarmonyOS Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif;
  display:flex;flex-direction:column;align-items:center;padding:26px 20px 40px;text-align:center}
.logo{width:56px;height:56px;border-radius:16px;background:linear-gradient(160deg,#4c8bf5,#1a56db);
  display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px;letter-spacing:-1px;
  box-shadow:0 8px 24px rgba(28,86,219,.45)}
h1{font-size:22px;margin:14px 0 4px;letter-spacing:.5px}
.sub{color:#8b9bb0;font-size:13px;margin-bottom:18px}
.qr{background:#fff;padding:10px;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.5)}
.qr img{display:block;width:230px;height:230px}
.tip{color:#8b9bb0;font-size:12.5px;margin:10px 0 20px}
.url{font-family:ui-monospace,Consolas,monospace;font-size:17px;color:#7fb3ff;background:#141b24;
  border:1px solid #253040;border-radius:10px;padding:9px 14px;margin-bottom:22px;word-break:break-all}
.btn{display:block;width:100%;max-width:420px;padding:15px 18px;border-radius:14px;font-size:16.5px;
  font-weight:600;text-decoration:none;margin-bottom:12px;transition:.15s}
.b1{background:linear-gradient(160deg,#4c8bf5,#1a56db);color:#fff;box-shadow:0 8px 22px rgba(28,86,219,.4)}
.b2{background:#1a2330;color:#cfe0f5;border:1px solid #2b3a4d}
.b3{background:#12361f;color:#b6f0c8;border:1px solid #1e5c36}
.btn:active{transform:translateY(1px);opacity:.9}
.steps{max-width:420px;text-align:left;background:#111823;border:1px solid #1f2a37;border-radius:14px;
  padding:14px 16px;margin-top:8px;font-size:13.5px;color:#a9bacd}
.steps b{color:#e8eef6}
.steps li{margin:6px 0}
.foot{color:#5b6b7f;font-size:11.5px;margin-top:18px}
</style>
</head>
<body>
  <div class="logo">NB</div>
  <h1>NB 虚拟实验室</h1>
  <div class="sub">网页版 · v${ver} · 初中化学 + 初中物理电学</div>

  <div class="qr"><img src="${qr}" alt="二维码"></div>
  <div class="tip">用平板相机 / 浏览器扫这个码</div>
  <div class="url">${url}</div>

  <a class="btn b1" href="/nblab.html">① 在线打开实验室</a>
  <a class="btn b2" href="/nblab.html?dl=1">② 下载网页版（离线也能用）</a>
  <a class="btn b3" href="/nb-lab.apk">③ 安装 App 版（APK · 270 KB）</a>

  <div class="steps">
    <b>装成桌面图标（像 App 一样点开）</b>
    <ul>
      <li>华为/安卓平板：点 ③ 下载 APK，装时允许「安装未知来源应用」，桌面就有 NB 图标，全屏横屏</li>
      <li>鸿蒙设备：本页只提供 APK 与网页版，鸿蒙包已停止产出；鸿蒙 2/3/4 可直接装 APK，纯血鸿蒙请用网页版</li>
      <li>只想要网页：点 ① 打开，浏览器菜单 → <b>添加到桌面 / 添加到主屏幕</b></li>
      <li>想完全离线又不想装 App：点 ② 下载 865 KB 单文件，之后在「文件管理」里打开</li>
    </ul>
  </div>
  <div class="foot">本页由本机局域网服务提供，电脑关掉后 ①② 会失效，但已下载的文件仍可离线打开。</div>
</body>
</html>`;

fs.writeFileSync(path.join(root, 'install', 'index.html'), html, 'utf8');
console.log('安装页已生成 install/index.html');
