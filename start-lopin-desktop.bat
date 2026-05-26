@echo off
cd /d "%~dp0"

if not exist "node_modules\electron\dist\electron.exe" (
    echo.
    echo [LOPIN Desktop Studio] Electron is missing or installed incorrectly.
    echo Repairing automatically now...
    echo.

    if exist "node_modules\electron" rmdir /s /q "node_modules\electron"
    if exist "node_modules\electron-builder" rmdir /s /q "node_modules\electron-builder"

    npm.cmd install

    if errorlevel 1 (
        echo.
        echo [LOPIN Desktop Studio] Automatic repair failed during npm install.
        echo Check your internet connection, then run this file again.
        echo.
        pause
        exit /b 1
    )
)

if not exist "node_modules\electron\dist\electron.exe" (
    echo.
    echo [LOPIN Desktop Studio] Electron is still missing after repair.
    echo.
    pause
    exit /b 1
)

npm.cmd run dev

if errorlevel 1 (
    echo.
    echo [LOPIN Desktop Studio] The app stopped because Electron returned an error.
    echo If this keeps happening, run repair-lopin-desktop.bat.
    echo.
    pause
)
