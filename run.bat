@echo off
setlocal

cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo Node.js is required. Install Node.js, then run this file again.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo npm is required. Reinstall Node.js with npm included, then run this file again.
    pause
    exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
    echo Installing project dependencies...
    call npm install
    if errorlevel 1 (
        echo Dependency installation failed.
        pause
        exit /b 1
    )
)

echo Starting FETCHR...
start "FETCHR" /D "%~dp0" cmd /k "npm run dev"

echo Waiting for the app at http://localhost:5173 ...
powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(30); do { try { $response = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:5173' -TimeoutSec 2; if ($response.StatusCode -eq 200) { Start-Process 'http://localhost:5173'; exit 0 } } catch { }; Start-Sleep -Seconds 1 } while ((Get-Date) -lt $deadline); exit 1"
if errorlevel 1 (
    echo The app did not become ready. Check the FETCHR server window for errors.
    pause
    exit /b 1
)

echo FETCHR is running at http://localhost:5173
exit /b 0
