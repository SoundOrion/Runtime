@echo off
setlocal
cd /d "%~dp0"
dotnet publish "WebView2\RuntimeRacer.csproj" -c Release -r win-x64 --self-contained true -o "%~dp0dist"
if errorlevel 1 (
 pause
 exit /b 1
)
echo Open dist\RuntimeRacer.exe
pause
