@echo off
setlocal
cd /d "%~dp0"
dotnet publish "WebView2\RuntimeWorlds.csproj" -c Release -r win-x64 --self-contained true -o "%~dp0dist"
if errorlevel 1 (
 pause
 exit /b 1
)
echo Open dist\RuntimeWorlds.exe
pause
