@echo off
rem Concept Renderer: starts the app on http://localhost:5317 (or CR_PORT) in this window.
rem Ctrl+C or closing this window stops it. If it's already running, it just opens the page.
setlocal
cd /d "%~dp0"
if "%CR_PORT%"=="" set CR_PORT=5317

node --version >nul 2>nul || goto :nonode
if not exist "node_modules\vite\package.json" goto :nodeps

node -e "fetch('http://127.0.0.1:%CR_PORT%/api/health',{signal:AbortSignal.timeout(2000)}).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" && (
  echo Concept Renderer is already running: http://localhost:%CR_PORT%
  start "" "http://localhost:%CR_PORT%"
  exit /b 0
)

node server\index.mjs
if errorlevel 1 pause
exit /b

:nonode
echo Node.js isn't installed or isn't on PATH.
pause
exit /b 1

:nodeps
echo Dependencies aren't installed yet: run "npm install" in this folder first.
pause
exit /b 1
