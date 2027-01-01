@echo off
cd /d "%~dp0"
set PYTHONUTF8=1
chcp 65001 >nul
if "%~1"=="" (echo Seret file JSON dari Google Maps ke ikon file ini. & pause & exit /b 1)
python --version >nul 2>nul || (echo Python belum terpasang. Pasang dari Microsoft Store atau python.org, lalu coba lagi. & pause & exit /b 1)
python mesin\buat.py maps "%~1"
if not errorlevel 1 start "" timeline.txt
pause
