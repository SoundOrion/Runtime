@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -NoLogo -ExecutionPolicy Bypass -File "%~dp0Build-HTML.ps1"
if errorlevel 1 (
 pause
 exit /b 1
)
set "PING_VILLAGE_DEV_ROOT=%~dp0WebView2"
set "PING_VILLAGE_DATA_ROOT=%~dp0"
dotnet run --project "WebView2\PingVillage.csproj" -c Release
if errorlevel 1 pause
