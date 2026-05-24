@echo off
setlocal
cd /d "%~dp0"

for /f "tokens=5" %%a in ('netstat -ano ^| findstr :4174 ^| findstr LISTENING') do (
  taskkill /PID %%a /F >nul 2>nul
)

for /f "tokens=5" %%a in ('netstat -ano ^| findstr :4173 ^| findstr LISTENING') do (
  taskkill /PID %%a /F >nul 2>nul
)

start "Obstetrix Clinical Sync Server" cmd /k "npm.cmd run sync -- 4174"
start "Obstetrix Clinical Mobile Server" cmd /k "npm.cmd run dev -- --port 4173 --strictPort"
timeout /t 5 /nobreak >nul
start "" http://localhost:4173

for /f "delims=" %%i in ('node scripts\\generate-mobile-qr.mjs 4173') do (
  if not defined QRFILE (
    set "QRFILE=%%i"
  ) else if not defined MOBILEURL (
    set "MOBILEURL=%%i"
  )
)

if defined QRFILE start "" "%QRFILE%"

echo.
echo Servidor iniciado.
echo No celular, abra:
echo %MOBILEURL%
echo.
echo O QR code foi aberto em uma janela separada.
echo.
pause
