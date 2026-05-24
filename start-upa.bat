@echo off
setlocal
cd /d "%~dp0"

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\ensure-upa-server.ps1" -Port 8787
if errorlevel 1 (
  echo Nao foi possivel iniciar o servidor UPA.
  pause
  exit /b 1
)

start "" "http://127.0.0.1:8787/"
