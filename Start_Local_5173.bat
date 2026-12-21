@echo off
title PROMPT HRMS - Local Dev Launcher (localhost:5173 + API :5050)
setlocal

set "ROOT_DIR=%~dp0"
set "API_DIR=%ROOT_DIR%HRMS\backend\src\HRMS.API"
set "WEB_DIR=%ROOT_DIR%HRMS\frontend"
set "DOTNET_CLI_HOME=%ROOT_DIR%.dotnet-cli"
set "DOTNET_SKIP_FIRST_TIME_EXPERIENCE=1"

echo ============================================================================
echo   PROMPT HRMS (UG Suite v2.1) - Starting Local Environment
echo   Frontend URL : http://localhost:5173/  (and http://127.0.0.1:5173/)
echo   Backend API  : http://127.0.0.1:5050/swagger
echo ============================================================================
echo.

REM 1. Verify .NET 8 Backend API on port 5050 is healthy (wait up to 25s on cold start so Vite never hits HTTP 500)
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:5050/api/v1/public-config' -UseBasicParsing -TimeoutSec 3; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [1/2] Starting .NET 8 Backend API on http://127.0.0.1:5050 and waiting for SQL Server readiness...
    powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 5050 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }; $apiDir = '%API_DIR%'; $exe = Join-Path $apiDir 'bin\Debug\net8.0\HRMS.API.exe'; if (Test-Path $exe) { Start-Process -FilePath $exe -ArgumentList '--urls','http://127.0.0.1:5050' -WorkingDirectory $apiDir -WindowStyle Minimized } else { $dotnet = if (Test-Path 'C:\Program Files\dotnet\dotnet.exe') { 'C:\Program Files\dotnet\dotnet.exe' } else { 'dotnet' }; Start-Process -FilePath $dotnet -ArgumentList 'run','--urls','http://127.0.0.1:5050' -WorkingDirectory $apiDir -WindowStyle Minimized }; $ready = $false; for ($i = 1; $i -le 25; $i++) { try { $resp = Invoke-WebRequest -Uri 'http://127.0.0.1:5050/api/v1/public-config' -UseBasicParsing -TimeoutSec 2; if ($resp.StatusCode -eq 200) { $ready = $true; break } } catch {}; Start-Sleep -Seconds 1 }; if (-not $ready) { Write-Host '[ERROR] Backend API on port 5050 did not respond within 25s. Verify SQL Server (SQLEXPRESS) is running.' -ForegroundColor Red; exit 1 } else { Write-Host '[1/2] Backend API on http://127.0.0.1:5050 is ready.' -ForegroundColor Green }"
) else (
    echo [1/2] .NET 8 Backend API is healthy on http://127.0.0.1:5050
)

REM 2. Verify Vite Frontend Dev Server responds on BOTH localhost:5173 and 127.0.0.1:5173
powershell -NoProfile -Command "try { $r1 = Invoke-WebRequest -Uri 'http://localhost:5173/' -UseBasicParsing -TimeoutSec 2; $r2 = Invoke-WebRequest -Uri 'http://127.0.0.1:5173/' -UseBasicParsing -TimeoutSec 2; if ($r1.StatusCode -eq 200 -and $r2.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [2/2] Frontend Dev Server is already healthy on http://localhost:5173/
    echo Opening browser...
    start "" "http://localhost:5173/"
    timeout /t 2 >nul
    exit /b 0
)

echo [2/2] Starting Vite Frontend Dev Server on http://localhost:5173/ ...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"
cd /d "%WEB_DIR%"
start "" cmd /c "timeout /t 3 >nul && start "" http://localhost:5173/"
call npm run dev -- --host :: --port 5173
pause
