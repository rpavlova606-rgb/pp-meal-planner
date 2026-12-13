@echo off
chcp 65001 >nul
set PYTHONIOENCODING=utf-8
set PYTHONUTF8=1
cd /d "%~dp0"
python server.py 8080
if errorlevel 1 (
    echo.
    echo Failed to start server. Make sure Python 3 is installed.
    pause
)
