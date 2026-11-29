@echo off
title Tacos Tagle Al Carbon - POS Produccion
echo Iniciando Tacos Tagle POS en modo produccion (http://localhost:4000)...
cd /d "%~dp0backend"
start "Tacos Tagle POS Server" cmd /k "set NODE_ENV=production && node dist/server.js"
timeout /t 2 /nobreak >nul
start http://localhost:4000
