@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Build-HTML.ps1"
if errorlevel 1 (
  echo HTML build failed.
  pause
  exit /b 1
)
echo Open output\index.html
