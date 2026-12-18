@echo off
setlocal
cd /d "%~dp0"
node -e "if(Number(process.versions.node.split('.')[0]) < 22) process.exit(1)"
if errorlevel 1 (
  echo Please install Node.js 22 or 24 x64 with npm, then reopen this file.
  goto fail
)
if "%~1"=="--check" goto setup
if "%~1"=="--setup" goto setup
if not exist "node_modules\.bin\vite.cmd" goto setup
if not exist "dist\index.html" goto setup
call npm run download:model || goto fail
goto run
:setup
echo First setup requires internet access. Please keep this window open.
call npm ci --no-audit --no-fund || goto fail
call npm run download:model || goto fail
call npm run build || goto fail
call npm run test:offline || goto fail
call npm test || goto fail
if "%~1"=="--check" exit /b 0
:run
echo Starting GlobeNER. Keep this window open. Press Ctrl+C to stop.
set HOST_BIND=127.0.0.1
set PORT=3000
start "" /b powershell.exe -NoProfile -Command "for($i=0; $i -lt 60; $i++){try {if((Invoke-RestMethod http://127.0.0.1:3000/health -TimeoutSec 2).services.model -eq 'OK'){Start-Process 'http://127.0.0.1:3000';exit}} catch{};Start-Sleep 1}"
call npm start || goto fail
exit /b 0
:fail
echo Setup or startup failed. Check the first error above.
if not "%~1"=="--check" pause
exit /b 1
