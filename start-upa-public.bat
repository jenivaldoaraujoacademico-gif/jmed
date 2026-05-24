@echo off
setlocal
cd /d "%~dp0"

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-upa-public.ps1" -Port 8787
if errorlevel 1 (
  echo Nao foi possivel publicar o UPA na internet.
  pause
  exit /b 1
)
