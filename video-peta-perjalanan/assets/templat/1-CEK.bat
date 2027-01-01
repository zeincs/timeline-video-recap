@echo off
cd /d "%~dp0"
set PYTHONUTF8=1
chcp 65001 >nul
python --version >nul 2>nul || (echo Python belum terpasang. Pasang dari Microsoft Store atau python.org, lalu coba lagi. & pause & exit /b 1)
python mesin\buat.py cek
if not errorlevel 1 start "" pratinjau.jpg
pause
