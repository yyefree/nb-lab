@echo off
chcp 65001 >nul
cd /d "%~dp0"
title NB 虚拟实验室
where node >nul 2>nul
if %errorlevel%==0 (
  echo 使用 Node.js 启动本地服务...
  node tools\serve.mjs 5173
  goto :eof
)
where python >nul 2>nul
if %errorlevel%==0 (
  echo 未找到 Node.js，改用 Python 启动本地服务...
  start "" http://localhost:5173/
  python -m http.server 5173
  goto :eof
)
echo.
echo 未找到 Node.js 或 Python。
echo 可直接双击 dist\NB虚拟实验室.html（已打包的单文件版）使用。
pause
