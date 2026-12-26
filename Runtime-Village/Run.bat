@echo off
setlocal
cd /d "%~dp0"
dotnet run --project "WebView2\RuntimeWorlds.csproj" -c Release
if errorlevel 1 pause
