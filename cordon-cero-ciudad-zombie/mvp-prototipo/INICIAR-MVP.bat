@echo off
setlocal
title CORDON CERO - Sector 04
cd /d "%~dp0"
echo CORDON CERO - Sector 04
echo Deja esta ventana abierta mientras juegas.
echo.
where node >nul 2>nul
if not errorlevel 1 (
  node scripts\serve.mjs 8765 --open
  if errorlevel 1 pause
  goto :eof
)
py -3 --version >nul 2>nul
if not errorlevel 1 (
  start "" "http://127.0.0.1:8765/"
  py -3 -m http.server 8765 --bind 127.0.0.1
  if errorlevel 1 pause
  goto :eof
)
python --version >nul 2>nul
if not errorlevel 1 (
  start "" "http://127.0.0.1:8765/"
  python -m http.server 8765 --bind 127.0.0.1
  if errorlevel 1 pause
  goto :eof
)
echo Instala Node.js o Python 3 para iniciar el servidor local.
pause
