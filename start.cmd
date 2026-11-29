@echo off
REM ---------------------------------------------------------------------------
REM  EventFlow - build the current sources and serve them locally.
REM
REM  Open the URL this prints. Use 127.0.0.1 rather than "localhost":
REM  this machine resolves localhost to ::1 as well as 127.0.0.1, and the
REM  preview server listens on IPv4 only, so the IPv6 attempt can fail first.
REM
REM  Node.js must be on PATH. Nothing else is needed - it calls the vite copy
REM  inside node_modules directly, so pnpm is not required.
REM ---------------------------------------------------------------------------
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js was not found on PATH.
  echo   Install it, or run this from a terminal where "node" works.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
  echo.
  echo   Dependencies are missing. Run:  pnpm install
  echo.
  pause
  exit /b 1
)

echo.
echo   Building...
echo.
call node "node_modules\vite\bin\vite.js" build
if errorlevel 1 (
  echo.
  echo   Build failed - the server was not started.
  echo.
  pause
  exit /b 1
)

echo.
echo   ============================================================
echo     EventFlow is running at:
echo.
echo         http://127.0.0.1:5199
echo.
echo     Press Ctrl+C in this window to stop it.
echo   ============================================================
echo.

call node "node_modules\vite\bin\vite.js" preview

echo.
echo   Server stopped.
pause