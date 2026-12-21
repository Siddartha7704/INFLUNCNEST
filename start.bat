@echo off
title INFLUNCNEST Launcher
cd /d "%~dp0"

echo ==================================================
echo   Starting INFLUN'C'NEST (Backend + Frontend)
echo ==================================================

if not exist "backend\.venv\Scripts\python.exe" (
    echo [ERROR] Python virtual environment not found at backend\.venv
    echo Run setup first. See README.md for instructions.
    powershell -NoProfile -Command "Start-Sleep -Seconds 4"
    exit /b 1
)

if not exist "frontend\node_modules" (
    echo [ERROR] Frontend dependencies not found at frontend\node_modules
    echo Run: npm install --prefix frontend
    powershell -NoProfile -Command "Start-Sleep -Seconds 4"
    exit /b 1
)

echo [1/2] Launching Django Backend on http://127.0.0.1:8000 ...
start "INFLUNCNEST Backend" /D "%~dp0" cmd /c "backend\.venv\Scripts\python.exe backend\manage.py runserver 127.0.0.1:8000 --noreload"

echo [2/2] Launching Vite Frontend on http://127.0.0.1:5173 ...
start "INFLUNCNEST Frontend" /D "%~dp0frontend" cmd /c "npm run dev"

echo Waiting for servers to initialize...
powershell -NoProfile -Command "Start-Sleep -Seconds 3"

if /I not "%~1"=="--no-browser" (
    echo Opening http://127.0.0.1:5173 in your browser...
    start "" "http://127.0.0.1:5173/"
)

echo.
echo INFLUN'C'NEST is now running!
echo To stop both servers anytime, double-click stop.bat.
powershell -NoProfile -Command "Start-Sleep -Seconds 2"
