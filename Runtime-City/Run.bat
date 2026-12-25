@echo off
setlocal
cd /d "%~dp0"
dotnet run --project "WebView2\RuntimeCity.csproj" -c Release
if errorlevel 1 pause
