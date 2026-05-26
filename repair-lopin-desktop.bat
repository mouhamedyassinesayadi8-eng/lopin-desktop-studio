@echo off
cd /d "%~dp0"

echo.
echo [LOPIN Desktop Studio] Repairing Electron install...
echo.

if exist "node_modules\electron" rmdir /s /q "node_modules\electron"
if exist "node_modules\electron-builder" rmdir /s /q "node_modules\electron-builder"

npm.cmd install

if errorlevel 1 (
    echo.
    echo [LOPIN Desktop Studio] Repair failed during npm install.
    echo Check your internet connection and try again.
    echo.
    pause
    exit /b 1
)

echo.
echo [LOPIN Desktop Studio] Repair finished. You can now open start-lopin-desktop.bat
echo.
pause
