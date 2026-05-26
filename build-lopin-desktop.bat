@echo off
cd /d "%~dp0"
npm.cmd install
if errorlevel 1 exit /b %errorlevel%
npm.cmd run build:win
