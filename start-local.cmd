@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "NEXT_TELEMETRY_DISABLED=1"
where.exe npm.cmd >nul 2>&1
if errorlevel 1 (
  echo Node.js and npm are required. See README.md.
  pause
  exit /b 1
)
node.exe --no-warnings -e "require('node:sqlite')"
if errorlevel 1 (
  echo This version needs node:sqlite. Install Node.js 22.20 or newer and try again.
  pause
  exit /b 1
)
node.exe -e "fetch('http://127.0.0.1:3418/api/health',{redirect:'error',signal:AbortSignal.timeout(5000)}).then(r=>r.json()).then(t=>process.exit(t.status==='ok'&&t.assessmentMode==='mock'?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  echo RiboTrust is already running at http://127.0.0.1:3418/
  pause
  exit /b 0
)
if not exist "node_modules" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
if not exist ".next\server\app\api\health\route.js" (
  call npm.cmd run build
  if errorlevel 1 goto failed
)
echo Open http://127.0.0.1:3418/ when the server is ready.
echo Keep this window open. Press Ctrl+C to stop.
call npm.cmd run start -- --port 3418
if errorlevel 1 goto failed
exit /b 0

:failed
echo RiboTrust could not start. Check the messages above and README.md.
pause
exit /b 1
