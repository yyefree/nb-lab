@echo off
chcp 65001 >nul
title NB 虚拟实验室 - 平板安装服务
cd /d "%~dp0"
echo 正在启动局域网安装服务（端口 5200）...
echo 平板浏览器打开： http://<本机IP>:5200/    本机IP 一般是 192.168.1.2
echo 关闭本窗口即停止服务。
start "" http://127.0.0.1:5200/
node tools\lanserve.mjs 5200
pause
