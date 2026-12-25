@echo off
cd /d "%~dp0"
title 財神殿預覽
echo 關閉這個視窗即停止預覽。
start "" http://localhost:8810/
node tools\serve.mjs
pause
