@echo off
cd /d "%~dp0"

if "%GH_TOKEN%"=="" (
    echo GH_TOKEN is missing.
    echo.
    echo Set it first, for example:
    echo   set GH_TOKEN=your_github_token_here
    echo   release-lopin-desktop.bat
    echo.
    pause
    exit /b 1
)

npm.cmd install
if errorlevel 1 (
    pause
    exit /b %errorlevel%
)

npm.cmd run release
if errorlevel 1 (
    pause
    exit /b %errorlevel%
)

echo.
echo GitHub Release publish finished.
pause
