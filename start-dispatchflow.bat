@echo off
title DispatchFlow - Live Voice AI Mission Control
echo ======================================================
echo   Starting DispatchFlow Server on http://localhost:8787
echo ======================================================
cd /d "%~dp0server"
start "" http://localhost:8787
node dist\index.js
pause
