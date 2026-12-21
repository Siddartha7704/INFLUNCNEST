@echo off
title INFLUNCNEST Stopper
cd /d "%~dp0"

echo ==================================================
echo   Stopping INFLUN'C'NEST (Backend + Frontend)
echo ==================================================

powershell -NoProfile -Command "$procIds = Get-NetTCPConnection -LocalPort 8000,5173 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; if ($procIds) { foreach ($procId in $procIds) { Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue; Write-Host ('Stopped process PID ' + $procId) } } else { Write-Host 'No active server found on ports 8000 or 5173.' }"

taskkill /FI "WINDOWTITLE eq INFLUNCNEST Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq INFLUNCNEST Frontend*" /T /F >nul 2>&1

echo.
echo Both servers are stopped.
powershell -NoProfile -Command "Start-Sleep -Seconds 2"
