@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -NoLogo -ExecutionPolicy Bypass -File "%~dp0Build-HTML.ps1"
if errorlevel 1 (
 pause
 exit /b 1
)
dotnet publish "WebView2\PingVillage.csproj" -c Release -r win-x64 --self-contained true -o "%~dp0dist"
if errorlevel 1 (
 pause
 exit /b 1
)
echo Open dist\PingVillage.exe
pause
